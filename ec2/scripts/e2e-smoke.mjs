#!/usr/bin/env node
/**
 * End-to-end smoke test against the simple EC2 API (no Docker, no browser).
 * Usage: node ec2/scripts/e2e-smoke.mjs [baseUrl]
 */
const BASE = (process.argv[2] || process.env.API_BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');

function fail(msg, extra) {
  console.error('FAIL:', msg);
  if (extra) console.error(extra);
  process.exit(1);
}

function ok(msg) {
  console.log('OK  ', msg);
}

async function req(path, { method = 'GET', body, headers = {}, cookie } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = res.headers.getSetCookie?.() || [];
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* ignore */
  }
  return { status: res.status, json, text, setCookie };
}

function jarFrom(setCookie, prev = '') {
  const map = new Map();
  for (const part of prev.split(';').map((s) => s.trim()).filter(Boolean)) {
    const i = part.indexOf('=');
    if (i > 0) map.set(part.slice(0, i), part.slice(i + 1));
  }
  for (const c of setCookie) {
    const first = c.split(';')[0];
    const i = first.indexOf('=');
    if (i > 0) map.set(first.slice(0, i), first.slice(i + 1));
  }
  return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

const phone = `0300${String(Date.now()).slice(-7)}`;

console.log('E2E smoke →', BASE);
console.log('');

const health = await req('/api/health');
if (health.status !== 200 || !health.json?.ok) fail('health', health.text);
ok(`health (${health.json.menu_items} menu items in DB)`);

const menu = await req('/api/menu');
if (menu.status !== 200) fail('menu status', menu.text);
const cats = menu.json?.categories || [];
const items = cats.flatMap((c) => c.items || []);
if (!cats.length || !items.length) fail('menu empty');
ok(`menu: ${cats.length} categories, ${items.length} items`);

const pick =
  items.find((i) => i.available !== false && !(i.options || []).some((o) => o.required)) ||
  items.find((i) => i.available !== false);
if (!pick) fail('no orderable item');
ok(`picked item #${pick.id} ${pick.name}`);

const otpReq = await req('/api/auth/otp/request', { method: 'POST', body: { phone_number: phone } });
if (otpReq.status !== 200) fail('otp request', otpReq.text);
const otp = otpReq.json?.dev_otp || process.env.DEV_FIXED_OTP || '123456';
ok(`otp requested (using ${otp})`);

let cookie = '';
const verify = await req('/api/auth/otp/verify', { method: 'POST', body: { phone_number: phone, otp } });
if (verify.status !== 200 || !verify.json?.customer) fail('otp verify', verify.text);
cookie = jarFrom(verify.setCookie, cookie);
if (!cookie.includes('ozb_session')) fail('session cookie missing', verify.setCookie);
ok(`logged in as ${verify.json.customer.phone_number}`);

const profile = await req('/api/customer/profile', {
  method: 'PUT',
  cookie,
  body: { name: 'E2E Student' },
});
if (profile.status !== 200) fail('profile', profile.text);
ok('profile updated');

const orderBody = {
  items: [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }],
  fulfillment_type: 'dine_in',
  payment_method: 'cash',
  customer_name: 'E2E Student',
};
const idem = `e2e-${Date.now()}`;
const order = await req('/api/orders', {
  method: 'POST',
  cookie,
  headers: { 'Idempotency-Key': idem },
  body: orderBody,
});
if (order.status !== 201 || !order.json?.order?.id) fail('create order', order.text);
ok(`order created ${order.json.order.order_number} total_minor=${order.json.order.total_minor}`);

const replay = await req('/api/orders', {
  method: 'POST',
  cookie,
  headers: { 'Idempotency-Key': idem },
  body: orderBody,
});
if (replay.status !== 200 || replay.json?.order?.id !== order.json.order.id) {
  fail('idempotent replay', replay.text);
}
ok('idempotent replay returned same order');

const got = await req(`/api/orders/${order.json.order.id}`, { cookie });
if (got.status !== 200 || got.json?.order?.status !== 'placed') fail('get order', got.text);
ok('order fetch status=placed');

const list = await req('/api/orders', { cookie });
if (list.status !== 200 || !list.json?.orders?.some((o) => o.id === order.json.order.id)) {
  fail('list orders', list.text);
}
ok('order appears in history');

