import { Hono } from 'hono';
import { addressesRepo, customersRepo } from '../database/repositories/customers';
import { clearSessionCookie, requireCustomer } from '../middleware/authentication';
import { addressView, customerService, customerView } from '../services/customer-service';
import { notFound } from '../utils/errors';
import { metric } from '../utils/log';
import { parseBody } from '../validation/common';
import { addressSchema, profileUpdateSchema } from '../validation/customer';
import type { AppBindings } from '../types';
import { noStore, readJson } from './_helpers';

export const customerRoutes = new Hono<AppBindings>();
customerRoutes.use('*', requireCustomer, async (c, next) => {
  noStore(c);
  await next();
});

// Identity always comes from the session (c.var.customer), never from the request.
customerRoutes.get('/profile', (c) => c.json({ customer: customerView(c.var.customer) }));

customerRoutes.put('/profile', async (c) => {
  const body = parseBody(profileUpdateSchema, await readJson(c));
  const row = await customerService.updateProfile(c.env.DB, c.var.customer.id, body);
  return c.json({ customer: customerView(row) });
});

customerRoutes.delete('/account', async (c) => {
  await customersRepo.anonymize(c.env.DB, c.var.customer.id, Date.now());
  clearSessionCookie(c);
  metric('customer.deleted');
  return c.json({ ok: true });
});

customerRoutes.get('/addresses', async (c) => {
  const rows = await addressesRepo.list(c.env.DB, c.var.customer.id);
  return c.json({ addresses: rows.map(addressView) });
});

customerRoutes.post('/addresses', async (c) => {
  const body = parseBody(addressSchema, await readJson(c));
  const row = await customerService.createAddress(c.env.DB, c.var.config, c.var.customer.id, body);
  return c.json({ address: addressView(row) }, 201);
});

customerRoutes.put('/addresses/:id', async (c) => {
  const body = parseBody(addressSchema, await readJson(c));
  const row = await customerService.updateAddress(c.env.DB, c.var.config, c.var.customer.id, c.req.param('id'), body);
  return c.json({ address: addressView(row) });
});

customerRoutes.delete('/addresses/:id', async (c) => {
  await customerService.deleteAddress(c.env.DB, c.var.customer.id, c.req.param('id'));
  return c.json({ ok: true });
});

customerRoutes.all('*', () => {
  throw notFound();
});
