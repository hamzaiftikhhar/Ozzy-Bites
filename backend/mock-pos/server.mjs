#!/usr/bin/env node
/**
 * Local Mock POS HTTP server — receives orders from Ozzy GenericWebhookPosAdapter.
 * Development/testing only. Never deploy as a production POS.
 *
 * Ozzy config (example .dev.vars):
 *   POS_ENABLED=true
 *   POS_MODE=webhook
 *   POS_WEBHOOK_URL=http://127.0.0.1:8790/orders
 *   POS_WEBHOOK_SECRET=<same as POS_WEBHOOK_SECRET here>
 *
 * Failure modes (MOCK_POS_MODE):
 *   success | unavailable | timeout | 500 | invalid | duplicate | delay | reject
 */
import { createServer } from 'node:http';
import {
  envConfig,
  ensureState,
  verifyOzzySignature,
  maskPhone,
  logOrder,
  nextMockOrderId,
  hasEventId,
  rememberEventId,
  printBanner,
  loadCatalog,
  catalogStats,
} from './lib.mjs';

const cfg = envConfig();
ensureState();

if (process.env.NODE_ENV === 'production' && process.env.MOCK_POS_ALLOW_PROD !== '1') {
  console.error('Refusing to start Mock POS with NODE_ENV=production.');
  console.error('This server is for local development only.');
  process.exit(1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function handleOrder(req, res, rawBody) {
  const mode = (process.env.MOCK_POS_MODE || cfg.mode || 'success').toLowerCase();
  const secret = process.env.POS_WEBHOOK_SECRET || cfg.webhookSecret;
  const sig = req.headers['x-ozzy-signature'];

  if (mode === 'unavailable') {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'mock_pos_unavailable' }));
    return;
  }

  if (mode === 'timeout') {
    // Hold longer than typical POS_TIMEOUT_MS (default 8s).
    await sleep(Number.parseInt(process.env.MOCK_POS_TIMEOUT_MS || '20000', 10));
    res.writeHead(504, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'mock_timeout' }));
    return;
  }

  if (mode === '500') {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'mock_internal_error' }));
    return;
  }

  if (!verifyOzzySignature(secret, sig, rawBody)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'invalid_signature' }));
    return;
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    res.writeHead(400, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'invalid_json' }));
    return;
  }

  // PosOrderPayload (flat): event_id, order_id, order_number, amounts, customer, items, ...
  const eventId = payload.event_id || payload.order_id;
  const already = eventId && hasEventId(eventId);

  if (mode === 'duplicate' || already) {
    const posId = nextMockOrderId();
    const body = {
      success: true,
      external_id: posId,
      pos_order_id: posId,
      status: 'accepted',
      duplicate: true,
      received_at: new Date().toISOString(),
      message: 'Duplicate order acknowledged by mock POS (idempotent)',
    };
    console.log(`[mock-pos] duplicate ack event=${eventId} order=${payload.order_id}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
    if (eventId) rememberEventId(eventId);
    return;
  }

  if (mode === 'reject') {
    const body = {
      success: false,
      status: 'rejected',
      received_at: new Date().toISOString(),
      message: 'Order rejected by mock POS',
      error: 'mock_rejected',
    };
    logOrder({
      at: new Date().toISOString(),
      mode,
      ozzy_order_id: payload.order_id,
      order_number: payload.order_number,
      status: 'rejected',
      phone_masked: maskPhone(payload.customer?.phone_number),
      total_minor: payload.amounts?.total_minor,
      items: (payload.items || []).map((i) => ({ name: i.name, qty: i.quantity })),
    });
    console.log(`[mock-pos] REJECTED order=${payload.order_id}`);
    res.writeHead(422, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
    return;
  }

  if (mode === 'invalid') {
    // Valid HTTP but body Ozzy cannot parse as success with external_id.
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, weird: true }));
    return;
  }

  const delayMs =
    mode === 'delay'
      ? Number.parseInt(process.env.MOCK_POS_DELAY_MS || '3000', 10)
      : Number.parseInt(process.env.MOCK_POS_DELAY_MS || String(cfg.delayMs || 0), 10);
  if (delayMs > 0) await sleep(delayMs);

  const posOrderId = nextMockOrderId();
  const entry = {
    at: new Date().toISOString(),
    mode: mode || 'success',
    ozzy_order_id: payload.order_id,
    order_number: payload.order_number,
    pos_order_id: posOrderId,
    event_id: eventId,
    phone_masked: maskPhone(payload.customer?.phone_number),
    fulfillment: payload.fulfillment_type,
    items: (payload.items || []).map((i) => ({
      name: i.name,
      qty: i.quantity,
      unit_price_minor: i.unit_price_minor,
    })),
    total_minor: payload.amounts?.total_minor,
    currency: payload.currency || 'PKR',
  };
  logOrder(entry);
  if (eventId) rememberEventId(eventId);

  console.log('[mock-pos] ORDER RECEIVED');
  console.log(`  Ozzy order ID : ${entry.ozzy_order_id}`);
  console.log(`  Order number  : ${entry.order_number}`);
  console.log(`  POS order ID  : ${entry.pos_order_id}`);
  console.log(`  Phone         : ${entry.phone_masked}`);
  console.log(`  Items         : ${entry.items.map((i) => `${i.qty}x ${i.name}`).join(', ') || '(none)'}`);
  console.log(`  Total         : ${entry.currency} ${((entry.total_minor ?? 0) / 100).toFixed(2)}`);
  console.log(`  Timestamp     : ${entry.at}`);

  // Contract: GenericWebhookPosAdapter reads external_id | id | order_id
  const body = {
    success: true,
    external_id: posOrderId,
    pos_order_id: posOrderId,
    status: 'accepted',
    received_at: entry.at,
    message: 'Order accepted by mock POS',
  };
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${cfg.listenPort}`);

  if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        service: 'ozzy-mock-pos',
        mode: process.env.MOCK_POS_MODE || cfg.mode,
        status: 'ok',
        port: cfg.listenPort,
      }),
    );
    return;
  }

  if (req.method === 'GET' && url.pathname === '/catalog') {
    const catalog = loadCatalog();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ...catalogStats(catalog), catalog }));
    return;
  }

  if (req.method === 'POST' && (url.pathname === '/orders' || url.pathname === '/webhook/orders')) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    try {
      await handleOrder(req, res, rawBody);
    } catch (err) {
      console.error('[mock-pos] handler error', err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: 'handler_error' }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'not_found' }));
});

server.listen(cfg.listenPort, '127.0.0.1', () => {
  printBanner(`Listening on http://127.0.0.1:${cfg.listenPort}`);
  console.log(`Mode: ${process.env.MOCK_POS_MODE || cfg.mode}`);
  console.log('Endpoints:');
  console.log('  GET  /health');
  console.log('  GET  /catalog   (full catalog snapshot)');
  console.log('  POST /orders    (Ozzy webhook target)');
  console.log('');
  console.log('Point Ozzy at this server with:');
  console.log('  POS_MODE=webhook');
  console.log(`  POS_WEBHOOK_URL=http://127.0.0.1:${cfg.listenPort}/orders`);
  console.log('  POS_WEBHOOK_SECRET=<shared secret>');
});
