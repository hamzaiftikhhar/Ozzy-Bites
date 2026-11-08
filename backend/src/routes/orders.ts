import { Hono } from 'hono';
import { requireCustomer } from '../middleware/authentication';
import { enforceRateLimit } from '../middleware/rate-limit';
import { placeOrder } from '../services/checkout-service';
import { orderService } from '../services/order-service';
import { AppError, notFound } from '../utils/errors';
import { requireIdempotencyKey } from '../utils/idempotency';
import { metric } from '../utils/log';
import { parseBody } from '../validation/common';
import { createOrderSchema } from '../validation/orders';
import type { AppBindings } from '../types';
import { noStore, readJson } from './_helpers';

export const orderRoutes = new Hono<AppBindings>();
orderRoutes.use('*', requireCustomer, async (c, next) => {
  noStore(c);
  await next();
});

orderRoutes.post('/', async (c) => {
  const key = requireIdempotencyKey(c.req.header('Idempotency-Key'));
  await enforceRateLimit(c, 'order_customer', c.var.customer.id, 30, 60 * 60);
  const body = parseBody(createOrderSchema, await readJson(c));
  try {
    const { order, replayed } = await placeOrder(c.env, c.var.config, c.var.customer, body, key);
    if (replayed) c.header('Idempotent-Replayed', 'true');
    return c.json({ order, replayed }, replayed ? 200 : 201);
  } catch (err) {
    if (err instanceof AppError) metric('checkout.failed', { code: err.code });
    throw err;
  }
});

orderRoutes.get('/', async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 20) || 20, 1), 50);
  const before = c.req.query('before') ? Date.parse(c.req.query('before')!) : undefined;
  const orders = await orderService.list(c.env.DB, c.var.customer.id, limit, Number.isFinite(before) ? before : undefined);
  return c.json({ orders });
});

orderRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  if (id.length > 64) throw notFound('Order not found.');
  const order = await orderService.get(c.env.DB, c.var.customer.id, id);
  if (!order) throw notFound('Order not found.');
  return c.json({ order });
});
