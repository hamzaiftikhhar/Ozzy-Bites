import { loadConfig, type AppConfig } from '../config';
import type { Env, PosQueueMessage } from '../env';
import { first, parseJson, run, type Db } from '../database/connection';
import { ordersRepo, outboxRepo, type OrderItemRow, type OrderRow, type OrderStatus } from '../database/repositories/orders';
import { getPosAdapter } from '../providers/pos';
import { PosSubmissionError, type PosAdapter, type PosOrderPayload } from '../providers/pos/interface';
import { hmacSha256Hex, timingSafeEqual } from '../utils/crypto';
import { AppError } from '../utils/errors';
import { logError, metric } from '../utils/log';
import { iso } from '../utils/time';
import { orderService } from './order-service';

export const POS_MAX_ATTEMPTS = 5;
export const WEBHOOK_TOLERANCE_SECONDS = 300;

/** Retry backoff: 30s, 60s, 120s, 240s, 480s (capped at 15 min). */
export function backoffSeconds(attempt: number): number {
  return Math.min(30 * 2 ** Math.max(0, attempt - 1), 900);
}

export function buildPosPayload(eventId: string, order: OrderRow, items: OrderItemRow[], storeName: string): PosOrderPayload {
  const customer = parseJson<{ name: string | null; phone_number: string | null }>(order.customer_snapshot, {
    name: null,
    phone_number: null,
  });
  return {
    event_id: eventId,
    event_type: 'order.created',
    order_id: order.id,
    order_number: order.order_number,
    created_at: iso(order.created_at)!,
    store_name: storeName,
    fulfillment_type: order.fulfillment_type,
    payment: { method: order.payment_method, status: order.payment_status },
    currency: order.currency,
    amounts: {
      subtotal_minor: order.subtotal_minor,
      tax_minor: order.tax_minor,
      delivery_fee_minor: order.delivery_fee_minor,
      total_minor: order.total_minor,
    },
    customer: { name: customer.name, phone_number: customer.phone_number },
    delivery_address: parseJson(order.delivery_address_snapshot, null),
    notes: order.customer_notes,
    allergy_notes: order.allergy_notes,
    items: items.map((i) => ({
      menu_item_id: i.menu_item_id,
      name: i.item_name_snapshot,
      quantity: i.quantity,
      unit_price_minor: i.unit_price_minor,
      line_total_minor: i.line_total_minor,
      options: parseJson<{ group: string; name: string; price_delta_minor: number }[]>(i.selected_options_snapshot, []).map(
        (o) => ({ group: o.group, name: o.name, price_delta_minor: o.price_delta_minor }),
      ),
    })),
  };
}

export async function enqueueOutbox(env: Env, outboxId: string) {
  await env.POS_QUEUE.send({ outbox_id: outboxId } satisfies PosQueueMessage, { contentType: 'json' });
  await outboxRepo.markEnqueued(env.DB, outboxId, Date.now());
}

export type DeliveryOutcome =
  | { kind: 'delivered'; externalId: string | null }
  | { kind: 'duplicate' }
  | { kind: 'held' }
  | { kind: 'retry'; delaySeconds: number; error: string }
  | { kind: 'failed'; error: string }
  | { kind: 'missing' };

/**
 * Deliver one outbox event to the POS. Safe to call more than once for the same event:
 * delivered events are skipped, and the POS receives a stable Idempotency-Key (event_id).
 */
export async function deliverOutboxEvent(
  db: Db,
  config: AppConfig,
  outboxId: string,
  adapter: PosAdapter | null = getPosAdapter(config),
  at = Date.now(),
): Promise<DeliveryOutcome> {
  const event = await outboxRepo.find(db, outboxId);
  if (!event) return { kind: 'missing' };
  if (event.delivery_status === 'delivered') {
    metric('pos.duplicate_delivery_skipped');
    return { kind: 'duplicate' };
  }
  if (event.delivery_status !== 'pending') return { kind: 'held' };

  if (!adapter) {
    // POS switched off / misconfigured after the order was placed: hold, never fake.
    await outboxRepo.markHeld(db, event.id, at);
    await ordersRepo.setPosStatus(db, event.order_id, 'awaiting_pos_configuration', null, at);
    return { kind: 'held' };
  }

  const payload = JSON.parse(event.payload) as PosOrderPayload;
  try {
    const result = await adapter.submitOrder(payload);
    if (await outboxRepo.markDelivered(db, event.id, at)) {
      await ordersRepo.setPosStatus(db, event.order_id, 'sent', result.externalId, at);
      metric('pos.delivered', { adapter: adapter.name, attempt: event.attempts + 1 });
    }
    return { kind: 'delivered', externalId: result.externalId };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const retryable = err instanceof PosSubmissionError ? err.retryable : true;
    const attempt = event.attempts + 1;
    if (!retryable || attempt >= POS_MAX_ATTEMPTS) {
      await outboxRepo.recordAttemptFailure(db, event.id, message, at, at);
      await outboxRepo.markFailed(db, event.id, message, at);
      await ordersRepo.setPosStatus(db, event.order_id, 'failed', null, at);
      metric('pos.delivery_failed', { adapter: adapter.name, attempt, retryable, final: true });
      logError('pos.delivery_failed', err, { order_id: event.order_id, attempt });
      return { kind: 'failed', error: message };
    }
    const delay = backoffSeconds(attempt);
    await outboxRepo.recordAttemptFailure(db, event.id, message, at + delay * 1000, at);
    await run(db, 'UPDATE pos_outbox SET last_enqueued_at = ? WHERE id = ?', at, event.id);
    metric('pos.retry', { adapter: adapter.name, attempt, delay });
    return { kind: 'retry', delaySeconds: delay, error: message };
  }
}

