/**
 * Shared helpers for the local Mock POS (development/testing only).
 * Catalog shape matches Ozzy `menuImportSchema` (POST /api/admin/menu/import).
 * Order shape matches Ozzy `PosOrderPayload` (GenericWebhookPosAdapter).
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const MOCK_POS_ROOT = __dirname;
export const STATE_DIR = join(__dirname, 'state');
export const CATALOG_PATH = join(STATE_DIR, 'catalog.json');
export const BASE_CATALOG_PATH = join(__dirname, '..', 'seed', 'menu.json');
export const ORDERS_LOG = join(STATE_DIR, 'orders.jsonl');
export const RECEIVED_IDS_PATH = join(STATE_DIR, 'received-event-ids.json');

export function ensureState() {
  if (!existsSync(STATE_DIR)) mkdirSync(STATE_DIR, { recursive: true });
  if (!existsSync(CATALOG_PATH)) {
    copyFileSync(BASE_CATALOG_PATH, CATALOG_PATH);
  }
  if (!existsSync(RECEIVED_IDS_PATH)) {
    writeFileSync(RECEIVED_IDS_PATH, JSON.stringify({ ids: [] }, null, 2));
  }
}

export function loadCatalog() {
  ensureState();
  return JSON.parse(readFileSync(CATALOG_PATH, 'utf8'));
}

export function saveCatalog(catalog) {
  ensureState();
  writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + '\n');
}

export function resetCatalogFromSeed() {
  ensureState();
  copyFileSync(BASE_CATALOG_PATH, CATALOG_PATH);
  return loadCatalog();
}

export function catalogChecksum(catalog) {
  return createHash('sha256').update(JSON.stringify(catalog)).digest('hex').slice(0, 16);
}

export function catalogStats(catalog) {
  return {
    categories: catalog.categories?.length ?? 0,
    products: catalog.items?.length ?? 0,
    version_hint: catalog._mock_version ?? null,
    checksum: catalogChecksum(catalog),
  };
}

export function bumpMockVersion(catalog) {
  catalog._mock_version = (catalog._mock_version ?? 1000) + 1;
  catalog._mock_updated_at = new Date().toISOString();
  return catalog;
}

/** Apply a deterministic set of menu mutations for update simulations. */
export function applyCatalogUpdate(catalog, scenario = 'default') {
  const items = catalog.items ?? [];
  const find = (id) => items.find((i) => i.id === id);
  const findName = (name) => items.find((i) => i.name === name);

  if (scenario === 'default' || scenario === 'price') {
    const burger = findName('Ozzy Special Burger') || find(24);
    if (burger) {
      burger.price_minor = burger.price_minor === 41000 ? 45000 : 41000;
      burger.description = `${burger.description || ''} (mock price update)`.trim();
    }
  }
  if (scenario === 'default' || scenario === 'disable') {
    const fries = findName('Regular Fries') || find(86);
    if (fries) fries.is_available = false;
  }
  if (scenario === 'default' || scenario === 'enable') {
    const pasta = findName('BBQ Pasta') || find(82);
    if (pasta) pasta.is_available = true;
  }
  if (scenario === 'default' || scenario === 'add') {
    if (!find(9001)) {
      items.push({
        id: 9001,
        category_id: 'burgers',
        name: 'Mock Limited Burger',
        description: 'Dev-only SKU added by mock-pos:update.',
        price_minor: 49900,
        image_url: '/menu-food/burger.jpg',
        is_available: true,
        is_active: true,
        is_vegetarian: false,
        is_spicy: true,
        display_order: 99,
        options: [
          { group: 'Size', name: 'Single', price_delta_minor: 0, is_required: true, display_order: 0 },
          { group: 'Size', name: 'Double', price_delta_minor: 15000, is_required: true, display_order: 1 },
        ],
      });
    }
  }
  if (scenario === 'remove') {
    const idx = items.findIndex((i) => i.id === 9001);
    if (idx >= 0) items.splice(idx, 1);
  }
  if (scenario === 'rename') {
    const blaze = findName('Blaze') || find(22);
    if (blaze) blaze.name = blaze.name.includes('(Mock)') ? 'Blaze' : 'Blaze (Mock)';
  }
  if (scenario === 'modifier') {
    const wings = find(3);
    if (wings?.options?.length) {
      const large = wings.options.find((o) => /10/.test(o.name)) || wings.options[wings.options.length - 1];
      if (large) large.price_delta_minor = (large.price_delta_minor || 0) + 1000;
    }
  }

  catalog.items = items;
  catalog.deactivate_missing = catalog.deactivate_missing ?? true;
  return bumpMockVersion(catalog);
}

export function envConfig() {
  const api = (process.env.MOCK_POS_API_URL || process.env.API_BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
  return {
    apiUrl: api,
    adminToken: process.env.ADMIN_IMPORT_TOKEN || process.env.MOCK_POS_ADMIN_TOKEN || '',
    webhookSecret: process.env.POS_WEBHOOK_SECRET || process.env.MOCK_POS_WEBHOOK_SECRET || 'dev-pos-webhook-secret-0123456789',
    listenPort: Number.parseInt(process.env.MOCK_POS_PORT || '8790', 10),
    mode: (process.env.MOCK_POS_MODE || 'success').toLowerCase(),
    delayMs: Number.parseInt(process.env.MOCK_POS_DELAY_MS || '0', 10),
  };
}

export async function pushCatalog(catalog, { apiUrl, adminToken } = envConfig()) {
  if (!adminToken || adminToken.length < 32) {
    throw new Error('ADMIN_IMPORT_TOKEN (or MOCK_POS_ADMIN_TOKEN) must be set (>= 32 chars).');
  }
  const body = {
    categories: catalog.categories,
    items: catalog.items,
    deactivate_missing: catalog.deactivate_missing !== false,
  };
  const url = `${apiUrl}/api/admin/menu/import`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* plain text */
  }
  return { url, status: res.status, ok: res.ok, body: json ?? text };
}

export function maskPhone(phone) {
  if (!phone || typeof phone !== 'string') return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '****';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

export function verifyOzzySignature(secret, header, rawBody) {
  if (!secret || !header) return false;
  const m = /^t=(\d+),v1=([0-9a-f]+)$/i.exec(header.trim());
  if (!m) return false;
  const ts = Number.parseInt(m[1], 10);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 300) return false;
  const expected = createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(m[2], 'hex');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function loadReceivedIds() {
  ensureState();
  return JSON.parse(readFileSync(RECEIVED_IDS_PATH, 'utf8'));
}

export function rememberEventId(eventId) {
  const data = loadReceivedIds();
  if (!data.ids.includes(eventId)) {
    data.ids.push(eventId);
    if (data.ids.length > 5000) data.ids = data.ids.slice(-4000);
    writeFileSync(RECEIVED_IDS_PATH, JSON.stringify(data, null, 2));
  }
}

export function hasEventId(eventId) {
  return loadReceivedIds().ids.includes(eventId);
}

export function logOrder(entry) {
  ensureState();
  appendFileSync(ORDERS_LOG, JSON.stringify(entry) + '\n');
}

export function nextMockOrderId() {
  ensureState();
  const path = join(STATE_DIR, 'seq.json');
  let seq = { n: 10000 };
  if (existsSync(path)) seq = JSON.parse(readFileSync(path, 'utf8'));
  seq.n += 1;
  writeFileSync(path, JSON.stringify(seq));
  return `MOCK-${seq.n}`;
}

export function printBanner(title) {
  console.log('');
  console.log('MOCK POS');
  console.log('--------');
  if (title) console.log(title);
}
