/**
 * End-to-end flow against the *existing* Ozzy contracts, with a fetchImpl that
 * behaves like backend/mock-pos (HMAC verify + external_id ack). The frontend is
 * not involved — only Ozzy API + POS webhook adapter.
 */
import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import type { Env } from '../src/env';
import { GenericWebhookPosAdapter } from '../src/providers/pos/generic-webhook';
import { PosSubmissionError } from '../src/providers/pos/interface';
import { deliverOutboxEvent } from '../src/services/pos-service';
import { hmacSha256Hex } from '../src/utils/crypto';
import { adminCall, call, Client, idemKey, makeEnv } from './helpers';
import seedMenu from '../seed/menu.json';

const SECRET = 'dev-pos-webhook-secret-0123456789';

function posEnv(over: Record<string, unknown> = {}): Env {
  return makeEnv({
    POS_ENABLED: 'true',
    POS_MODE: 'webhook',
    POS_WEBHOOK_URL: 'http://127.0.0.1:8790/orders',
    POS_WEBHOOK_SECRET: SECRET,
    ...over,
  });
}

/** Minimal mock-pos behaviour inside the worker test isolate. */
function mockPosFetch(mode: 'success' | '500' | 'reject' | 'invalid' | 'duplicate' = 'success') {
  const seen = new Set<string>();
  let seq = 10040;
  return {
    seen,
    fetchImpl: async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(input, init);
      const raw = await req.text();
      const sig = req.headers.get('X-Ozzy-Signature') || '';
      const m = /^t=(\d+),v1=([0-9a-f]+)$/i.exec(sig);
      if (!m) return Response.json({ error: 'invalid_signature' }, { status: 401 });
      const expected = await hmacSha256Hex(SECRET, `${m[1]}.${raw}`);
      if (expected !== m[2].toLowerCase()) return Response.json({ error: 'invalid_signature' }, { status: 401 });

      if (mode === '500') return Response.json({ error: 'mock_internal_error' }, { status: 500 });
      if (mode === 'reject') return Response.json({ success: false, error: 'mock_rejected' }, { status: 422 });
      if (mode === 'invalid') return Response.json({ ok: true, weird: true });

      const payload = JSON.parse(raw) as { event_id: string; order_id: string };
      const dup = mode === 'duplicate' || seen.has(payload.event_id);
      seen.add(payload.event_id);
      const external_id = `MOCK-${++seq}`;
      return Response.json({
        success: true,
        external_id,
        pos_order_id: external_id,
        status: 'accepted',
        duplicate: dup,
        message: dup ? 'Duplicate order acknowledged by mock POS (idempotent)' : 'Order accepted by mock POS',
      });
    },
  };
}

