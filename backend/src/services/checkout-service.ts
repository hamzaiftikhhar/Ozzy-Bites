import { posReady, type AppConfig } from '../config';
import type { Env } from '../env';
import { bool } from '../database/connection';
import { addressesRepo, customersRepo, type CustomerRow } from '../database/repositories/customers';
import { menuRepo, settingsRepo } from '../database/repositories/menu';
import { ordersRepo, type OrderItemRow, type OrderRow, type OutboxRow } from '../database/repositories/orders';
import { newId, randomReference } from '../utils/crypto';
import { AppError, isUniqueConstraintError, serviceUnavailable } from '../utils/errors';
import { requestHash } from '../utils/idempotency';
import { logError, metric } from '../utils/log';
import { addMinor, applyBasisPoints, includedTax, multiplyMinor } from '../utils/money';
import type { CreateOrderInput } from '../validation/orders';
import { isStoreOpenNow, storeView } from './menu-service';
import { orderService, type OrderView, type SelectedOptionSnapshot } from './order-service';
import { buildPosPayload, enqueueOutbox } from './pos-service';

export type CartIssue =
  | { index: number; menu_item_id: number; type: 'unavailable'; name?: string }
  | { index: number; menu_item_id: number; type: 'price_changed'; name: string; expected_unit_price_minor: number; current_unit_price_minor: number }
  | { index: number; menu_item_id: number; type: 'invalid_option' | 'invalid_quantity'; message: string };

const fail = (status: 409 | 422 | 503, code: string, message: string, details?: unknown) =>
  new AppError(status, code, message, details);

interface PricedLine {
  menu_item_id: number;
  name: string;
  unit_price_minor: number;
  quantity: number;
  options: SelectedOptionSnapshot[];
  line_total_minor: number;
}

export interface CheckoutResult {
  order: OrderView;
  replayed: boolean;
}

/**
 * Authoritative checkout. Nothing price-related from the browser is trusted: items are
 * re-read from D1 and every amount is recomputed here from integer minor units.
 */
