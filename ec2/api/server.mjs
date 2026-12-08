/**
 * Ozzy Bites — simple EC2 demo API (Express + SQLite).
 * Compatible with the Next.js frontend client in src/lib/api.ts.
 * Keep this file readable for a 5th-semester presentation.
 */
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from './db.mjs';
import { mountAdminRoutes } from './admin-routes.mjs';
import { ensureUploadDirs } from './uploads.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = Number.parseInt(process.env.PORT || '8787', 10);
const DEV_OTP = process.env.DEV_FIXED_OTP || '123456';
const DATA_DIR = process.env.DATA_DIR || join(__dirname, '..', 'data');
const DB_PATH = process.env.DB_PATH || join(DATA_DIR, 'ozzy.sqlite');
const MENU_PATH = process.env.MENU_PATH || join(__dirname, 'menu.json');
const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim());

const db = openDb(DB_PATH);

db.exec(`
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  phone_number TEXT NOT NULL UNIQUE,
  name TEXT,
  email TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS addresses (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label TEXT,
  recipient_name TEXT,
  phone_number TEXT,
  address_line_1 TEXT NOT NULL,
  address_line_2 TEXT,
  area TEXT,
  city TEXT,
  postal_code TEXT,
  delivery_instructions TEXT,
  is_default INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_minor INTEGER NOT NULL,
  image_url TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_vegetarian INTEGER NOT NULL DEFAULT 0,
  is_spicy INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS menu_item_options (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  option_group TEXT NOT NULL,
  option_name TEXT NOT NULL,
  price_delta_minor INTEGER NOT NULL DEFAULT 0,
  is_required INTEGER NOT NULL DEFAULT 0,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id TEXT NOT NULL,
  status TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL,
  currency TEXT NOT NULL,
  subtotal_minor INTEGER NOT NULL,
  tax_minor INTEGER NOT NULL,
  delivery_fee_minor INTEGER NOT NULL,
  total_minor INTEGER NOT NULL,
  items_json TEXT NOT NULL,
  delivery_address_json TEXT,
  customer_json TEXT NOT NULL,
  notes TEXT,
  pos_status TEXT NOT NULL,
  idempotency_key TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idem ON orders(customer_id, idempotency_key);
`);

function seedMenu() {
  const count = db.prepare('SELECT COUNT(*) AS n FROM menu_items').get().n;
  if (count > 0) return;
  if (!existsSync(MENU_PATH)) {
    console.warn('[ec2-api] menu.json missing; skipping seed');
    return;
  }
  const menu = JSON.parse(readFileSync(MENU_PATH, 'utf8'));
  const insertCat = db.prepare(
    `INSERT OR REPLACE INTO categories (id, name, description, display_order, is_active)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const insertItem = db.prepare(
    `INSERT OR REPLACE INTO menu_items
     (id, category_id, name, description, price_minor, image_url, is_available, is_active, is_vegetarian, is_spicy, display_order)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertOpt = db.prepare(
    `INSERT INTO menu_item_options
     (item_id, option_group, option_name, price_delta_minor, is_required, display_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, 1)`,
  );

  const tx = db.transaction(() => {
    for (const c of menu.categories || []) {
      insertCat.run(
        c.id,
        c.name,
        c.description ?? null,
        c.display_order ?? 0,
        c.is_active === false ? 0 : 1,
      );
    }
    for (const i of menu.items || []) {
      insertItem.run(
        i.id,
        i.category_id,
        i.name,
        i.description || '',
        i.price_minor,
        i.image_url ?? null,
        i.is_available === false ? 0 : 1,
        i.is_active === false ? 0 : 1,
        i.is_vegetarian ? 1 : 0,
        i.is_spicy ? 1 : 0,
        i.display_order ?? 0,
      );
      for (const o of i.options || []) {
        insertOpt.run(i.id, o.group, o.name, o.price_delta_minor || 0, o.is_required ? 1 : 0, o.display_order ?? 0);
      }
    }
  });
  tx();
  console.log(`[ec2-api] Seeded menu: ${(menu.categories || []).length} categories, ${(menu.items || []).length} items`);
}

seedMenu();

const STORE = {
  name: 'Ozzy Bites',
  currency: 'PKR',
  currency_scale: 2,
  timezone: 'Asia/Karachi',
  is_open: true,
  store_open: true,
  closed_message: null,
  fulfillment: { delivery: true, pickup: true, dine_in: true },
  delivery: {
    fee_minor: 9900,
    minimum_order_minor: 40000,
    free_delivery_threshold_minor: 150000,
    areas: ['Kot Radha Kishan', 'Grand City'],
  },
  tax: { rate_bps: 0, prices_include_tax: true },
  payment_methods: ['cash'],
  max_item_quantity: 20,
  max_order_lines: 30,
};

function nowIso() {
  return new Date().toISOString();
}

function err(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, details } });
}

