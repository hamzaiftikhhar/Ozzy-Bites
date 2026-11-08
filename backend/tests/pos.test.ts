import { createExecutionContext, createMessageBatch, env, getQueueResult } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import worker from '../src/index';
import { loadConfig } from '../src/config';
import type { Env } from '../src/env';
import { setPosAdapterOverride } from '../src/providers/pos';
import { GenericWebhookPosAdapter } from '../src/providers/pos/generic-webhook';
import { PosSubmissionError } from '../src/providers/pos/interface';
import { MockPosAdapter, mockPosReceived } from '../src/providers/pos/mock-pos';
import { deliverOutboxEvent, POS_MAX_ATTEMPTS, recoverPendingOutbox } from '../src/services/pos-service';
import { hmacSha256Hex } from '../src/utils/crypto';
import { adminCall, call, Client, idemKey, makeEnv, type FakeQueue } from './helpers';

const SECRET = 'pos-webhook-secret-0123456789';
const posEnv = (over: Record<string, unknown> = {}) =>
  makeEnv({ POS_ENABLED: 'true', POS_MODE: 'mock', POS_WEBHOOK_SECRET: SECRET, ...over });

let phoneSeq = 0;
async function placeOrder(e: Env) {
  const c = new Client(e);
  await c.login(`0333${String(1000000 + ++phoneSeq)}`);
  await c.json('PUT', '/api/customer/profile', { name: 'POS Tester' });
  const r = await c.json(
    'POST',
    '/api/orders',
    { items: [{ menu_item_id: 101, quantity: 2 }], fulfillment_type: 'dine_in', payment_method: 'cash' },
    { 'Idempotency-Key': idemKey() },
  );
  expect(r.status).toBe(201);
  const outbox = await env.DB.prepare('SELECT * FROM pos_outbox WHERE order_id = ?').bind(r.data.order.id).first<any>();
  return { c, order: r.data.order, outbox };
}

const orderRow = (id: string) => env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<any>();
const outboxRow = (id: string) => env.DB.prepare('SELECT * FROM pos_outbox WHERE id = ?').bind(id).first<any>();