/** Queue consumer for the main POS queue. */
export async function handlePosQueue(batch: MessageBatch<PosQueueMessage>, env: Env) {
  const config = loadConfig(env);
  const adapter = getPosAdapter(config);
  for (const msg of batch.messages) {
    const outboxId = msg.body?.outbox_id;
    if (typeof outboxId !== 'string') {
      msg.ack();
      continue;
    }
    try {
      const outcome = await deliverOutboxEvent(env.DB, config, outboxId, adapter);
      if (outcome.kind === 'retry') msg.retry({ delaySeconds: outcome.delaySeconds });
      else msg.ack();
    } catch (err) {
      // Unexpected failure (e.g. D1 unavailable): let the queue retry; after
      // max_retries it lands in the DLQ, and the outbox row stays 'pending' for recovery.
      logError('pos.consumer_error', err, { outbox_id: outboxId });
      msg.retry({ delaySeconds: 60 });
    }
  }
}

/** Dead-letter consumer: flag the order for staff attention instead of losing it. */
export async function handlePosDeadLetter(batch: MessageBatch<PosQueueMessage>, env: Env) {
  const at = Date.now();
  for (const msg of batch.messages) {
    const outboxId = msg.body?.outbox_id;
    if (typeof outboxId === 'string') {
      const event = await outboxRepo.find(env.DB, outboxId);
      if (event && event.delivery_status === 'pending') {
        await outboxRepo.markFailed(env.DB, outboxId, 'dead-lettered after repeated consumer errors', at);
        await ordersRepo.setPosStatus(env.DB, event.order_id, 'failed', null, at);
        metric('pos.dead_lettered');
      }
    }
    msg.ack();
  }
}

/**
 * Cron recovery: D1 write and queue publish are not atomic, so find pending outbox rows
 * that were never enqueued (or whose message appears lost) and enqueue them again.
 */
export async function recoverPendingOutbox(env: Env, at = Date.now()) {
  const config = loadConfig(env);
  if (!getPosAdapter(config)) return { requeued: 0 };
  const due = await outboxRepo.dueForRecovery(env.DB, at, at - 20 * 60 * 1000, 50);
  let requeued = 0;
  for (const event of due) {
    try {
      await enqueueOutbox(env, event.id);
      requeued++;
    } catch (err) {
      logError('pos.recovery_enqueue_failed', err, { outbox_id: event.id });
    }
  }
  if (requeued) metric('pos.recovered', { requeued });
  return { requeued };
}

/** Retention cleanup for short-lived security records. */
export async function cleanupExpiredRecords(db: Db, at = Date.now()) {
  const day = 24 * 60 * 60 * 1000;
  await db.batch([
    db.prepare('DELETE FROM otp_challenges WHERE created_at < ?').bind(at - day),
    db.prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(at),
    db.prepare('DELETE FROM sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)').bind(at, at - 7 * day),
    db.prepare('DELETE FROM pos_webhook_events WHERE received_at < ?').bind(at - 30 * day),
  ]);
}

// ---------------------------------------------------------------------------
// Inbound POS status webhook
// ---------------------------------------------------------------------------
export async function verifyPosSignature(secret: string, header: string | undefined, rawBody: string, at = Date.now()) {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !parts.v1) return false;
  if (Math.abs(at / 1000 - t) > WEBHOOK_TOLERANCE_SECONDS) return false; // replay window
  const expected = await hmacSha256Hex(secret, `${t}.${rawBody}`);
  return timingSafeEqual(expected, parts.v1);
}

export interface PosStatusEvent {
  event_id: string;
  status: OrderStatus;
  order_number?: string;
  order_id?: string;
  external_id?: string;
}

export async function applyPosStatusEvent(db: Db, event: PosStatusEvent, at = Date.now()) {
  const inserted = await run(
    db,
    'INSERT INTO pos_webhook_events (event_id, order_id, received_at) VALUES (?, NULL, ?) ON CONFLICT(event_id) DO NOTHING',
    event.event_id,
    at,
  );
  if ((inserted.meta.changes ?? 0) === 0) return { duplicate: true, applied: false };

  const order = await ordersRepo.findByReference(db, event);
  if (!order) throw new AppError(404, 'order_not_found', 'Order not found.');
  await run(db, 'UPDATE pos_webhook_events SET order_id = ? WHERE event_id = ?', order.id, event.event_id);
  const result = await orderService.transition(db, order, event.status, at);
  metric('pos.status_webhook', { status: event.status, applied: result.applied });
  return { duplicate: false, ...result };
}

export async function outboxForOrder(db: Db, orderId: string) {
  return first<{ id: string; delivery_status: string; attempts: number; last_error: string | null }>(
    db,
    "SELECT id, delivery_status, attempts, last_error FROM pos_outbox WHERE order_id = ? AND event_type = 'order.created'",
    orderId,
  );
}