function customerView(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone_number: row.phone_number,
    phone_verified: true,
    created_at: row.created_at,
  };
}

function getSession(req) {
  const token = req.cookies?.ozb_session;
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT s.token, s.expires_at, c.* FROM sessions s
       JOIN customers c ON c.id = s.customer_id
       WHERE s.token = ?`,
    )
    .get(token);
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    return null;
  }
  return row;
}

function requireAuth(req, res, next) {
  const session = getSession(req);
  if (!session) return err(res, 401, 'unauthorized', 'Please sign in.');
  req.customer = session;
  next();
}

function buildMenuPayload() {
  const categories = db
    .prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY display_order, name')
    .all();
  const items = db
    .prepare('SELECT * FROM menu_items WHERE is_active = 1 ORDER BY display_order, name')
    .all();
  const options = db.prepare('SELECT * FROM menu_item_options WHERE is_active = 1 ORDER BY display_order, id').all();
  const optsByItem = new Map();
  for (const o of options) {
    const list = optsByItem.get(o.item_id) || [];
    list.push(o);
    optsByItem.set(o.item_id, list);
  }

  function groupOptions(list) {
    const groups = new Map();
    for (const o of list || []) {
      let g = groups.get(o.option_group);
      if (!g) {
        g = { group: o.option_group, required: false, choices: [] };
        groups.set(o.option_group, g);
      }
      if (o.is_required) g.required = true;
      g.choices.push({ id: o.id, name: o.option_name, price_delta_minor: o.price_delta_minor });
    }
    return [...groups.values()];
  }

  return {
    version: 1,
    currency: STORE.currency,
    currency_scale: STORE.currency_scale,
    store: STORE,
    categories: categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        items: items
          .filter((i) => i.category_id === c.id)
          .map((i) => ({
            id: i.id,
            category_id: i.category_id,
            name: i.name,
            description: i.description,
            price_minor: i.price_minor,
            image_url: i.image_url,
            available: !!i.is_available,
            is_vegetarian: !!i.is_vegetarian,
            is_spicy: !!i.is_spicy,
            options: groupOptions(optsByItem.get(i.id)),
          })),
      }))
      .filter((c) => c.items.length > 0),
  };
}

function orderView(row) {
  return {
    id: row.id,
    order_number: row.order_number,
    status: row.status,
    payment_status: row.payment_status,
    payment_method: row.payment_method,
    fulfillment_type: row.fulfillment_type,
    currency: row.currency,
    subtotal_minor: row.subtotal_minor,
    tax_minor: row.tax_minor,
    delivery_fee_minor: row.delivery_fee_minor,
    total_minor: row.total_minor,
    items: JSON.parse(row.items_json),
    delivery_address: row.delivery_address_json ? JSON.parse(row.delivery_address_json) : null,
    customer: JSON.parse(row.customer_json),
    notes: row.notes,
    allergy_notes: null,
    pos_status: row.pos_status,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const app = express();
app.set('trust proxy', 1);
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || FRONTEND_ORIGIN.includes(origin) || FRONTEND_ORIGIN.includes('*')) return cb(null, true);
      // Same-origin via nginx (no Origin) or public IP host
      return cb(null, true);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '256kb' }));
app.use(cookieParser());

const uploadDirs = ensureUploadDirs(DATA_DIR);
app.use(
  '/uploads',
  express.static(uploadDirs.root, {
    maxAge: '7d',
    immutable: true,
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ozzy-bites-ec2-api',
    time: nowIso(),
    menu_items: db.prepare('SELECT COUNT(*) AS n FROM menu_items').get().n,
  });
});

app.get('/api/menu', (_req, res) => {
  res.json(buildMenuPayload());
});

app.post('/api/auth/otp/request', (req, res) => {
  const phone = String(req.body?.phone_number || '').trim();
  if (phone.length < 10) return err(res, 422, 'invalid_phone', 'Enter a valid mobile number, e.g. 0300 1234567.');
  console.log(`[ec2-api] OTP for ${phone}: ${DEV_OTP} (dev fixed)`);
  res.json({ ok: true, expires_in_seconds: 300, resend_in_seconds: 30, dev_otp: DEV_OTP });
});

app.post('/api/auth/otp/verify', (req, res) => {
  const phone = String(req.body?.phone_number || '').trim();
  const otp = String(req.body?.otp || '').trim();
  if (otp !== DEV_OTP) return err(res, 401, 'invalid_otp', 'Incorrect code. Try again.');

  let customer = db.prepare('SELECT * FROM customers WHERE phone_number = ?').get(phone);
  let isNew = false;
  if (!customer) {
    isNew = true;
    customer = {
      id: randomUUID(),
      phone_number: phone,
      name: null,
      email: null,
      created_at: nowIso(),
    };
    db.prepare(
      `INSERT INTO customers (id, phone_number, name, email, created_at) VALUES (?, ?, ?, ?, ?)`,
    ).run(customer.id, customer.phone_number, customer.name, customer.email, customer.created_at);
  }

  const token = randomUUID();
  const expires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, customer_id, expires_at) VALUES (?, ?, ?)').run(token, customer.id, expires);
  res.cookie('ozb_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: '/',
  });
  res.json({ customer: customerView(customer), is_new_customer: isNew });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ customer: customerView(req.customer) });
});

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies?.ozb_session;
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie('ozb_session', { path: '/' });
  res.json({ ok: true });
});

app.put('/api/customer/profile', requireAuth, (req, res) => {
  const name = req.body?.name != null ? String(req.body.name).trim().slice(0, 80) : req.customer.name;
  const email = req.body?.email === null ? null : req.body?.email != null ? String(req.body.email).trim().slice(0, 120) : req.customer.email;
  db.prepare('UPDATE customers SET name = ?, email = ? WHERE id = ?').run(name || null, email, req.customer.id);
  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(req.customer.id);
  res.json({ customer: customerView(updated) });
});

app.get('/api/customer/addresses', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM addresses WHERE customer_id = ? ORDER BY is_default DESC, id').all(req.customer.id);
  res.json({
    addresses: rows.map((a) => ({
      id: a.id,
      label: a.label,
      recipient_name: a.recipient_name,
      phone_number: a.phone_number,
      address_line_1: a.address_line_1,
      address_line_2: a.address_line_2,
      area: a.area,
      city: a.city,
      postal_code: a.postal_code,
      delivery_instructions: a.delivery_instructions,
      is_default: !!a.is_default,
    })),
  });
});

app.post('/api/customer/addresses', requireAuth, (req, res) => {
  const body = req.body || {};
  if (!body.address_line_1) return err(res, 422, 'validation_failed', 'Address line is required.');
  const id = randomUUID();
  if (body.is_default) db.prepare('UPDATE addresses SET is_default = 0 WHERE customer_id = ?').run(req.customer.id);
  db.prepare(
    `INSERT INTO addresses
     (id, customer_id, label, recipient_name, phone_number, address_line_1, address_line_2, area, city, postal_code, delivery_instructions, is_default)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    req.customer.id,
    body.label ?? null,
    body.recipient_name ?? null,
    body.phone_number ?? null,
    body.address_line_1,
    body.address_line_2 ?? null,
    body.area ?? null,
    body.city ?? null,
    body.postal_code ?? null,
    body.delivery_instructions ?? null,
    body.is_default ? 1 : 0,
  );
  const a = db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
  res.status(201).json({
    address: {
      id: a.id,
      label: a.label,
      recipient_name: a.recipient_name,
      phone_number: a.phone_number,
      address_line_1: a.address_line_1,
      address_line_2: a.address_line_2,
      area: a.area,
      city: a.city,
      postal_code: a.postal_code,
      delivery_instructions: a.delivery_instructions,
      is_default: !!a.is_default,
    },
  });
});

