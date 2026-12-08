#!/usr/bin/env node
/**
 * Full business-flow test: session → order → admin status → customer sees update.
 * Usage: node ec2/scripts/flow-test.mjs [apiBase]
 */
const BASE = (process.argv[2] || process.env.API_BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const WEB = (process.argv[3] || process.env.WEB_BASE_URL || 'http://127.0.0.1:3000').replace(/\/$/, '');

let failed = 0;
function ok(msg) {
  console.log('OK  ', msg);
}
function fail(msg, extra) {
  failed += 1;
  console.error('FAIL:', msg);
  if (extra) console.error('     ', typeof extra === 'string' ? extra.slice(0, 400) : extra);
}

async function req(base, path, { method = 'GET', body, headers = {}, cookie } = {}) {
  const res = await fetch(`${base}${path}`, {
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

console.log('Flow test → API', BASE, '| WEB', WEB);
console.log('');

// --- 1. Health ---
{
  const h = await req(BASE, '/api/health');
  if (h.status === 200 && h.json?.ok) ok('API health');
  else fail('API health', h.text);
}

// --- 2. Menu + cash-only ---
let pick = null;
{
  const m = await req(BASE, '/api/menu');
  const methods = m.json?.store?.payment_methods || [];
  if (!methods.includes('cash') || methods.includes('jazzcash')) {
    fail('payment methods cash-only', JSON.stringify(methods));
  } else ok(`payment methods ${JSON.stringify(methods)}`);
  const items = (m.json?.categories || []).flatMap((c) => c.items || []);
  pick = items.find((i) => i.available !== false);
  if (!pick) fail('no menu item');
  else ok(`picked item #${pick.id} ${pick.name}`);
}

// --- 3. Session: OTP login ---
const phone = `0300${String(Date.now()).slice(-7)}`;
let session = '';
{
  const otpReq = await req(BASE, '/api/auth/otp/request', { method: 'POST', body: { phone_number: phone } });
  if (otpReq.status !== 200) fail('otp request', otpReq.text);
  else ok('otp requested');

  const bad = await req(BASE, '/api/auth/otp/verify', {
    method: 'POST',
    body: { phone_number: phone, otp: '000000' },
  });
  if (bad.status === 401) ok('bad otp rejected');
  else fail('bad otp should 401', bad.text);

  const verify = await req(BASE, '/api/auth/otp/verify', {
    method: 'POST',
    body: { phone_number: phone, otp: process.env.DEV_FIXED_OTP || '123456' },
  });
  session = jarFrom(verify.setCookie, '');
  if (verify.status === 200 && session.includes('ozb_session')) ok(`session cookie set for ${phone}`);
  else fail('session cookie', verify.text);

  const me = await req(BASE, '/api/auth/me', { cookie: session });
  if (me.status === 200 && me.json?.customer?.phone_number === phone) ok('GET /api/auth/me with session');
  else fail('auth/me', me.text);

  const anon = await req(BASE, '/api/auth/me');
  if (anon.status === 401) ok('auth/me without cookie → 401');
  else fail('anon me should 401', anon.text);
}

// --- 4. Profile + address (delivery path) ---
let addressId = null;
{
  const profile = await req(BASE, '/api/customer/profile', {
    method: 'PUT',
    cookie: session,
    body: { name: 'Flow Tester' },
  });
  if (profile.status === 200 && profile.json?.customer?.name === 'Flow Tester') ok('profile updated');
  else fail('profile', profile.text);

  const addr = await req(BASE, '/api/customer/addresses', {
    method: 'POST',
    cookie: session,
    body: {
      label: 'Home',
      recipient_name: 'Flow Tester',
      phone_number: phone,
      address_line_1: 'House 12, Test Street',
      area: 'Kot Radha Kishan',
      city: 'Kot Radha Kishan',
      is_default: true,
    },
  });
  if (addr.status === 201 || addr.status === 200) {
    addressId = addr.json?.address?.id;
    ok(`address saved ${addressId}`);
  } else fail('address create', addr.text);
}

// --- 5. Reject non-cash payment ---
{
  const r = await req(BASE, '/api/orders', {
    method: 'POST',
    cookie: session,
    headers: { 'Idempotency-Key': `flow-bad-pay-${Date.now()}` },
    body: {
      items: [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }],
      fulfillment_type: 'dine_in',
      payment_method: 'jazzcash',
      customer_name: 'Flow Tester',
    },
  });
  if (r.status === 422) ok('jazzcash payment rejected');
  else fail('jazzcash should be rejected', r.text);
}

// --- 6. Place dine-in order ---
let order = null;
{
  const idem = `flow-dine-${Date.now()}`;
  const r = await req(BASE, '/api/orders', {
    method: 'POST',
    cookie: session,
    headers: { 'Idempotency-Key': idem },
    body: {
      items: [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }],
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
      customer_name: 'Flow Tester',
      notes: 'flow-test dine-in',
    },
  });
  if (r.status === 201 && r.json?.order?.id) {
    order = r.json.order;
    ok(`dine-in order ${order.order_number} status=${order.status} total=${order.total_minor}`);
  } else fail('create dine-in order', r.text);

  const replay = await req(BASE, '/api/orders', {
    method: 'POST',
    cookie: session,
    headers: { 'Idempotency-Key': idem },
    body: {
      items: [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }],
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
      customer_name: 'Flow Tester',
    },
  });
  if (replay.status === 200 && replay.json?.order?.id === order?.id) ok('idempotent replay same order');
  else fail('idempotent replay', replay.text);
}

// --- 7. Place delivery order ---
let deliveryOrder = null;
if (addressId) {
  const r = await req(BASE, '/api/orders', {
    method: 'POST',
    cookie: session,
    headers: { 'Idempotency-Key': `flow-del-${Date.now()}` },
    body: {
      items: [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }],
      fulfillment_type: 'delivery',
      payment_method: 'cash',
      address_id: addressId,
      customer_name: 'Flow Tester',
    },
  });
  if (r.status === 201 && r.json?.order?.id) {
    deliveryOrder = r.json.order;
    ok(
      `delivery order ${deliveryOrder.order_number} fee=${deliveryOrder.delivery_fee_minor} total=${deliveryOrder.total_minor}`,
    );
  } else fail('create delivery order', r.text);
}

