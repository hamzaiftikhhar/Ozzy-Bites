import { parseJson, type Db } from '../database/connection';
import {
  ordersRepo,
  type FulfillmentType,
  type OrderItemRow,
  type OrderRow,
  type OrderStatus,
} from '../database/repositories/orders';
import { iso } from '../utils/time';

const SEQUENCE: Record<FulfillmentType, OrderStatus[]> = {
  delivery: ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed'],
  pickup: ['placed', 'accepted', 'preparing', 'ready', 'completed'],
  dine_in: ['placed', 'accepted', 'preparing', 'ready', 'completed'],
};
const CANCELLABLE: OrderStatus[] = ['placed', 'accepted', 'preparing'];

/**
 * Order status state machine. Statuses only move forward along the fulfilment's
 * sequence (skipping is allowed, e.g. a POS jumping placed -> preparing); cancellation
 * is allowed until the food is ready. Terminal states never change.
 */
export function canTransition(from: OrderStatus, to: OrderStatus, fulfillment: FulfillmentType): boolean {
  if (from === to) return false;
  if (from === 'completed' || from === 'cancelled') return false;
  if (to === 'cancelled') return CANCELLABLE.includes(from);
  const seq = SEQUENCE[fulfillment];
  const a = seq.indexOf(from);
  const b = seq.indexOf(to);
  return a !== -1 && b !== -1 && b > a;
}

export interface SelectedOptionSnapshot {
  id: number;
  group: string;
  name: string;
  price_delta_minor: number;
}

/** Customer-facing order shape. POS sync status is reported separately from order status. */
export function orderView(o: OrderRow, items: OrderItemRow[]) {
  return {
    id: o.id,
    order_number: o.order_number,
    status: o.order_status,
    payment_status: o.payment_status,
    payment_method: o.payment_method,
    fulfillment_type: o.fulfillment_type,
    currency: o.currency,
    subtotal_minor: o.subtotal_minor,
    tax_minor: o.tax_minor,
    delivery_fee_minor: o.delivery_fee_minor,
    total_minor: o.total_minor,
    items: items
      .filter((i) => i.order_id === o.id)
      .map((i) => ({
        menu_item_id: i.menu_item_id,
        name: i.item_name_snapshot,
        unit_price_minor: i.unit_price_minor,
        quantity: i.quantity,
        options: parseJson<SelectedOptionSnapshot[]>(i.selected_options_snapshot, []),
        line_total_minor: i.line_total_minor,
      })),
    delivery_address: parseJson<Record<string, string | null> | null>(o.delivery_address_snapshot, null),
    customer: parseJson<{ name: string | null; phone_number: string | null }>(o.customer_snapshot, {
      name: null,
      phone_number: null,
    }),
    notes: o.customer_notes,
    allergy_notes: o.allergy_notes,
    pos_status: o.pos_status,
    created_at: iso(o.created_at),
    updated_at: iso(o.updated_at),
  };
}

export type OrderView = ReturnType<typeof orderView>;

export const orderService = {
  async list(db: Db, customerId: string, limit = 20, before?: number) {
    const orders = await ordersRepo.listForCustomer(db, customerId, limit, before);
    const items = await ordersRepo.itemsFor(db, orders.map((o) => o.id));
    return orders.map((o) => orderView(o, items));
  },

  async get(db: Db, customerId: string, idOrNumber: string) {
    const order = await ordersRepo.findForCustomer(db, customerId, idOrNumber);
    if (!order) return null;
    return orderView(order, await ordersRepo.itemsFor(db, [order.id]));
  },

  async view(db: Db, order: OrderRow) {
    return orderView(order, await ordersRepo.itemsFor(db, [order.id]));
  },

  /** Staff/POS-only status change with transition validation + compare-and-set. */
  async transition(db: Db, order: OrderRow, to: OrderStatus, at = Date.now()) {
    if (!canTransition(order.order_status, to, order.fulfillment_type)) {
      return { applied: false as const, reason: `cannot move from ${order.order_status} to ${to}` };
    }
    const ok = await ordersRepo.updateStatus(db, order.id, order.order_status, to, at);
    return ok ? { applied: true as const } : { applied: false as const, reason: 'order changed concurrently' };
  },
};