describe('POS outbox delivery', () => {
  it('enqueues on checkout and delivers through the mock POS', async () => {
    const e = posEnv();
    const { order, outbox } = await placeOrder(e);
    expect(order.pos_status).toBe('pending');
    expect(outbox.delivery_status).toBe('pending');
    expect((e.POS_QUEUE as unknown as FakeQueue).sent).toEqual([{ outbox_id: outbox.id }]);

    const outcome = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id);
    expect(outcome).toEqual({ kind: 'delivered', externalId: `MOCK-${order.order_number}` });
    const o = await orderRow(order.id);
    expect(o.pos_status).toBe('sent');
    expect(o.pos_external_id).toBe(`MOCK-${order.order_number}`);
    expect(o.order_status).toBe('placed'); // POS delivery ≠ kitchen acceptance

    const payload = mockPosReceived.get(outbox.id)!;
    expect(payload).toMatchObject({
      event_id: outbox.id,
      order_number: order.order_number,
      amounts: { subtotal_minor: 122000, total_minor: 122000 },
      payment: { method: 'cash', status: 'unpaid' },
    });
    expect(payload.items[0]).toMatchObject({ menu_item_id: 101, name: 'Deal 1', quantity: 2 });
  });

  it('skips duplicate deliveries of an already delivered event', async () => {
    const e = posEnv();
    const { outbox } = await placeOrder(e);
    const sizeBefore = mockPosReceived.size;
    await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id);
    const second = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id);
    expect(second.kind).toBe('duplicate');
    expect(mockPosReceived.size).toBe(sizeBefore + 1);
    expect((await outboxRow(outbox.id)).attempts).toBe(1);
  });

  it('retries timeouts with backoff, then flags the order for attention after retry exhaustion', async () => {
    const e = posEnv();
    const { c, order, outbox } = await placeOrder(e);
    const adapter = new MockPosAdapter('timeout');
    const delays: number[] = [];
    for (let i = 1; i < POS_MAX_ATTEMPTS; i++) {
      const r = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, adapter);
      expect(r.kind).toBe('retry');
      if (r.kind === 'retry') delays.push(r.delaySeconds);
      const row = await outboxRow(outbox.id);
      expect(row).toMatchObject({ delivery_status: 'pending', attempts: i, last_error: 'POS request timed out' });
      expect(row.next_retry_at).toBeGreaterThan(Date.now());
    }
    expect(delays).toEqual([30, 60, 120, 240]);
    const final = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, adapter);
    expect(final.kind).toBe('failed');
    expect((await outboxRow(outbox.id)).delivery_status).toBe('failed');
    expect((await orderRow(order.id)).pos_status).toBe('failed');

    const attention = await adminCall(e, 'GET', '/api/admin/orders/attention');
    expect(attention.data.orders.map((o: any) => o.id)).toContain(order.id);
    // The customer still sees their order (never silently lost), with an honest POS status.
    const mine = await c.json('GET', `/api/orders/${order.id}`);
    expect(mine.data.order).toMatchObject({ status: 'placed', pos_status: 'failed' });
  });

  it('a permanent POS rejection fails immediately (no pointless retries)', async () => {
    const e = posEnv();
    const { order, outbox } = await placeOrder(e);
    const r = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, new MockPosAdapter('reject'));
    expect(r.kind).toBe('failed');
    expect((await orderRow(order.id)).pos_status).toBe('failed');
  });

  it('holds the event if POS was disabled after the order was placed', async () => {
    const { order, outbox } = await placeOrder(posEnv());
    const r = await deliverOutboxEvent(env.DB, loadConfig(makeEnv()), outbox.id);
    expect(r.kind).toBe('held');
    expect((await outboxRow(outbox.id)).delivery_status).toBe('held');
    expect((await orderRow(order.id)).pos_status).toBe('awaiting_pos_configuration');
  });

  it('refuses mock POS in production and never fakes success', async () => {
    const e = posEnv({ APP_ENV: 'production', FRONTEND_ORIGIN: 'https://ozzybites.example' });
    const cfg = loadConfig(e);
    expect(cfg.errors.pos).toContain('POS_MODE=mock is not allowed in production');
    const check = await adminCall(e, 'GET', '/api/admin/config-check');
    expect(check.data.pos.ready).toBe(false);
  });
});