// --- 8. Customer can fetch own order; other session cannot ---
{
  const got = await req(BASE, `/api/orders/${order.id}`, { cookie: session });
  if (got.status === 200 && got.json?.order?.status === 'placed') ok('customer fetches own order by id');
  else fail('get own order', got.text);

  const byNum = await req(BASE, `/api/orders/${order.order_number}`, { cookie: session });
  if (byNum.status === 200 && byNum.json?.order?.id === order.id) ok('customer fetches order by number');
  else fail('get by order number', byNum.text);

  // second customer
  const phone2 = `0301${String(Date.now()).slice(-7)}`;
  await req(BASE, '/api/auth/otp/request', { method: 'POST', body: { phone_number: phone2 } });
  const v2 = await req(BASE, '/api/auth/otp/verify', {
    method: 'POST',
    body: { phone_number: phone2, otp: '123456' },
  });
  const session2 = jarFrom(v2.setCookie, '');
  const stolen = await req(BASE, `/api/orders/${order.id}`, { cookie: session2 });
  if (stolen.status === 404) ok('other customer cannot read order (404)');
  else fail('order isolation', stolen.text);
}

// --- 9. Admin status lifecycle reflected to customer ---
{
  const login = await req(BASE, '/api/admin/login', {
    method: 'POST',
    body: {
      email: process.env.ADMIN_EMAIL || '1081abdullahshahbaz@gmail.com',
      password: process.env.ADMIN_PASSWORD || 'Slimshaddy@1001',
    },
  });
  if (login.status !== 200 || !login.json?.token) fail('admin login', login.text);
  else ok('admin login');
  const adminAuth = { Authorization: `Bearer ${login.json.token}` };

  const createdAdmin = await req(BASE, '/api/admin/admins', {
    method: 'POST',
    headers: adminAuth,
    body: {
      email: `staff.${Date.now()}@ozzybites.test`,
      name: 'Kitchen Staff',
      password: 'StaffPass99',
    },
  });
  if (createdAdmin.status === 201 && createdAdmin.json?.admin?.email) ok('admin can add another admin');
  else fail('add admin', createdAdmin.text);

  const path = [
    'accepted',
    'preparing',
    'ready',
    'completed',
  ];
  for (const status of path) {
    const patch = await req(BASE, `/api/admin/orders/${order.id}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: { status },
    });
    if (patch.status !== 200 || patch.json?.order?.status !== status) {
      fail(`admin set status ${status}`, patch.text);
      break;
    }
    const cust = await req(BASE, `/api/orders/${order.id}`, { cookie: session });
    if (cust.status === 200 && cust.json?.order?.status === status) {
      ok(`customer sees status=${status}`);
    } else {
      fail(`customer status after admin→${status}`, cust.text);
    }
  }

  // list history includes updated status
  const list = await req(BASE, '/api/orders', { cookie: session });
  const row = list.json?.orders?.find((o) => o.id === order.id);
  if (row?.status === 'completed') ok('order list shows completed');
  else fail('order list status', JSON.stringify(row));

  // cancel delivery order
  if (deliveryOrder) {
    const c = await req(BASE, `/api/admin/orders/${deliveryOrder.order_number}/status`, {
      method: 'PATCH',
      headers: adminAuth,
      body: { status: 'cancelled' },
    });
    const cust = await req(BASE, `/api/orders/${deliveryOrder.id}`, { cookie: session });
    if (c.status === 200 && cust.json?.order?.status === 'cancelled') ok('admin cancel by order_number reflected');
    else fail('cancel by order_number', { admin: c.text, cust: cust.text });
  }
}

// --- 10. Logout clears session ---
{
  const out = await req(BASE, '/api/auth/logout', { method: 'POST', cookie: session, body: {} });
  if (out.status === 200) ok('logout ok');
  else fail('logout', out.text);
  const me = await req(BASE, '/api/auth/me', { cookie: session });
  if (me.status === 401) ok('session invalid after logout');
  else fail('post-logout me', me.text);
}

// --- 11. Same-origin proxy (Next rewrite) ---
{
  const ph = await req(WEB, '/api/health');
  if (ph.status === 200 && ph.json?.ok) ok('Next /api proxy health');
  else fail('Next proxy health', ph.text);

  const phone3 = `0302${String(Date.now()).slice(-7)}`;
  await req(WEB, '/api/auth/otp/request', { method: 'POST', body: { phone_number: phone3 } });
  const v = await req(WEB, '/api/auth/otp/verify', {
    method: 'POST',
    body: { phone_number: phone3, otp: '123456' },
  });
  const proxySession = jarFrom(v.setCookie, '');
  if (v.status === 200 && proxySession.includes('ozb_session')) ok('session via Next proxy');
  else fail('proxy session', v.text);

  const admin = await req(WEB, '/api/admin/login', {
    method: 'POST',
    body: {
      email: '1081abdullahshahbaz@gmail.com',
      password: 'Slimshaddy@1001',
    },
  });
  if (admin.status === 200 && admin.json?.token) ok('admin login via Next proxy');
  else fail('proxy admin login', admin.text);
}

console.log('');
if (failed) {
  console.error(`${failed} FLOW CHECK(S) FAILED`);
  process.exit(1);
}
console.log('ALL FLOW CHECKS PASSED');