const menuPay = await req('/api/menu');
const methods = menuPay.json?.store?.payment_methods || [];
if (!methods.includes('cash') || methods.includes('jazzcash') || methods.includes('easypaisa')) {
  fail('payment methods should be cash-only', JSON.stringify(methods));
}
ok(`store payment_methods=${JSON.stringify(methods)}`);

const badAdmin = await req('/api/admin/login', {
  method: 'POST',
  body: { email: '1081abdullahshahbaz@gmail.com', password: 'wrong' },
});
if (badAdmin.status !== 401) fail('admin bad password should 401', badAdmin.text);
ok('admin rejects bad password');

const adminLogin = await req('/api/admin/login', {
  method: 'POST',
  body: {
    email: process.env.ADMIN_EMAIL || '1081abdullahshahbaz@gmail.com',
    password: process.env.ADMIN_PASSWORD || 'Slimshaddy@1001',
  },
});
if (adminLogin.status !== 200 || !adminLogin.json?.token) fail('admin login', adminLogin.text);
let adminCookie = jarFrom(adminLogin.setCookie, '');
const adminAuth = { Authorization: `Bearer ${adminLogin.json.token}` };
ok('admin logged in (token + cookie)');

const stats = await req('/api/admin/stats', { cookie: adminCookie, headers: adminAuth });
if (stats.status !== 200 || typeof stats.json?.orders !== 'number') fail('admin stats', stats.text);
ok(`admin stats orders=${stats.json.orders} items=${stats.json.items}`);

const adminItems = await req('/api/admin/items', { headers: adminAuth });
if (adminItems.status !== 200 || !Array.isArray(adminItems.json?.items)) fail('admin items', adminItems.text);
ok(`admin items count=${adminItems.json.items.length}`);

const adminCats = await req('/api/admin/categories', { headers: adminAuth });
const catId = adminCats.json?.categories?.[0]?.id;
if (!catId) fail('admin categories empty', adminCats.text);

const created = await req('/api/admin/items', {
  method: 'POST',
  headers: adminAuth,
  body: {
    name: 'E2E Admin Burger',
    category_id: catId,
    price_minor: 49900,
    description: 'Created by e2e smoke',
  },
});
if (created.status !== 201 || !created.json?.item?.id) fail('admin create item', created.text);
ok(`admin created item id=${created.json.item.id}`);

const patch = await req(`/api/admin/orders/${order.json.order.id}/status`, {
  method: 'PATCH',
  headers: adminAuth,
  body: { status: 'accepted' },
});
if (patch.status !== 200 || patch.json?.order?.status !== 'accepted') fail('admin order status', patch.text);
ok('admin updated order status to accepted');

const users = await req('/api/admin/customers', { headers: adminAuth });
if (users.status !== 200 || !Array.isArray(users.json?.customers)) fail('admin customers', users.text);
ok(`admin customers count=${users.json.customers.length}`);

const report = await req('/api/admin/reports/sales?range=week', { headers: adminAuth });
if (
  report.status !== 200 ||
  !report.json?.totals ||
  !Array.isArray(report.json?.by_fulfillment) ||
  report.json.by_fulfillment.length !== 3
) {
  fail('sales report', report.text);
}
ok(
  `sales report week revenue=${report.json.totals.revenue_minor} orders=${report.json.totals.orders}`,
);

// 1×1 PNG
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const form = new FormData();
form.append('photo', new Blob([png], { type: 'image/png' }), 'pixel.png');
const uploadRes = await fetch(`${BASE}/api/admin/uploads`, {
  method: 'POST',
  headers: { ...adminAuth, Accept: 'application/json' },
  body: form,
});
const uploadText = await uploadRes.text();
let uploadJson = null;
try {
  uploadJson = JSON.parse(uploadText);
} catch {
  /* ignore */
}
if (uploadRes.status !== 201 || !uploadJson?.url?.startsWith('/uploads/menu/')) {
  fail('menu photo upload', uploadText);
}
const served = await fetch(`${BASE}${uploadJson.url}`);
if (served.status !== 200) fail('uploaded photo not served', await served.text());
ok(`menu photo uploaded ${uploadJson.url}`);

console.log('');
console.log('ALL E2E CHECKS PASSED');
