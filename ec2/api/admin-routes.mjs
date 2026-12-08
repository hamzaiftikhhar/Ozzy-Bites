/**
 * Admin API — email/password accounts stored in SQLite (scrypt hashes).
 * Cookie `ozb_admin` + optional Bearer token.
 */
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { createUploadMiddleware, ensureUploadDirs, persistMenuPhoto } from './uploads.mjs';

const OWNER_EMAIL = (process.env.ADMIN_EMAIL || '1081abdullahshahbaz@gmail.com').trim().toLowerCase();
const OWNER_PASSWORD = process.env.ADMIN_PASSWORD || 'Slimshaddy@1001';
const adminSessions = new Map(); // token -> { adminId, email, name, expiresAt }

function nowIso() {
  return new Date().toISOString();
}

function err(res, status, code, message, details) {
  return res.status(status).json({ error: { code, message, details } });
}

function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const hash = scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, expectedHash) {
  try {
    const got = scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (got.length !== expected.length) return false;
    return timingSafeEqual(got, expected);
  } catch {
    return false;
  }
}

function ensureAdminTable(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      name TEXT,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      created_by TEXT
    );
  `);

  const count = db.prepare('SELECT COUNT(*) AS n FROM admins').get().n;
  if (count === 0) {
    const { salt, hash } = hashPassword(OWNER_PASSWORD);
    db.prepare(
      `INSERT INTO admins (id, email, name, password_salt, password_hash, is_active, created_at, created_by)
       VALUES (?, ?, ?, ?, ?, 1, ?, NULL)`,
    ).run(randomUUID(), OWNER_EMAIL, 'Owner', salt, hash, nowIso());
    console.log(`[ec2-api] Seeded owner admin: ${OWNER_EMAIL}`);
  } else {
    const owner = db.prepare('SELECT id, password_salt, password_hash FROM admins WHERE email = ?').get(OWNER_EMAIL);
    if (!owner) {
      const { salt, hash } = hashPassword(OWNER_PASSWORD);
      db.prepare(
        `INSERT INTO admins (id, email, name, password_salt, password_hash, is_active, created_at, created_by)
         VALUES (?, ?, ?, ?, ?, 1, ?, NULL)`,
      ).run(randomUUID(), OWNER_EMAIL, 'Owner', salt, hash, nowIso());
      console.log(`[ec2-api] Added owner admin: ${OWNER_EMAIL}`);
    } else if (!verifyPassword(OWNER_PASSWORD, owner.password_salt, owner.password_hash)) {
      // Keep env credentials authoritative for the owner account.
      const { salt, hash } = hashPassword(OWNER_PASSWORD);
      db.prepare('UPDATE admins SET password_salt = ?, password_hash = ?, is_active = 1 WHERE id = ?').run(
        salt,
        hash,
        owner.id,
      );
      console.log(`[ec2-api] Synced owner admin password: ${OWNER_EMAIL}`);
    }
  }
}

function readAdminToken(req) {
  const cookie = req.cookies?.ozb_admin;
  if (cookie) return cookie;
  const auth = String(req.headers.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return null;
}

function getAdmin(req) {
  const token = readAdminToken(req);
  if (!token) return null;
  const sess = adminSessions.get(token);
  if (!sess || sess.expiresAt < Date.now()) {
    adminSessions.delete(token);
    return null;
  }
  return { token, ...sess };
}

function requireAdmin(req, res, next) {
  const admin = getAdmin(req);
  if (!admin) return err(res, 401, 'unauthorized', 'Admin login required.');
  req.admin = admin;
  next();
}

function issueSession(res, adminRow) {
  const token = randomUUID();
  adminSessions.set(token, {
    adminId: adminRow.id,
    email: adminRow.email,
    name: adminRow.name,
    expiresAt: Date.now() + 12 * 60 * 60 * 1000,
  });
  res.cookie('ozb_admin', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  });
  return token;
}

function adminPublic(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    is_active: !!row.is_active,
    created_at: row.created_at,
  };
}

function rangeBounds(rangeKey) {
  const now = new Date();
  const end = now.toISOString();
  const startOfLocalDay = new Date(now);
  startOfLocalDay.setHours(0, 0, 0, 0);

  if (rangeKey === 'week') {
    const from = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: end, label: 'Last 7 days' };
  }
  if (rangeKey === 'month') {
    const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    return { from: from.toISOString(), to: end, label: 'Last 30 days' };
  }
  // today (default)
  return { from: startOfLocalDay.toISOString(), to: end, label: 'Today' };
}

export function mountAdminRoutes(app, db, options = {}) {
  ensureAdminTable(db);
  const dataDir = options.dataDir;
  const uploadDirs = dataDir ? ensureUploadDirs(dataDir) : null;
  const uploadPhoto = uploadDirs ? createUploadMiddleware(uploadDirs.menu) : null;

  app.post('/api/admin/login', (req, res) => {
    const email = String(req.body?.email || '')
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) return err(res, 422, 'validation_failed', 'Email and password are required.');

    const row = db.prepare('SELECT * FROM admins WHERE email = ?').get(email);
    if (!row || !row.is_active || !verifyPassword(password, row.password_salt, row.password_hash)) {
      return err(res, 401, 'invalid_credentials', 'Wrong email or password.');
    }

    const token = issueSession(res, row);
    res.json({ ok: true, role: 'admin', token, admin: adminPublic(row) });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = readAdminToken(req);
    if (token) adminSessions.delete(token);
    res.clearCookie('ozb_admin', { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/admin/me', (req, res) => {
    const admin = getAdmin(req);
    if (!admin) return err(res, 401, 'unauthorized', 'Admin login required.');
    const row = db.prepare('SELECT * FROM admins WHERE id = ?').get(admin.adminId);
    if (!row || !row.is_active) return err(res, 401, 'unauthorized', 'Admin login required.');
    res.json({ ok: true, role: 'admin', admin: adminPublic(row) });
  });

  app.get('/api/admin/admins', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM admins ORDER BY created_at ASC').all();
    res.json({ admins: rows.map(adminPublic) });
  });

  app.post('/api/admin/admins', requireAdmin, (req, res) => {
    const email = String(req.body?.email || '')
      .trim()
      .toLowerCase();
    const name = String(req.body?.name || '').trim() || 'Admin';
    const password = String(req.body?.password || '');
    if (!email || !email.includes('@')) return err(res, 422, 'validation_failed', 'Valid email is required.');
    if (password.length < 8) return err(res, 422, 'validation_failed', 'Password must be at least 8 characters.');

    const exists = db.prepare('SELECT id FROM admins WHERE email = ?').get(email);
    if (exists) return err(res, 409, 'conflict', 'An admin with that email already exists.');

    const { salt, hash } = hashPassword(password);
    const id = randomUUID();
    db.prepare(
      `INSERT INTO admins (id, email, name, password_salt, password_hash, is_active, created_at, created_by)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
    ).run(id, email, name, salt, hash, nowIso(), req.admin.adminId);

    res.status(201).json({ admin: adminPublic(db.prepare('SELECT * FROM admins WHERE id = ?').get(id)) });
  });

  app.patch('/api/admin/admins/:id', requireAdmin, (req, res) => {
    const row = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.params.id);
    if (!row) return err(res, 404, 'not_found', 'Admin not found.');

    if (req.body?.is_active === false || req.body?.is_active === 0) {
      if (row.email === OWNER_EMAIL) {
        return err(res, 422, 'validation_failed', 'The owner admin cannot be deactivated.');
      }
      if (row.id === req.admin.adminId) {
        return err(res, 422, 'validation_failed', 'You cannot deactivate your own account.');
      }
      db.prepare('UPDATE admins SET is_active = 0 WHERE id = ?').run(row.id);
    }

    if (req.body?.is_active === true || req.body?.is_active === 1) {
      db.prepare('UPDATE admins SET is_active = 1 WHERE id = ?').run(row.id);
    }

    if (req.body?.password) {
      const password = String(req.body.password);
      if (password.length < 8) return err(res, 422, 'validation_failed', 'Password must be at least 8 characters.');
      const { salt, hash } = hashPassword(password);
      db.prepare('UPDATE admins SET password_salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, row.id);
    }

    if (req.body?.name != null) {
      db.prepare('UPDATE admins SET name = ? WHERE id = ?').run(String(req.body.name).trim() || row.name, row.id);
    }

    res.json({ admin: adminPublic(db.prepare('SELECT * FROM admins WHERE id = ?').get(row.id)) });
  });

  app.get('/api/admin/stats', requireAdmin, (_req, res) => {
    const customers = db.prepare('SELECT COUNT(*) AS n FROM customers').get().n;
    const orders = db.prepare('SELECT COUNT(*) AS n FROM orders').get().n;
    const items = db.prepare('SELECT COUNT(*) AS n FROM menu_items WHERE is_active = 1').get().n;
    const revenue =
      db.prepare(`SELECT COALESCE(SUM(total_minor), 0) AS n FROM orders WHERE status != 'cancelled'`).get().n;
    const recent = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5').all();
    res.json({
      customers,
      orders,
      items,
      revenue_minor: revenue,
      recent_orders: recent.map((o) => ({
        id: o.id,
        order_number: o.order_number,
        status: o.status,
        fulfillment_type: o.fulfillment_type,
        total_minor: o.total_minor,
        created_at: o.created_at,
        customer: JSON.parse(o.customer_json || '{}'),
      })),
    });
  });

  app.get('/api/admin/customers', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM customers ORDER BY created_at DESC LIMIT 200').all();
    res.json({
      customers: rows.map((c) => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone_number: c.phone_number,
        created_at: c.created_at,
      })),
    });
  });

  app.get('/api/admin/orders', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200').all();
    res.json({
      orders: rows.map((o) => ({
        id: o.id,
        order_number: o.order_number,
        status: o.status,
        payment_status: o.payment_status,
        payment_method: o.payment_method,
        fulfillment_type: o.fulfillment_type,
        total_minor: o.total_minor,
        currency: o.currency,
        items: JSON.parse(o.items_json || '[]'),
        customer: JSON.parse(o.customer_json || '{}'),
        created_at: o.created_at,
      })),
    });
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
    const status = String(req.body?.status || '');
    const allowed = ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled'];
    if (!allowed.includes(status)) return err(res, 422, 'validation_failed', 'Invalid status.');
    const row = db.prepare('SELECT * FROM orders WHERE id = ? OR order_number = ?').get(req.params.id, req.params.id);
    if (!row) return err(res, 404, 'not_found', 'Order not found.');
    db.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), row.id);
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(row.id);
    res.json({
      order: {
        id: updated.id,
        order_number: updated.order_number,
        status: updated.status,
        updated_at: updated.updated_at,
      },
    });
  });

  app.get('/api/admin/categories', requireAdmin, (_req, res) => {
    const rows = db.prepare('SELECT * FROM categories ORDER BY display_order, name').all();
    res.json({ categories: rows });
  });

  app.post('/api/admin/categories', requireAdmin, (req, res) => {
    const id = String(req.body?.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, '');
    const name = String(req.body?.name || '').trim();
    if (!id || !name) return err(res, 422, 'validation_failed', 'id and name are required.');
    db.prepare(
      `INSERT OR REPLACE INTO categories (id, name, description, display_order, is_active)
       VALUES (?, ?, ?, ?, 1)`,
    ).run(id, name, req.body?.description ?? null, Number(req.body?.display_order) || 0);
    res.status(201).json({ category: db.prepare('SELECT * FROM categories WHERE id = ?').get(id) });
  });

  app.get('/api/admin/items', requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT i.*, c.name AS category_name
         FROM menu_items i
         LEFT JOIN categories c ON c.id = i.category_id
         ORDER BY i.display_order, i.name`,
      )
      .all();
    res.json({ items: rows });
  });

  app.post('/api/admin/items', requireAdmin, (req, res) => {
    const b = req.body || {};
    const name = String(b.name || '').trim();
    const category_id = String(b.category_id || '').trim();
    const price_minor = Number.parseInt(b.price_minor, 10);
    if (!name || !category_id || !Number.isFinite(price_minor) || price_minor < 0) {
      return err(res, 422, 'validation_failed', 'name, category_id, and price_minor are required.');
    }
    const cat = db.prepare('SELECT id FROM categories WHERE id = ?').get(category_id);
    if (!cat) return err(res, 422, 'validation_failed', 'Unknown category_id.');

    const maxId = db.prepare('SELECT COALESCE(MAX(id), 1000) AS n FROM menu_items').get().n;
    const id = Number.parseInt(b.id, 10) > 0 ? Number.parseInt(b.id, 10) : maxId + 1;

    db.prepare(
      `INSERT INTO menu_items
       (id, category_id, name, description, price_minor, image_url, is_available, is_active, is_vegetarian, is_spicy, display_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    ).run(
      id,
      category_id,
      name,
      String(b.description || ''),
      price_minor,
      b.image_url || null,
      b.is_available === false ? 0 : 1,
      b.is_vegetarian ? 1 : 0,
      b.is_spicy ? 1 : 0,
      Number(b.display_order) || 0,
    );
    res.status(201).json({ item: db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) });
  });

  app.put('/api/admin/items/:id', requireAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id);
    if (!existing) return err(res, 404, 'not_found', 'Item not found.');
    const b = req.body || {};
    db.prepare(
      `UPDATE menu_items SET
        category_id = ?, name = ?, description = ?, price_minor = ?, image_url = ?,
        is_available = ?, is_active = ?, is_vegetarian = ?, is_spicy = ?, display_order = ?
       WHERE id = ?`,
    ).run(
      b.category_id ?? existing.category_id,
      b.name != null ? String(b.name).trim() : existing.name,
      b.description != null ? String(b.description) : existing.description,
      b.price_minor != null ? Number.parseInt(b.price_minor, 10) : existing.price_minor,
      b.image_url !== undefined ? b.image_url : existing.image_url,
      b.is_available === undefined ? existing.is_available : b.is_available ? 1 : 0,
      b.is_active === undefined ? existing.is_active : b.is_active ? 1 : 0,
      b.is_vegetarian === undefined ? existing.is_vegetarian : b.is_vegetarian ? 1 : 0,
      b.is_spicy === undefined ? existing.is_spicy : b.is_spicy ? 1 : 0,
      b.display_order != null ? Number(b.display_order) : existing.display_order,
      id,
    );
    res.json({ item: db.prepare('SELECT * FROM menu_items WHERE id = ?').get(id) });
  });

  app.delete('/api/admin/items/:id', requireAdmin, (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = db.prepare('SELECT id FROM menu_items WHERE id = ?').get(id);
    if (!existing) return err(res, 404, 'not_found', 'Item not found.');
    db.prepare('UPDATE menu_items SET is_active = 0, is_available = 0 WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.post('/api/admin/uploads', requireAdmin, (req, res) => {
    if (!uploadPhoto || !uploadDirs) {
      return err(res, 503, 'uploads_unavailable', 'Upload storage is not configured.');
    }
    uploadPhoto(req, res, (uploadErr) => {
      if (uploadErr) {
        const message =
          uploadErr.code === 'LIMIT_FILE_SIZE'
            ? 'Image must be 2.5 MB or smaller.'
            : uploadErr.message || 'Upload failed.';
        return err(res, 422, 'validation_failed', message);
      }
      try {
        const saved = persistMenuPhoto(req.file, uploadDirs.menu);
        return res.status(201).json({
          url: saved.url,
          bytes: saved.bytes,
          mime: saved.mime,
        });
      } catch (e) {
        return err(res, e.status || 500, e.code || 'internal_error', e.message || 'Upload failed.');
      }
    });
  });

  app.get('/api/admin/reports/sales', requireAdmin, (req, res) => {
    const rangeKey = String(req.query.range || 'today').toLowerCase();
    const allowed = new Set(['today', 'week', 'month']);
    const key = allowed.has(rangeKey) ? rangeKey : 'today';
    const { from, to, label } = rangeBounds(key);

    const rows = db
      .prepare(
        `SELECT fulfillment_type, status, total_minor, created_at
         FROM orders
         WHERE created_at >= ? AND created_at <= ?
         ORDER BY created_at ASC`,
      )
      .all(from, to);

    const byFulfillment = {
      delivery: { type: 'delivery', orders: 0, cancelled: 0, revenue_minor: 0 },
      dine_in: { type: 'dine_in', orders: 0, cancelled: 0, revenue_minor: 0 },
      pickup: { type: 'pickup', orders: 0, cancelled: 0, revenue_minor: 0 },
    };
    const byDayMap = new Map();

    let orders = 0;
    let cancelled = 0;
    let revenue_minor = 0;

    for (const row of rows) {
      orders += 1;
      const ft = byFulfillment[row.fulfillment_type] ? row.fulfillment_type : 'pickup';
      const bucket = byFulfillment[ft];
      bucket.orders += 1;
      const isCancelled = row.status === 'cancelled';
      if (isCancelled) {
        cancelled += 1;
        bucket.cancelled += 1;
      } else {
        revenue_minor += row.total_minor;
        bucket.revenue_minor += row.total_minor;
      }

      const day = String(row.created_at).slice(0, 10);
      if (!byDayMap.has(day)) {
        byDayMap.set(day, {
          date: day,
          orders: 0,
          cancelled: 0,
          revenue_minor: 0,
          delivery: 0,
          dine_in: 0,
          pickup: 0,
        });
      }
      const dayRow = byDayMap.get(day);
      dayRow.orders += 1;
      if (isCancelled) dayRow.cancelled += 1;
      else dayRow.revenue_minor += row.total_minor;
      if (ft === 'delivery') dayRow.delivery += 1;
      else if (ft === 'dine_in') dayRow.dine_in += 1;
      else dayRow.pickup += 1;
    }

    const completed = orders - cancelled;
    res.json({
      range: { key, label, from, to },
      totals: {
        orders,
        cancelled,
        completed,
        revenue_minor,
        avg_order_minor: completed > 0 ? Math.round(revenue_minor / completed) : 0,
      },
      by_fulfillment: ['delivery', 'dine_in', 'pickup'].map((t) => byFulfillment[t]),
      by_day: [...byDayMap.values()],
    });
  });

  console.log(`[ec2-api] Admin login: email + password (owner ${OWNER_EMAIL})`);
}
