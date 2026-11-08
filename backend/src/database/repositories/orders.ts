import { all, first, run, type Db } from '../connection';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';
export type PosStatus = 'awaiting_pos_configuration' | 'pending' | 'sent' | 'failed';
export type FulfillmentType = 'delivery' | 'pickup' | 'dine_in';
export type OutboxStatus = 'held' | 'pending' | 'delivered' | 'failed';

export interface OrderRow {
  id: string;
  order_number: string;
  customer_id: string;
  order_status: OrderStatus;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  payment_method: string;
  fulfillment_type: FulfillmentType;
  subtotal_minor: number;
  tax_minor: number;
  delivery_fee_minor: number;
  total_minor: number;
  currency: string;
  delivery_address_snapshot: string | null;
  customer_snapshot: string;
  customer_notes: string | null;
  allergy_notes: string | null;
  idempotency_key: string;
  request_hash: string;
  pos_status: PosStatus;
  pos_external_id: string | null;
  created_at: number;
  updated_at: number;
}

export interface OrderItemRow {
  id?: number;
  order_id: string;
  menu_item_id: number;
  item_name_snapshot: string;
  unit_price_minor: number;
  quantity: number;
  selected_options_snapshot: string;
  line_total_minor: number;
}

export interface OutboxRow {
  id: string;
  order_id: string;
  event_type: string;
  payload: string;
  delivery_status: OutboxStatus;
  attempts: number;
  next_retry_at: number | null;
  last_enqueued_at: number | null;
  last_error: string | null;
  delivered_at: number | null;
  created_at: number;
  updated_at: number;
}

export const ordersRepo = {
  /** Create order + items + outbox entry in ONE transaction (D1 batch). */
  async createWithOutbox(db: Db, order: OrderRow, items: OrderItemRow[], outbox: OutboxRow) {
    const statements: D1PreparedStatement[] = [
      db
        .prepare(
          `INSERT INTO orders (id, order_number, customer_id, order_status, payment_status, payment_method,
             fulfillment_type, subtotal_minor, tax_minor, delivery_fee_minor, total_minor, currency,
             delivery_address_snapshot, customer_snapshot, customer_notes, allergy_notes, idempotency_key,
             request_hash, pos_status, pos_external_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          order.id,
          order.order_number,
          order.customer_id,
          order.order_status,
          order.payment_status,
          order.payment_method,
          order.fulfillment_type,
          order.subtotal_minor,
          order.tax_minor,
          order.delivery_fee_minor,
          order.total_minor,
          order.currency,
          order.delivery_address_snapshot,
          order.customer_snapshot,
          order.customer_notes,
          order.allergy_notes,
          order.idempotency_key,
          order.request_hash,
          order.pos_status,
          order.pos_external_id,
          order.created_at,
          order.updated_at,
        ),
      ...items.map((i) =>
        db
          .prepare(
            `INSERT INTO order_items (order_id, menu_item_id, item_name_snapshot, unit_price_minor, quantity,
               selected_options_snapshot, line_total_minor) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            i.order_id,
            i.menu_item_id,
            i.item_name_snapshot,
            i.unit_price_minor,
            i.quantity,
            i.selected_options_snapshot,
            i.line_total_minor,
          ),
      ),
      db
        .prepare(
          `INSERT INTO pos_outbox (id, order_id, event_type, payload, delivery_status, attempts, next_retry_at,
             last_enqueued_at, last_error, delivered_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 0, ?, NULL, NULL, NULL, ?, ?)`,
        )
        .bind(
          outbox.id,
          outbox.order_id,
          outbox.event_type,
          outbox.payload,
          outbox.delivery_status,
          outbox.next_retry_at,
          outbox.created_at,
          outbox.updated_at,
        ),
    ];
    await db.batch(statements);
  },

  findByIdempotencyKey(db: Db, customerId: string, key: string) {
    return first<OrderRow>(db, 'SELECT * FROM orders WHERE customer_id = ? AND idempotency_key = ?', customerId, key);
  },

  /** Lookup by id or order number, always scoped to the owner. */
  findForCustomer(db: Db, customerId: string, idOrNumber: string) {
    return first<OrderRow>(
      db,
      'SELECT * FROM orders WHERE customer_id = ? AND (id = ? OR order_number = ?)',
      customerId,
      idOrNumber,
      idOrNumber.toUpperCase(),
    );
  },

  findById(db: Db, id: string) {
    return first<OrderRow>(db, 'SELECT * FROM orders WHERE id = ?', id);
  },

  findByReference(db: Db, ref: { order_number?: string; external_id?: string; order_id?: string }) {
    if (ref.order_id) return first<OrderRow>(db, 'SELECT * FROM orders WHERE id = ?', ref.order_id);
    if (ref.order_number) return first<OrderRow>(db, 'SELECT * FROM orders WHERE order_number = ?', ref.order_number.toUpperCase());
    if (ref.external_id) return first<OrderRow>(db, 'SELECT * FROM orders WHERE pos_external_id = ?', ref.external_id);
    return Promise.resolve(null);
  },

  listForCustomer(db: Db, customerId: string, limit: number, before?: number) {
    return all<OrderRow>(
      db,
      `SELECT * FROM orders WHERE customer_id = ? AND created_at < ? ORDER BY created_at DESC LIMIT ?`,
      customerId,
      before ?? Number.MAX_SAFE_INTEGER,
      limit,
    );
  },

  itemsFor(db: Db, orderIds: string[]) {
    if (orderIds.length === 0) return Promise.resolve([] as OrderItemRow[]);
    return all<OrderItemRow>(
      db,
      `SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(', ')}) ORDER BY id`,
      ...orderIds,
    );
  },

  /** Compare-and-set status change (prevents lost updates between concurrent writers). */
  async updateStatus(db: Db, id: string, from: OrderStatus, to: OrderStatus, at: number) {
    const r = await run(
      db,
      'UPDATE orders SET order_status = ?, updated_at = ? WHERE id = ? AND order_status = ?',
      to,
      at,
      id,
      from,
    );
    return (r.meta.changes ?? 0) === 1;
  },

  setPosStatus(db: Db, id: string, status: PosStatus, externalId: string | null, at: number) {
    return run(
      db,
      'UPDATE orders SET pos_status = ?, pos_external_id = COALESCE(?, pos_external_id), updated_at = ? WHERE id = ?',
      status,
      externalId,
      at,
      id,
    );
  },

  needingAttention(db: Db, limit: number) {
    return all<OrderRow>(
      db,
      `SELECT * FROM orders WHERE pos_status IN ('failed', 'awaiting_pos_configuration', 'pending')
         AND order_status NOT IN ('completed', 'cancelled')
       ORDER BY created_at DESC LIMIT ?`,
      limit,
    );
  },
};