let phoneSeq = 2000;
async function placeOrder(e: Env, key = idemKey()) {
  const c = new Client(e);
  await c.login(`0333${String(1000000 + ++phoneSeq)}`);
  await c.json('PUT', '/api/customer/profile', { name: 'Mock Flow Tester' });
  const r = await c.json(
    'POST',
    '/api/orders',
    { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' },
    { 'Idempotency-Key': key },
  );
  expect(r.status).toBe(201);
  const outbox = await env.DB.prepare('SELECT * FROM pos_outbox WHERE order_id = ?').bind(r.data.order.id).first<any>();
  return { c, order: r.data.order, outbox, key };
}

describe('Mock POS catalog → menu → order → webhook ack', () => {
  it('STEP 1–4: catalog import is visible on /api/menu', async () => {
    const e = posEnv();
    const catalog = JSON.parse(JSON.stringify(seedMenu));
    const target = catalog.items.find((i: any) => i.id === 101);
    target.price_minor = 77700;
    target.name = 'Deal 1 (Mock Sync)';

    const imp = await adminCall(e, 'POST', '/api/admin/menu/import', {
      categories: catalog.categories,
      items: catalog.items,
      deactivate_missing: true,
    });
    expect(imp.status).toBe(200);
    expect(imp.data.ok).toBe(true);

    const menu = await call(e, '/api/menu');
    expect(menu.status).toBe(200);
    const data = (await menu.json()) as any;
    const deal = data.categories.flatMap((c: any) => c.items).find((i: any) => i.id === 101);
    expect(deal).toMatchObject({ name: 'Deal 1 (Mock Sync)', price_minor: 77700, available: true });
  });

  it('STEP 5–15: checkout → outbox → mock webhook → pos_status sent + confirmed order id', async () => {
    const e = posEnv();
    // Restore a sane Deal 1 price for checkout math
    const catalog = JSON.parse(JSON.stringify(seedMenu));
    await adminCall(e, 'POST', '/api/admin/menu/import', {
      categories: catalog.categories,
      items: catalog.items,
      deactivate_missing: true,
    });

    const key = idemKey();
    const { c, order, outbox } = await placeOrder(e, key);
    expect(order.pos_status).toBe('pending');
    expect(outbox.delivery_status).toBe('pending');

    // Idempotent customer order create (same key → same order)
    const replay = await c.json(
      'POST',
      '/api/orders',
      { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' },
      { 'Idempotency-Key': key },
    );
    expect([200, 201]).toContain(replay.status);
    expect(replay.data.order.id).toBe(order.id);

    const mock = mockPosFetch('success');
    const adapter = new GenericWebhookPosAdapter({
      url: 'http://127.0.0.1:8790/orders',
      secret: SECRET,
      timeoutMs: 2000,
      fetchImpl: mock.fetchImpl as typeof fetch,
    });

    const outcome = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, adapter);
    expect(outcome.kind).toBe('delivered');
    if (outcome.kind === 'delivered') {
      expect(outcome.externalId).toMatch(/^MOCK-\d+$/);
    }

    const row = await env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(order.id).first<any>();
    expect(row.pos_status).toBe('sent');
    expect(row.pos_external_id).toMatch(/^MOCK-\d+$/);
    expect(row.order_status).toBe('placed');

    const mine = await c.json('GET', `/api/orders/${order.id}`);
    expect(mine.status).toBe(200);
    expect(mine.data.order).toMatchObject({
      id: order.id,
      status: 'placed',
      pos_status: 'sent',
    });
    expect(row.pos_external_id).toMatch(/^MOCK-\d+$/);

    // Outbox de-dupe: second delivery must not re-hit POS as a new acceptance path
    const second = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, adapter);
    expect(second.kind).toBe('duplicate');
  });

  it('failure: mock POS 500 is retryable; 422 is permanent', async () => {
    const e = posEnv();
    const { outbox } = await placeOrder(e);

    const fail500 = new GenericWebhookPosAdapter({
      url: 'http://127.0.0.1:8790/orders',
      secret: SECRET,
      timeoutMs: 2000,
      fetchImpl: mockPosFetch('500').fetchImpl as typeof fetch,
    });
    const r1 = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, fail500);
    expect(r1.kind).toBe('retry');
    expect((await env.DB.prepare('SELECT delivery_status FROM pos_outbox WHERE id = ?').bind(outbox.id).first<any>()).delivery_status).toBe(
      'pending',
    );

    const { order: order2, outbox: outbox2 } = await placeOrder(e);
    const reject = new GenericWebhookPosAdapter({
      url: 'http://127.0.0.1:8790/orders',
      secret: SECRET,
      timeoutMs: 2000,
      fetchImpl: mockPosFetch('reject').fetchImpl as typeof fetch,
    });
    const r2 = await deliverOutboxEvent(env.DB, loadConfig(e), outbox2.id, reject);
    expect(r2.kind).toBe('failed');
    expect((await env.DB.prepare('SELECT pos_status FROM orders WHERE id = ?').bind(order2.id).first<any>()).pos_status).toBe(
      'failed',
    );
  });

  it('invalid mock response still counts as accepted without external id', async () => {
    const e = posEnv();
    const { outbox } = await placeOrder(e);
    const adapter = new GenericWebhookPosAdapter({
      url: 'http://127.0.0.1:8790/orders',
      secret: SECRET,
      timeoutMs: 2000,
      fetchImpl: mockPosFetch('invalid').fetchImpl as typeof fetch,
    });
    const outcome = await deliverOutboxEvent(env.DB, loadConfig(e), outbox.id, adapter);
    expect(outcome).toEqual({ kind: 'delivered', externalId: null });
  });
});
