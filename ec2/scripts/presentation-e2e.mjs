#!/usr/bin/env node
/**
 * Presentation readiness E2E — live EC2/Next demo paths.
 * Requires API :8787 and Next :3000.
 *
 * Usage: npm run test:presentation
 */
const API = (process.env.API_BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const WEB = (process.env.WEB_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || '1081abdullahshahbaz@gmail.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Slimshaddy@1001';

let failed = 0;

function ok(msg) {
  console.log('OK  ', msg);
}
function fail(msg, extra) {
  failed += 1;
  console.error('FAIL:', msg);
  if (extra != null) console.error(typeof extra === 'string' ? extra.slice(0, 600) : extra);
}

async function req(base, path, { method = 'GET', body, headers = {}, cookie, formData } = {}) {
  const h = {
    Accept: 'application/json',
    ...(cookie ? { Cookie: cookie } : {}),
    ...headers,
  };
  let payload;
  if (formData) payload = formData;
  else if (body !== undefined) {
    h['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${base}${path}`, { method, headers: h, body: payload });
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

async function loginCustomer(base, phone) {
  await req(base, '/api/auth/otp/request', { method: 'POST', body: { phone_number: phone } });
  const v = await req(base, '/api/auth/otp/verify', {
    method: 'POST',
    body: { phone_number: phone, otp: '123456' },
  });
  return { cookie: jarFrom(v.setCookie, ''), status: v.status, json: v.json };
}

function orderBody(itemId, fulfillment_type, extras = {}) {
  return {
    items: [{ menu_item_id: itemId, quantity: 1, selected_options: [] }],
    fulfillment_type,
    payment_method: 'cash',
    customer_name: 'Presentation Tester',
    ...extras,
  };
}

async function placeOrder(base, cookie, itemId, fulfillment_type, extras = {}) {
  const idem = `pres-${fulfillment_type}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
  return req(base, '/api/orders', {
    method: 'POST',
    cookie,
    headers: { 'Idempotency-Key': idem },
    body: orderBody(itemId, fulfillment_type, extras),
  });
}

console.log(`Presentation E2E → API ${API} | WEB ${WEB}\n`);

// --- Pages + health ---
{
  const api = await req(API, '/api/health');
  if (api.status === 200 && api.json?.ok) ok(`API health (${api.json.menu_items} items)`);
  else fail('API health', api.text);

  const web = await req(WEB, '/api/health');
  if (web.status === 200 && web.json?.ok) ok('Next /api proxy health');
  else fail('Next proxy health — start Next on :3000', web.text);

  for (const path of ['/', '/menu', '/checkout', '/admin', '/track']) {
    const res = await fetch(`${WEB}${path}`);
    if (res.status === 200) ok(`Page ${path}`);
    else fail(`Page ${path}`, res.status);
  }
}

// --- Menu / store ---
let itemId = null;
{
  const menu = await req(API, '/api/menu');
  const cats = menu.json?.categories || [];
  const items = cats.flatMap((c) => c.items || []);
  const store = menu.json?.store;
  const pick =
    items.find((i) => i.available !== false && !(i.options || []).some((o) => o.required)) ||
    items.find((i) => i.available !== false);

  if (store?.fulfillment?.delivery && store.fulfillment.pickup && store.fulfillment.dine_in) {
    ok('Store: delivery + dine-in + takeaway enabled');
  } else fail('store fulfillment', store);

  const methods = store?.payment_methods || [];
  if (methods.includes('cash') && !methods.includes('jazzcash') && !methods.includes('easypaisa')) {
    ok(`Payments cash-only ${JSON.stringify(methods)}`);
  } else fail('payment methods', methods);

  itemId = pick?.id;
  if (itemId) ok(`Orderable item #${itemId} ${pick.name}`);
  else fail('no orderable menu item', menu.text);
}

if (!itemId) {
  console.error('\nStopped — no menu item.');
  process.exit(1);
}

// --- Customer via Next proxy ---
const phone = `0300${String(Date.now()).slice(-7)}`;
let session = '';
{
  const login = await loginCustomer(WEB, phone);
  session = login.cookie;
  if (login.status === 200 && session.includes('ozb_session')) ok(`Customer OTP login via proxy (${phone})`);
  else fail('customer login', login.json || login.status);

  const me = await req(WEB, '/api/auth/me', { cookie: session });
  if (me.status === 200) ok('auth/me via proxy');
  else fail('auth/me', me.text);

  const profile = await req(WEB, '/api/customer/profile', {
    method: 'PUT',
    cookie: session,
    body: { name: 'Presentation Tester' },
  });
  if (profile.status === 200) ok('Profile updated');
  else fail('profile', profile.text);
}

const orders = {};
{
  const dine = await placeOrder(WEB, session, itemId, 'dine_in');
  if (dine.status === 201 && dine.json?.order?.fulfillment_type === 'dine_in') {
    orders.dine_in = dine.json.order;
    ok(`Dine-in ${dine.json.order.order_number}`);
  } else fail('dine-in order', dine.text);

  const takeaway = await placeOrder(WEB, session, itemId, 'pickup');
  if (takeaway.status === 201 && takeaway.json?.order?.fulfillment_type === 'pickup') {
    orders.pickup = takeaway.json.order;
    ok(`Takeaway ${takeaway.json.order.order_number}`);
  } else fail('takeaway order', takeaway.text);

  const addr = await req(WEB, '/api/customer/addresses', {
    method: 'POST',
    cookie: session,
    body: {
      label: 'Home',
      recipient_name: 'Presentation Tester',
      phone_number: phone,
      address_line_1: 'House 1, Demo Street',
      area: 'Kot Radha Kishan',
      city: 'Kot Radha Kishan',
      is_default: true,
    },
  });
  const addressId = addr.json?.address?.id;
  if ((addr.status === 201 || addr.status === 200) && addressId) ok(`Address ${addressId}`);
  else fail('address', addr.text);

  const delivery = await placeOrder(WEB, session, itemId, 'delivery', { address_id: addressId });
  if (delivery.status === 201 && delivery.json?.order?.fulfillment_type === 'delivery') {
    orders.delivery = delivery.json.order;
    ok(
      `Delivery ${delivery.json.order.order_number} fee=${delivery.json.order.delivery_fee_minor}`,
    );
  } else fail('delivery order', delivery.text);

  const badPay = await req(WEB, '/api/orders', {
    method: 'POST',
    cookie: session,
    headers: { 'Idempotency-Key': `pres-bad-${Date.now()}` },
    body: orderBody(itemId, 'dine_in', { payment_method: 'jazzcash' }),
  });
  if (badPay.status === 422) ok('JazzCash rejected');
  else fail('jazzcash should 422', badPay.text);
}

// --- Admin path ---
let adminAuth = {};
{
  const login = await req(WEB, '/api/admin/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  if (login.status === 200 && login.json?.token) {
    adminAuth = { Authorization: `Bearer ${login.json.token}` };
    ok('Admin login via proxy');
  } else fail('admin login', login.text);

  const bad = await req(API, '/api/admin/login', {
    method: 'POST',
    body: { email: ADMIN_EMAIL, password: 'not-the-password' },
  });
  if (bad.status === 401) ok('Bad admin password rejected');
  else fail('bad admin password', bad.text);

  const stats = await req(API, '/api/admin/stats', { headers: adminAuth });
  if (stats.status === 200) ok(`Admin stats orders=${stats.json.orders}`);
  else fail('stats', stats.text);

  for (const range of ['today', 'week', 'month']) {
    const report = await req(API, `/api/admin/reports/sales?range=${range}`, { headers: adminAuth });
    const types = (report.json?.by_fulfillment || []).map((x) => x.type).sort().join(',');
    if (report.status === 200 && types === 'delivery,dine_in,pickup') {
      ok(`Report ${range}: Rs.${report.json.totals.revenue_minor / 100} / ${report.json.totals.orders} orders`);
    } else fail(`report ${range}`, report.text);
  }

  if (orders.pickup) {
    const patch = await req(API, `/api/admin/orders/${orders.pickup.id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: { status: 'ready' },
    });
    const cust = await req(WEB, `/api/orders/${orders.pickup.id}`, { cookie: session });
    if (patch.status === 200 && cust.json?.order?.status === 'ready') ok('Takeaway → ready (customer sees it)');
    else fail('takeaway status', { patch: patch.text, cust: cust.text });
  }

  if (orders.dine_in) {
    const patch = await req(API, `/api/admin/orders/${orders.dine_in.order_number}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: { status: 'preparing' },
    });
    const cust = await req(WEB, `/api/orders/${orders.dine_in.id}`, { cookie: session });
    if (patch.status === 200 && cust.json?.order?.status === 'preparing') {
      ok('Dine-in → preparing via order_number');
    } else fail('dine-in status', { patch: patch.text, cust: cust.text });
  }

  const staffEmail = `kitchen.${Date.now()}@ozzybites.test`;
  const staff = await req(API, '/api/admin/admins', {
    method: 'POST',
    headers: adminAuth,
    body: { email: staffEmail, name: 'Demo Staff', password: 'DemoStaff99' },
  });
  if (staff.status === 201) ok(`Secondary admin ${staffEmail}`);
  else fail('add admin', staff.text);

  const staffLogin = await req(API, '/api/admin/login', {
    method: 'POST',
    body: { email: staffEmail, password: 'DemoStaff99' },
  });
  if (staffLogin.status === 200) ok('Secondary admin can sign in');
  else fail('staff login', staffLogin.text);

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  const form = new FormData();
  form.append('photo', new Blob([png], { type: 'image/png' }), 'demo.png');
  const up = await req(API, '/api/admin/uploads', { method: 'POST', headers: adminAuth, formData: form });
  if (up.status === 201 && up.json?.url?.startsWith('/uploads/menu/')) {
    ok(`Photo upload ${up.json.url}`);
    const viaApi = await fetch(`${API}${up.json.url}`);
    const viaWeb = await fetch(`${WEB}${up.json.url}`);
    if (viaApi.status === 200) ok('Photo served by API');
    else fail('API photo serve', viaApi.status);
    if (viaWeb.status === 200) ok('Photo served via Next /uploads proxy');
    else fail('Next /uploads proxy (restart Next)', viaWeb.status);

    const cats = await req(API, '/api/admin/categories', { headers: adminAuth });
    const catId = cats.json?.categories?.[0]?.id;
    const created = await req(API, '/api/admin/items', {
      method: 'POST',
      headers: adminAuth,
      body: {
        name: `Demo Photo Item ${Date.now()}`,
        category_id: catId,
        price_minor: 39900,
        description: 'Presentation photo item',
        image_url: up.json.url,
      },
    });
    if (created.status === 201 && created.json?.item?.image_url === up.json.url) {
      ok(`Item with uploaded photo id=${created.json.item.id}`);
    } else fail('create item with photo', created.text);
  } else fail('photo upload', up.text);
}

// --- Isolation ---
{
  const other = await loginCustomer(API, `0301${String(Date.now()).slice(-7)}`);
  if (orders.delivery) {
    const stolen = await req(API, `/api/orders/${orders.delivery.id}`, { cookie: other.cookie });
    if (stolen.status === 404) ok('Order isolation (404 for other customer)');
    else fail('order isolation', stolen.text);
  }
}

console.log('');
if (failed) {
  console.error(`${failed} PRESENTATION CHECK(S) FAILED`);
  process.exit(1);
}
console.log('ALL PRESENTATION CHECKS PASSED — safe for demo');