export const outboxRepo = {
  find(db: Db, id: string) {
    return first<OutboxRow>(db, 'SELECT * FROM pos_outbox WHERE id = ?', id);
  },
  findByOrder(db: Db, orderId: string) {
    return first<OutboxRow>(db, "SELECT * FROM pos_outbox WHERE order_id = ? AND event_type = 'order.created'", orderId);
  },
  markEnqueued(db: Db, id: string, at: number) {
    return run(db, 'UPDATE pos_outbox SET last_enqueued_at = ?, updated_at = ? WHERE id = ?', at, at, id);
  },
  /** Pending events that were never enqueued or whose queue message seems lost. */
  dueForRecovery(db: Db, at: number, staleBefore: number, limit: number) {
    return all<OutboxRow>(
      db,
      `SELECT * FROM pos_outbox WHERE delivery_status = 'pending'
         AND (next_retry_at IS NULL OR next_retry_at <= ?)
         AND (last_enqueued_at IS NULL OR last_enqueued_at < ?)
       ORDER BY created_at LIMIT ?`,
      at,
      staleBefore,
      limit,
    );
  },
  recordAttemptFailure(db: Db, id: string, error: string, nextRetryAt: number, at: number) {
    return run(
      db,
      `UPDATE pos_outbox SET attempts = attempts + 1, last_error = ?, next_retry_at = ?, updated_at = ?
       WHERE id = ? AND delivery_status = 'pending'`,
      error.slice(0, 500),
      nextRetryAt,
      at,
      id,
    );
  },
  async markDelivered(db: Db, id: string, at: number) {
    const r = await run(
      db,
      `UPDATE pos_outbox SET delivery_status = 'delivered', attempts = attempts + 1, delivered_at = ?,
         last_error = NULL, updated_at = ? WHERE id = ? AND delivery_status = 'pending'`,
      at,
      at,
      id,
    );
    return (r.meta.changes ?? 0) === 1;
  },
  markFailed(db: Db, id: string, error: string, at: number) {
    return run(
      db,
      `UPDATE pos_outbox SET delivery_status = 'failed', last_error = ?, updated_at = ?
       WHERE id = ? AND delivery_status IN ('pending', 'held')`,
      error.slice(0, 500),
      at,
      id,
    );
  },
  markHeld(db: Db, id: string, at: number) {
    return run(
      db,
      "UPDATE pos_outbox SET delivery_status = 'held', updated_at = ? WHERE id = ? AND delivery_status = 'pending'",
      at,
      id,
    );
  },
  /** Admin replay: move a held/failed event back to pending. */
  async resetToPending(db: Db, id: string, at: number) {
    const r = await run(
      db,
      `UPDATE pos_outbox SET delivery_status = 'pending', attempts = 0, next_retry_at = NULL, last_error = NULL,
         last_enqueued_at = NULL, updated_at = ? WHERE id = ? AND delivery_status IN ('held', 'failed')`,
      at,
      id,
    );
    return (r.meta.changes ?? 0) === 1;
  },
};