describe('queue consumer', () => {
  it('acks delivered messages and schedules retries via the Queue', async () => {
    const e = posEnv();
    const { outbox } = await placeOrder(e);
    const ok = createMessageBatch('ozzy-pos-orders', [{ id: 'm1', timestamp: new Date(), attempts: 1, body: { outbox_id: outbox.id } }]);
    const ctx = createExecutionContext();
    await worker.queue(ok as MessageBatch<any>, e, ctx);
    const r1 = await getQueueResult(ok, ctx);
    expect(r1.explicitAcks).toEqual(['m1']);
    expect((await outboxRow(outbox.id)).delivery_status).toBe('delivered');

    const second = await placeOrder(e);
    setPosAdapterOverride(new MockPosAdapter('fail'));
    const failing = createMessageBatch('ozzy-pos-orders', [
      { id: 'm2', timestamp: new Date(), attempts: 1, body: { outbox_id: second.outbox.id } },
    ]);
    const ctx2 = createExecutionContext();
    await worker.queue(failing as MessageBatch<any>, e, ctx2);
    const r2 = await getQueueResult(failing, ctx2);
    expect(r2.retryMessages.map((m: { msgId: string }) => m.msgId)).toEqual(['m2']);
    const row = await outboxRow(second.outbox.id);
    expect(row.attempts).toBe(1);
    // msg.retry({ delaySeconds: 30 }) — first backoff step, mirrored in next_retry_at.
    expect(row.next_retry_at - Date.now()).toBeGreaterThan(25_000);
    expect(row.next_retry_at - Date.now()).toBeLessThanOrEqual(30_000);
  });

  it('dead-letter queue marks the event failed so the order needs attention', async () => {
    const e = posEnv();
    const { order, outbox } = await placeOrder(e);
    const batch = createMessageBatch('ozzy-pos-orders-dlq', [{ id: 'd1', timestamp: new Date(), attempts: 1, body: { outbox_id: outbox.id } }]);
    const ctx = createExecutionContext();
    await worker.queue(batch as MessageBatch<any>, e, ctx);
    expect((await getQueueResult(batch, ctx)).explicitAcks).toEqual(['d1']);
    expect((await outboxRow(outbox.id)).delivery_status).toBe('failed');
    expect((await orderRow(order.id)).pos_status).toBe('failed');
  });

  it('recovers persisted-but-never-enqueued events (queue publish failed)', async () => {
    const e = posEnv();
    const q = e.POS_QUEUE as unknown as FakeQueue;
    q.failNext = true;
    const { order, outbox } = await placeOrder(e);
    expect(order.pos_status).toBe('pending'); // order is safe even though enqueue failed
    expect(q.sent).toHaveLength(0);
    expect((await outboxRow(outbox.id)).last_enqueued_at).toBeNull();

    expect(await recoverPendingOutbox(e)).toEqual({ requeued: 1 });
    expect(q.sent).toEqual([{ outbox_id: outbox.id }]);
    // Freshly enqueued events are not re-sent by the next recovery pass.
    expect(await recoverPendingOutbox(e)).toEqual({ requeued: 0 });
  });

  it('admin can replay a held order once POS is configured', async () => {
    const { order, outbox } = await placeOrder(makeEnv()); // POS disabled → held
    expect(outbox.delivery_status).toBe('held');
    const e = posEnv();
    const r = await adminCall(e, 'POST', `/api/admin/orders/${order.id}/pos/replay`);
    expect(r.status).toBe(200);
    expect((await outboxRow(outbox.id)).delivery_status).toBe('pending');
    expect((e.POS_QUEUE as unknown as FakeQueue).sent).toEqual([{ outbox_id: outbox.id }]);
  });
});

describe('GenericWebhookPosAdapter', () => {
  const payload = {
    event_id: 'evt-123',
    event_type: 'order.created' as const,
    order_id: 'o1',
    order_number: 'OZ-ABC123',
    created_at: new Date().toISOString(),
    store_name: 'Ozzy Bites',
    fulfillment_type: 'dine_in' as const,
    payment: { method: 'cash', status: 'unpaid' as const },
    currency: 'PKR',
    amounts: { subtotal_minor: 100, tax_minor: 0, delivery_fee_minor: 0, total_minor: 100 },
    customer: { name: 'A', phone_number: '+923001234567' },
    delivery_address: null,
    notes: null,
    allergy_notes: null,
    items: [],
  };

  it('sends a signed request with an idempotency key and reads the external id', async () => {
    let captured: Request | null = null;
    const adapter = new GenericWebhookPosAdapter({
      url: 'https://pos.example/orders',
      secret: SECRET,
      timeoutMs: 1000,
      now: () => 1_700_000_000_000,
      fetchImpl: async (input, init) => {
        captured = new Request(input as string, init);
        return Response.json({ external_id: 'POS-9' });
      },
    });
    expect(await adapter.submitOrder(payload)).toEqual({ externalId: 'POS-9' });
    const req = captured!;
    expect(req.headers.get('Idempotency-Key')).toBe('evt-123');
    const body = await req.text();
    const sig = req.headers.get('X-Ozzy-Signature')!;
    expect(sig).toBe(`t=1700000000,v1=${await hmacSha256Hex(SECRET, `1700000000.${body}`)}`);
  });

  it('classifies failures: 5xx/429 retryable, 4xx permanent, non-JSON 2xx accepted without id', async () => {
    const mk = (res: () => Response) =>
      new GenericWebhookPosAdapter({ url: 'https://pos.example', secret: SECRET, timeoutMs: 1000, fetchImpl: async () => res() });
    await expect(mk(() => new Response('x', { status: 503 })).submitOrder(payload)).rejects.toMatchObject({ retryable: true });
    await expect(mk(() => new Response('x', { status: 429 })).submitOrder(payload)).rejects.toMatchObject({ retryable: true });
    await expect(mk(() => new Response('x', { status: 422 })).submitOrder(payload)).rejects.toMatchObject({ retryable: false });
    expect(await mk(() => new Response('OK', { status: 200 })).submitOrder(payload)).toEqual({ externalId: null });
    expect(await mk(() => Response.json({ external_id: { bad: true } })).submitOrder(payload)).toEqual({ externalId: null });
  });

  it('times out slow POS servers (retryable)', async () => {
    const adapter = new GenericWebhookPosAdapter({
      url: 'https://pos.example',
      secret: SECRET,
      timeoutMs: 50,
      fetchImpl: (_i, init) =>
        new Promise((_, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal!.reason))),
    });
    const err = await adapter.submitOrder(payload).catch((e) => e);
    expect(err).toBeInstanceOf(PosSubmissionError);
    expect(err.retryable).toBe(true);
    expect(err.message).toBe('POS request timed out');
  });

  it('network errors are retryable', async () => {
    const adapter = new GenericWebhookPosAdapter({
      url: 'https://pos.example',
      secret: SECRET,
      timeoutMs: 1000,
      fetchImpl: async () => {
        throw new TypeError('fetch failed');
      },
    });
    await expect(adapter.submitOrder(payload)).rejects.toMatchObject({ retryable: true });
  });
});