app.put('/api/customer/addresses/:id', requireAuth, (req, res) => {
  const a = db.prepare('SELECT * FROM addresses WHERE id = ? AND customer_id = ?').get(req.params.id, req.customer.id);
  if (!a) return err(res, 404, 'not_found', 'Address not found.');
  const body = req.body || {};
  if (body.is_default) db.prepare('UPDATE addresses SET is_default = 0 WHERE customer_id = ?').run(req.customer.id);
  db.prepare(
    `UPDATE addresses SET
      label = ?, recipient_name = ?, phone_number = ?, address_line_1 = ?, address_line_2 = ?,
      area = ?, city = ?, postal_code = ?, delivery_instructions = ?, is_default = ?
     WHERE id = ?`,
  ).run(
    body.label ?? a.label,
    body.recipient_name ?? a.recipient_name,
    body.phone_number ?? a.phone_number,
    body.address_line_1 ?? a.address_line_1,
    body.address_line_2 ?? a.address_line_2,
    body.area ?? a.area,
    body.city ?? a.city,
    body.postal_code ?? a.postal_code,
    body.delivery_instructions ?? a.delivery_instructions,
    body.is_default ? 1 : a.is_default,
    a.id,
  );
  const updated = db.prepare('SELECT * FROM addresses WHERE id = ?').get(a.id);
  res.json({
    address: {
      ...updated,
      is_default: !!updated.is_default,
    },
  });
});