export async function placeOrder(
  env: Env,
  config: AppConfig,
  customer: CustomerRow,
  input: CreateOrderInput,
  idempotencyKey: string,
  at = Date.now(),
): Promise<CheckoutResult> {
  const db = env.DB;
  const hash = await requestHash(input);

  // Idempotent replay first: a retried submission returns the original order even if
  // the menu changed in between.
  const existing = await ordersRepo.findByIdempotencyKey(db, customer.id, idempotencyKey);
  if (existing) return await replay(db, existing, hash);

  const settings = await settingsRepo.get(db);
  if (!settings) throw serviceUnavailable('store_not_configured', 'Online ordering is not available yet.');
  const store = storeView(settings);

  if (!isStoreOpenNow(store, at)) {
    throw fail(409, 'store_closed', store.closed_message || 'We are not taking online orders right now.');
  }
  const fulfillmentEnabled =
    (input.fulfillment_type === 'delivery' && store.fulfillment.delivery) ||
    (input.fulfillment_type === 'pickup' && store.fulfillment.pickup) ||
    (input.fulfillment_type === 'dine_in' && store.fulfillment.dine_in);
  if (!fulfillmentEnabled) {
    throw fail(422, 'fulfillment_unavailable', 'This order type is not available right now.');
  }
  if (!store.payment_methods.includes(input.payment_method)) {
    throw fail(422, 'payment_method_unavailable', 'This payment method is not available.');
  }

  // ---- Lines ---------------------------------------------------------------
  if (input.items.length === 0) throw fail(422, 'empty_cart', 'Your bucket is empty.');
  if (input.items.length > store.max_order_lines) {
    throw fail(422, 'too_many_lines', `An order can contain at most ${store.max_order_lines} different items.`);
  }
  const structural: CartIssue[] = [];
  input.items.forEach((line, index) => {
    if (line.quantity < 1 || line.quantity > store.max_item_quantity) {
      structural.push({
        index,
        menu_item_id: line.menu_item_id,
        type: 'invalid_quantity',
        message: `Quantity must be between 1 and ${store.max_item_quantity}.`,
      });
    }
  });
  if (structural.length) throw fail(422, 'invalid_cart', 'Please check your bucket.', { issues: structural });

  const ids = [...new Set(input.items.map((i) => i.menu_item_id))];
  const { items: dbItems, options: dbOptions } = await menuRepo.loadForCheckout(db, ids);
  const itemById = new Map(dbItems.map((i) => [i.id, i]));
  const optionById = new Map(dbOptions.map((o) => [o.id, o]));

  const issues: CartIssue[] = [];
  const priced: PricedLine[] = [];
  input.items.forEach((line, index) => {
    const item = itemById.get(line.menu_item_id);
    if (!item || !bool(item.is_active) || !bool(item.category_active) || !bool(item.is_available)) {
      issues.push({ index, menu_item_id: line.menu_item_id, type: 'unavailable', name: item?.name });
      return;
    }
    const itemOptions = dbOptions.filter((o) => o.item_id === item.id && bool(o.is_active));
    const chosen: SelectedOptionSnapshot[] = [];
    const groupsChosen = new Set<string>();
    for (const optId of line.selected_options) {
      const opt = optionById.get(optId);
      if (!opt || opt.item_id !== item.id || !bool(opt.is_active)) {
        issues.push({ index, menu_item_id: item.id, type: 'invalid_option', message: 'A selected option is no longer offered.' });
        return;
      }
      if (groupsChosen.has(opt.option_group)) {
        issues.push({ index, menu_item_id: item.id, type: 'invalid_option', message: `Choose only one ${opt.option_group}.` });
        return;
      }
      groupsChosen.add(opt.option_group);
      chosen.push({ id: opt.id, group: opt.option_group, name: opt.option_name, price_delta_minor: opt.price_delta_minor });
    }
    const requiredGroups = new Set(itemOptions.filter((o) => bool(o.is_required)).map((o) => o.option_group));
    for (const g of requiredGroups) {
      if (!groupsChosen.has(g)) {
        issues.push({ index, menu_item_id: item.id, type: 'invalid_option', message: `Please choose a ${g}.` });
        return;
      }
    }
    const unit = item.price_minor + chosen.reduce((s, o) => s + o.price_delta_minor, 0);
    if (!Number.isSafeInteger(unit) || unit < 0) {
      issues.push({ index, menu_item_id: item.id, type: 'invalid_option', message: 'Invalid option pricing.' });
      return;
    }
    if (line.expected_unit_price_minor !== undefined && line.expected_unit_price_minor !== unit) {
      issues.push({
        index,
        menu_item_id: item.id,
        type: 'price_changed',
        name: item.name,
        expected_unit_price_minor: line.expected_unit_price_minor,
        current_unit_price_minor: unit,
      });
      return;
    }
    const name = chosen.length ? `${item.name} (${chosen.map((o) => o.name).join(', ')})` : item.name;
    priced.push({
      menu_item_id: item.id,
      name,
      unit_price_minor: unit,
      quantity: line.quantity,
      options: chosen,
      line_total_minor: multiplyMinor(unit, line.quantity),
    });
  });

  if (issues.length) {
    metric('checkout.failed', { reason: 'cart_changed' });
    if (issues.some((i) => i.type === 'unavailable' || i.type === 'price_changed')) {
      throw fail(409, 'cart_changed', 'Some items in your bucket changed. Please review your order.', { issues });
    }
    throw fail(422, 'invalid_cart', 'Please check your bucket.', { issues });
  }

  const subtotal = addMinor(...priced.map((l) => l.line_total_minor));

  // ---- Fulfilment ----------------------------------------------------------
  let addressSnapshot: Record<string, string | null> | null = null;
  let deliveryFee = 0;
  if (input.fulfillment_type === 'delivery') {
    if (!input.address_id) throw fail(422, 'address_required', 'Choose a delivery address.');
    const address = await addressesRepo.find(db, customer.id, input.address_id); // ownership enforced
    if (!address) throw fail(422, 'invalid_address', 'That delivery address was not found.');
    if (store.delivery.areas.length > 0 && (!address.area || !store.delivery.areas.includes(address.area))) {
      throw fail(422, 'invalid_address', 'We do not deliver to that area yet.');
    }
    if (subtotal < store.delivery.minimum_order_minor) {
      throw fail(422, 'below_minimum', 'Your order is below the delivery minimum.', {
        minimum_order_minor: store.delivery.minimum_order_minor,
        subtotal_minor: subtotal,
      });
    }
    const threshold = store.delivery.free_delivery_threshold_minor;
    deliveryFee = threshold !== null && subtotal >= threshold ? 0 : store.delivery.fee_minor;
    addressSnapshot = {
      label: address.label,
      recipient_name: address.recipient_name,
      phone_number: address.phone_number,
      address_line_1: address.address_line_1,
      address_line_2: address.address_line_2,
      area: address.area,
      city: address.city,
      postal_code: address.postal_code,
      delivery_instructions: address.delivery_instructions,
    };
  }

  // Tax on food subtotal from explicit configuration only (0 bps = none configured).
  const tax = store.tax.prices_include_tax
    ? includedTax(subtotal, store.tax.rate_bps)
    : applyBasisPoints(subtotal, store.tax.rate_bps);
  const total = store.tax.prices_include_tax ? addMinor(subtotal, deliveryFee) : addMinor(subtotal, deliveryFee, tax);

  // ---- Customer ------------------------------------------------------------
  let name = customer.name;
  if (input.customer_name && input.customer_name !== customer.name) {
    const updated = await customersRepo.updateProfile(db, customer.id, { name: input.customer_name }, at);
    name = updated?.name ?? input.customer_name;
  }
  if (!name) throw fail(422, 'name_required', 'Please enter your name.');

  // ---- Persist (order + items + outbox in one transaction) -----------------
  const ready = posReady(config);
  for (let attempt = 0; attempt < 4; attempt++) {
    const orderId = newId();
    const order: OrderRow = {
      id: orderId,
      order_number: `OZ-${randomReference(6)}`,
      customer_id: customer.id,
      order_status: 'placed',
      payment_status: 'unpaid', // manual payment; never marked paid on acceptance
      payment_method: input.payment_method,
      fulfillment_type: input.fulfillment_type,
      subtotal_minor: subtotal,
      tax_minor: tax,
      delivery_fee_minor: deliveryFee,
      total_minor: total,
      currency: store.currency,
      delivery_address_snapshot: addressSnapshot ? JSON.stringify(addressSnapshot) : null,
      customer_snapshot: JSON.stringify({ name, phone_number: customer.phone_number, email: customer.email }),
      customer_notes: input.notes,
      allergy_notes: input.allergy_notes,
      idempotency_key: idempotencyKey,
      request_hash: hash,
      pos_status: ready ? 'pending' : 'awaiting_pos_configuration',
      pos_external_id: null,
      created_at: at,
      updated_at: at,
    };
    const items: OrderItemRow[] = priced.map((l) => ({
      order_id: orderId,
      menu_item_id: l.menu_item_id,
      item_name_snapshot: l.name,
      unit_price_minor: l.unit_price_minor,
      quantity: l.quantity,
      selected_options_snapshot: JSON.stringify(l.options),
      line_total_minor: l.line_total_minor,
    }));
    const outboxId = newId();
    const outbox: OutboxRow = {
      id: outboxId,
      order_id: orderId,
      event_type: 'order.created',
      payload: JSON.stringify(buildPosPayload(outboxId, order, items, store.name)),
      delivery_status: ready ? 'pending' : 'held',
      attempts: 0,
      next_retry_at: null,
      last_enqueued_at: null,
      last_error: null,
      delivered_at: null,
      created_at: at,
      updated_at: at,
    };

    try {
      await ordersRepo.createWithOutbox(db, order, items, outbox);
    } catch (err) {
      if (!isUniqueConstraintError(err)) throw err;
      // Concurrent duplicate with the same key → return the winner.
      const winner = await ordersRepo.findByIdempotencyKey(db, customer.id, idempotencyKey);
      if (winner) return await replay(db, winner, hash);
      continue; // order_number collision (astronomically rare) → new number
    }

    metric('order.submitted', { fulfillment: order.fulfillment_type, pos: order.pos_status, lines: items.length });
    if (ready) {
      try {
        await enqueueOutbox(env, outboxId);
      } catch (err) {
        // The outbox row is durable; the cron recovery job will enqueue it.
        logError('pos.enqueue_failed', err, { order_number: order.order_number });
      }
    }
    return { order: await orderService.view(db, order), replayed: false };
  }
  throw new Error('Could not allocate an order number');
}

async function replay(db: D1Database, order: OrderRow, hash: string): Promise<CheckoutResult> {
  if (order.request_hash !== hash) {
    throw new AppError(409, 'idempotency_conflict', 'This checkout was already submitted with different details. Please refresh and try again.');
  }
  metric('order.idempotent_replay');
  return { order: await orderService.view(db, order), replayed: true };
}