describe('POST /api/webhooks/pos/status', () => {
  async function signed(e: Env, body: unknown, opts: { t?: number; secret?: string } = {}) {
    const raw = JSON.stringify(body);
    const t = opts.t ?? Math.floor(Date.now() / 1000);
    const sig = await hmacSha256Hex(opts.secret ?? SECRET, `${t}.${raw}`);
    return call(e, '/api/webhooks/pos/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Pos-Signature': `t=${t},v1=${sig}` },
      body: raw,
    });
  }

  it('rejects unsigned and badly signed events', async () => {
    const e = posEnv();
    const { order } = await placeOrder(e);
    const body = { event_id: 'evt-00000001', status: 'accepted', order_number: order.order_number };
    const unsigned = await call(e, '/api/webhooks/pos/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(unsigned.status).toBe(401);
    expect((await signed(e, body, { secret: 'wrong-secret-xxxxxxxxxxxx' })).status).toBe(401);
    expect((await orderRow(order.id)).order_status).toBe('placed');
  });

  it('rejects stale (replayed) timestamps', async () => {
    const e = posEnv();
    const { order } = await placeOrder(e);
    const r = await signed(e, { event_id: 'evt-00000002', status: 'accepted', order_number: order.order_number }, {
      t: Math.floor(Date.now() / 1000) - 3600,
    });
    expect(r.status).toBe(401);
  });

  it('applies a valid status update and de-duplicates by event_id', async () => {
    const e = posEnv();
    const { c, order } = await placeOrder(e);
    const body = { event_id: 'evt-00000003', status: 'preparing', order_number: order.order_number };
    const r = await signed(e, body);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ ok: true, applied: true, duplicate: false });
    expect((await c.json('GET', `/api/orders/${order.id}`)).data.order.status).toBe('preparing');

    const dup = await signed(e, body);
    expect(await dup.json()).toMatchObject({ duplicate: true, applied: false });
  });

  it('does not apply invalid transitions', async () => {
    const e = posEnv();
    const { order } = await placeOrder(e);
    await signed(e, { event_id: 'evt-00000004', status: 'completed', order_number: order.order_number });
    const back = await signed(e, { event_id: 'evt-00000005', status: 'preparing', order_number: order.order_number });
    expect(await back.json()).toMatchObject({ applied: false });
    expect((await orderRow(order.id)).order_status).toBe('completed');
    const outOfDelivery = await signed(e, { event_id: 'evt-00000006', status: 'out_for_delivery', order_number: order.order_number });
    expect(await outOfDelivery.json()).toMatchObject({ applied: false });
  });

  it('is unavailable when no webhook secret is configured', async () => {
    const r = await signed(makeEnv(), { event_id: 'evt-00000007', status: 'accepted', order_number: 'OZ-XXXXXX' });
    expect(r.status).toBe(503);
  });
});