app.delete('/api/customer/addresses/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND customer_id = ?').run(req.params.id, req.customer.id);
  res.json({ ok: true });
});

app.delete('/api/customer/account', requireAuth, (req, res) => {
  db.prepare('DELETE FROM customers WHERE id = ?').run(req.customer.id);
  res.clearCookie('ozb_session', { path: '/' });
  res.json({ ok: true });
});

app.post('/api/orders', requireAuth, (req, res) => {
  const idem = req.get('Idempotency-Key');
  if (!idem) return err(res, 400, 'missing_idempotency_key', 'Idempotency-Key header is required.');

  const existing = db.prepare('SELECT * FROM orders WHERE customer_id = ? AND idempotency_key = ?').get(req.customer.id, idem);
  if (existing) return res.status(200).json({ order: orderView(existing), replayed: true });

  const body = req.body || {};
  const lines = Array.isArray(body.items) ? body.items : [];
  if (!lines.length) return err(res, 422, 'validation_failed', 'Cart is empty.');

  const built = [];
  let subtotal = 0;
  for (const line of lines) {
    const item = db.prepare('SELECT * FROM menu_items WHERE id = ? AND is_active = 1').get(line.menu_item_id);
    if (!item || !item.is_available) {
      return err(res, 422, 'cart_invalid', 'An item is unavailable.', {
        issues: [{ menu_item_id: line.menu_item_id, type: 'unavailable' }],
      });
    }
    const qty = Number.parseInt(line.quantity, 10) || 0;
    if (qty < 1 || qty > STORE.max_item_quantity) {
      return err(res, 422, 'cart_invalid', 'Invalid quantity.');
    }
    const selected = Array.isArray(line.selected_options) ? line.selected_options : [];
    const optionRows = selected.length
      ? db
          .prepare(`SELECT * FROM menu_item_options WHERE item_id = ? AND id IN (${selected.map(() => '?').join(',')})`)
          .all(item.id, ...selected)
      : [];
    let unit = item.price_minor;
    const opts = optionRows.map((o) => {
      unit += o.price_delta_minor;
      return { id: o.id, group: o.option_group, name: o.option_name, price_delta_minor: o.price_delta_minor };
    });
    const lineTotal = unit * qty;
    subtotal += lineTotal;
    built.push({
      menu_item_id: item.id,
      name: item.name,
      unit_price_minor: unit,
      quantity: qty,
      options: opts,
      line_total_minor: lineTotal,
    });
  }

  let deliveryFee = 0;
  let deliveryAddress = null;
  if (body.fulfillment_type === 'delivery') {
    deliveryFee = STORE.delivery.fee_minor;
    if (subtotal >= (STORE.delivery.free_delivery_threshold_minor || Infinity)) deliveryFee = 0;
    if (body.address_id) {
      const a = db.prepare('SELECT * FROM addresses WHERE id = ? AND customer_id = ?').get(body.address_id, req.customer.id);
      if (!a) return err(res, 422, 'validation_failed', 'Choose a valid delivery address.');
      deliveryAddress = {
        area: a.area,
        address_line_1: a.address_line_1,
        address_line_2: a.address_line_2,
        city: a.city,
        delivery_instructions: a.delivery_instructions,
      };
    }
  }

  const paymentMethod = String(body.payment_method || 'cash');
  if (!STORE.payment_methods.includes(paymentMethod)) {
    return err(res, 422, 'validation_failed', 'Payment method not available. Cash only for now.');
  }

  const tax = 0;
  const total = subtotal + tax + deliveryFee;
  const id = randomUUID();
  const orderNumber = `OZ-${String(Date.now()).slice(-6)}`;
  const at = nowIso();
  const customerSnap = {
    name: body.customer_name || req.customer.name,
    phone_number: req.customer.phone_number,
  };

  db.prepare(
    `INSERT INTO orders
     (id, order_number, customer_id, status, payment_status, payment_method, fulfillment_type, currency,
      subtotal_minor, tax_minor, delivery_fee_minor, total_minor, items_json, delivery_address_json,
      customer_json, notes, pos_status, idempotency_key, created_at, updated_at)
     VALUES (?, ?, ?, 'placed', 'unpaid', ?, ?, 'PKR', ?, ?, ?, ?, ?, ?, ?, ?, 'sent', ?, ?, ?)`,
  ).run(
    id,
    orderNumber,
    req.customer.id,
    paymentMethod,
    body.fulfillment_type || 'dine_in',
    subtotal,
    tax,
    deliveryFee,
    total,
    JSON.stringify(built),
    deliveryAddress ? JSON.stringify(deliveryAddress) : null,
    JSON.stringify(customerSnap),
    body.notes || null,
    idem,
    at,
    at,
  );

  if (body.customer_name && !req.customer.name) {
    db.prepare('UPDATE customers SET name = ? WHERE id = ?').run(String(body.customer_name).trim().slice(0, 80), req.customer.id);
  }

  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  console.log(`[ec2-api] Order ${orderNumber} total=${(total / 100).toFixed(2)} PKR`);
  res.status(201).json({ order: orderView(row), replayed: false });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const rows = db
    .prepare('SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 50')
    .all(req.customer.id);
  res.json({ orders: rows.map(orderView) });
});

app.get('/api/orders/:id', requireAuth, (req, res) => {
  const row = db
    .prepare('SELECT * FROM orders WHERE customer_id = ? AND (id = ? OR order_number = ?)')
    .get(req.customer.id, req.params.id, req.params.id);
  if (!row) return err(res, 404, 'not_found', 'Order not found.');
  res.json({ order: orderView(row) });
});

mountAdminRoutes(app, db, { dataDir: DATA_DIR });

app.use((err, _req, res, _next) => {
  console.error('[ec2-api]', err);
  res.status(500).json({ error: { code: 'internal_error', message: 'Something went wrong.' } });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[ec2-api] Ozzy Bites API listening on http://0.0.0.0:${PORT}`);
  console.log(`[ec2-api] SQLite: ${DB_PATH}`);
  console.log(`[ec2-api] Uploads: ${uploadDirs.root}`);
  console.log(`[ec2-api] DEV OTP: ${DEV_OTP}`);
});
