import { Hono } from 'hono';
import { bodyLimit } from '../middleware/body-limit';
import { ordersRepo, outboxRepo } from '../database/repositories/orders';
import { settingsRepo } from '../database/repositories/menu';
import { enqueueOutbox, outboxForOrder } from '../services/pos-service';
import { importMenu, storeView, updateSettings } from '../services/menu-service';
import { orderService } from '../services/order-service';
import { posReady } from '../config';
import { timingSafeEqual } from '../utils/crypto';
import { AppError, notFound } from '../utils/errors';
import { parseBody } from '../validation/common';
import { menuImportSchema, settingsUpdateSchema } from '../validation/menu';
import { orderStatusSchema } from '../validation/orders';
import { z } from 'zod';
import type { AppBindings } from '../types';
import { noStore, readJson } from './_helpers';

/**
 * Staff/ops API, protected by `Authorization: Bearer ${ADMIN_IMPORT_TOKEN}`. Never
 * exposed to the customer frontend; call it with curl or a script (see docs/SETUP.md).
 */
export const adminRoutes = new Hono<AppBindings>();

adminRoutes.use('*', async (c, next) => {
  noStore(c);
  const token = c.var.config.adminToken;
  if (!token) throw new AppError(503, 'admin_disabled', 'Admin API is disabled (ADMIN_IMPORT_TOKEN not set).');
  const header = c.req.header('Authorization') ?? '';
  const presented = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!presented || !timingSafeEqual(presented, token)) throw new AppError(401, 'unauthorized', 'Unauthorized.');
  await next();
});
// Size limit applied only after authentication (menu imports can be up to 1 MB).
adminRoutes.use('*', bodyLimit(1024 * 1024));

adminRoutes.get('/config-check', (c) => {
  const cfg = c.var.config;
  return c.json({
    app_env: cfg.appEnv,
    whatsapp_provider: cfg.whatsapp.provider,
    pos: { enabled: cfg.pos.enabled, mode: cfg.pos.mode, ready: posReady(cfg) },
    errors: cfg.errors,
  });
});

adminRoutes.post('/menu/import', async (c) => {
  const data = parseBody(menuImportSchema, await readJson(c));
  const categoryIds = new Set(data.categories.map((x) => x.id));
  const bad = data.items.filter((i) => !categoryIds.has(i.category_id)).map((i) => i.id);
  if (bad.length) throw new AppError(422, 'validation_failed', 'Items reference unknown categories.', { item_ids: bad });
  return c.json({ ok: true, ...(await importMenu(c.env.DB, data)) });
});

adminRoutes.get('/settings', async (c) => {
  const s = await settingsRepo.get(c.env.DB);
  if (!s) throw notFound('Settings not seeded.');
  return c.json({ settings: storeView(s), menu_version: s.menu_version });
});

adminRoutes.put('/settings', async (c) => {
  const update = parseBody(settingsUpdateSchema, await readJson(c));
  const s = await updateSettings(c.env.DB, update);
  if (!s) throw notFound('Settings not seeded.');
  return c.json({ settings: storeView(s), menu_version: s.menu_version });
});

/** Orders that need a human: POS failed / not configured / still pending. */
adminRoutes.get('/orders/attention', async (c) => {
  const rows = await ordersRepo.needingAttention(c.env.DB, 100);
  const out = [];
  for (const o of rows) out.push({ ...(await orderService.view(c.env.DB, o)), outbox: await outboxForOrder(c.env.DB, o.id) });
  return c.json({ orders: out });
});

adminRoutes.post('/orders/:id/status', async (c) => {
  const { status } = parseBody(z.object({ status: orderStatusSchema }), await readJson(c));
  const order = await ordersRepo.findById(c.env.DB, c.req.param('id'));
  if (!order) throw notFound('Order not found.');
  const result = await orderService.transition(c.env.DB, order, status);
  if (!result.applied) throw new AppError(409, 'invalid_transition', result.reason);
  const updated = await ordersRepo.findById(c.env.DB, order.id);
  return c.json({ order: await orderService.view(c.env.DB, updated!) });
});

/** Re-send a held/failed order to the POS (e.g. after configuring the POS). */
adminRoutes.post('/orders/:id/pos/replay', async (c) => {
  if (!posReady(c.var.config)) throw new AppError(409, 'pos_not_configured', 'POS is not enabled/configured.');
  const order = await ordersRepo.findById(c.env.DB, c.req.param('id'));
  if (!order) throw notFound('Order not found.');
  const outbox = await outboxRepo.findByOrder(c.env.DB, order.id);
  if (!outbox) throw notFound('No POS event for this order.');
  if (!(await outboxRepo.resetToPending(c.env.DB, outbox.id, Date.now()))) {
    throw new AppError(409, 'not_replayable', `POS event is ${outbox.delivery_status}.`);
  }
  await ordersRepo.setPosStatus(c.env.DB, order.id, 'pending', null, Date.now());
  await enqueueOutbox(c.env, outbox.id);
  return c.json({ ok: true });
});
