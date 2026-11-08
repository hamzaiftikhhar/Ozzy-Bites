import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { adminCall, Client, idemKey, makeEnv, optionId, type FakeQueue } from './helpers';

async function customer(phone = '03001234567', e = makeEnv()) {
  const c = new Client(e);
  await c.login(phone);
  await c.json('PUT', '/api/customer/profile', { name: 'Test Customer' });
  const address = (
    await c.json('POST', '/api/customer/addresses', {
      address_line_1: 'House 12, Street 4',
      area: 'Grand City',
      city: 'Kot Radha Kishan',
    })
  ).data.address;
  return { c, addressId: address.id as string };
}

const order = (c: Client, body: unknown, key = idemKey()) =>
  c.json('POST', '/api/orders', body, { 'Idempotency-Key': key });

describe('checkout — happy paths', () => {
  it('places a valid delivery order with server-side pricing and snapshots', async () => {
    const { c, addressId } = await customer();
    const half = await optionId(110, 'Half');
    const r = await order(c, {
      items: [
        { menu_item_id: 101, quantity: 1, selected_options: [] },
        { menu_item_id: 110, quantity: 2, selected_options: [half], expected_unit_price_minor: 145000 },
      ],
      fulfillment_type: 'delivery',
      address_id: addressId,
      payment_method: 'cash',
      notes: 'Extra sauce',
      allergy_notes: 'Peanuts',
    });
    expect(r.status).toBe(201);
    const o = r.data.order;
    expect(o.order_number).toMatch(/^OZ-[A-Z0-9]{6}$/);
    expect(o).toMatchObject({
      status: 'placed',
      payment_status: 'unpaid',
      payment_method: 'cash',
      fulfillment_type: 'delivery',
      currency: 'PKR',
      subtotal_minor: 61000 + 2 * 145000,
      delivery_fee_minor: 0, // 3510 >= free-delivery threshold 1500
      tax_minor: 0,
      total_minor: 351000,
      pos_status: 'awaiting_pos_configuration',
      notes: 'Extra sauce',
      allergy_notes: 'Peanuts',
    });
    expect(o.items[1]).toMatchObject({ name: 'Ozzy Injected Broast (Half)', unit_price_minor: 145000, quantity: 2, line_total_minor: 290000 });
    expect(o.delivery_address).toMatchObject({ address_line_1: 'House 12, Street 4', area: 'Grand City' });
    expect(o.customer).toMatchObject({ name: 'Test Customer', phone_number: '+923001234567' });

    // Snapshots survive later menu changes.
    await env.DB.prepare("UPDATE menu_items SET name = 'Renamed', price_minor = 1 WHERE id = 110").run();
    const fetched = await c.json('GET', `/api/orders/${o.order_number}`);
    expect(fetched.data.order.items[1]).toMatchObject({ name: 'Ozzy Injected Broast (Half)', unit_price_minor: 145000 });
  });

  it('charges the configured delivery fee below the free-delivery threshold', async () => {
    const { c, addressId } = await customer();
    const r = await order(c, {
      items: [{ menu_item_id: 101, quantity: 1 }],
      fulfillment_type: 'delivery',
      address_id: addressId,
      payment_method: 'jazzcash',
    });
    expect(r.status).toBe(201);
    expect(r.data.order).toMatchObject({ subtotal_minor: 61000, delivery_fee_minor: 9900, total_minor: 70900 });
  });

  it('places a valid pickup order when pickup is enabled, and dine-in orders', async () => {
    await adminCall(makeEnv(), 'PUT', '/api/admin/settings', { pickup_enabled: true });
    const { c } = await customer();
    const p = await order(c, { items: [{ menu_item_id: 111, quantity: 1 }], fulfillment_type: 'pickup', payment_method: 'cash' });
    expect(p.status).toBe(201);
    expect(p.data.order).toMatchObject({ fulfillment_type: 'pickup', delivery_fee_minor: 0, total_minor: 12000, delivery_address: null });
    const d = await order(c, { items: [{ menu_item_id: 111, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(d.status).toBe(201);
  });

  it('applies configured tax (exclusive) from settings only', async () => {
    await adminCall(makeEnv(), 'PUT', '/api/admin/settings', { tax_rate_bps: 1600, prices_include_tax: false });
    const { c } = await customer();
    const r = await order(c, { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(r.data.order).toMatchObject({ subtotal_minor: 61000, tax_minor: 9760, total_minor: 70760 });
  });

  it('ignores client-supplied totals, prices and customer ids', async () => {
    const { c, addressId } = await customer();
    const r = await order(c, {
      items: [{ menu_item_id: 101, quantity: 1, price: 1, unit_price_minor: 1 }],
      fulfillment_type: 'delivery',
      address_id: addressId,
      payment_method: 'cash',
      total_minor: 1,
      subtotal_minor: 1,
      delivery_fee_minor: 0,
      customer_id: 'someone-else',
      payment_status: 'paid',
    });
    expect(r.status).toBe(201);
    expect(r.data.order).toMatchObject({ total_minor: 70900, payment_status: 'unpaid' });
  });

  it('uses customer_name from checkout to complete the profile', async () => {
    const c = new Client();
    await c.login();
    const missing = await order(c, { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(missing.status).toBe(422);
    expect(missing.data.error.code).toBe('name_required');
    const ok = await order(c, {
      items: [{ menu_item_id: 101, quantity: 1 }],
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
      customer_name: 'Sara',
    });
    expect(ok.status).toBe(201);
    expect((await c.json('GET', '/api/customer/profile')).data.customer.name).toBe('Sara');
  });
});

describe('checkout — validation', () => {
  it('requires authentication', async () => {
    const r = await new Client().json('POST', '/api/orders', {}, { 'Idempotency-Key': idemKey() });
    expect(r.status).toBe(401);
  });

  it('requires an Idempotency-Key', async () => {
    const { c } = await customer();
    const r = await c.json('POST', '/api/orders', { items: [], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(r.status).toBe(400);
    expect(r.data.error.code).toBe('idempotency_key_required');
  });

  it('rejects an empty cart', async () => {
    const { c } = await customer();
    const r = await order(c, { items: [], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(r.status).toBe(422);
    expect(r.data.error.code).toBe('empty_cart');
  });

  it('rejects invalid quantities', async () => {
    const { c } = await customer();
    for (const quantity of [0, -1, 51]) {
      const r = await order(c, { items: [{ menu_item_id: 101, quantity }], fulfillment_type: 'dine_in', payment_method: 'cash' });
      expect(r.status).toBe(422);
      expect(r.data.error.code).toBe('invalid_cart');
      expect(r.data.error.details.issues[0].type).toBe('invalid_quantity');
    }
    const frac = await order(c, { items: [{ menu_item_id: 101, quantity: 1.5 }], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(frac.status).toBe(422);
  });

  it('rejects invalid options (foreign option, two sizes, missing required size)', async () => {
    const { c } = await customer();
    const half = await optionId(110, 'Half');
    const full = await optionId(110, 'Full');
    const iceCream = await optionId(120, '2 Scoops');
    const cases = [
      { menu_item_id: 110, quantity: 1, selected_options: [iceCream] },
      { menu_item_id: 110, quantity: 1, selected_options: [half, full] },
      { menu_item_id: 110, quantity: 1, selected_options: [] },
      { menu_item_id: 101, quantity: 1, selected_options: [half] },
    ];
    for (const line of cases) {
      const r = await order(c, { items: [line], fulfillment_type: 'dine_in', payment_method: 'cash' });
      expect(r.status).toBe(422);
      expect(r.data.error.details.issues[0].type).toBe('invalid_option');
    }
  });

  it('rejects unavailable (sold out / inactive / unknown) items with a structured cart_changed error', async () => {
    const { c } = await customer();
    await env.DB.prepare('UPDATE menu_items SET is_available = 0 WHERE id = 101').run();
    await env.DB.prepare('UPDATE menu_items SET is_active = 0 WHERE id = 102').run();
    const r = await order(c, {
      items: [
        { menu_item_id: 101, quantity: 1 },
        { menu_item_id: 102, quantity: 1 },
        { menu_item_id: 99999, quantity: 1 },
        { menu_item_id: 111, quantity: 1 },
      ],
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
    });
    expect(r.status).toBe(409);
    expect(r.data.error.code).toBe('cart_changed');
    expect(r.data.error.details.issues.map((i: any) => [i.index, i.type])).toEqual([
      [0, 'unavailable'],
      [1, 'unavailable'],
      [2, 'unavailable'],
    ]);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first('n')).toBe(0);
  });

  it('detects a changed price and reports the current price', async () => {
    const { c } = await customer();
    const r = await order(c, {
      items: [{ menu_item_id: 101, quantity: 1, expected_unit_price_minor: 50000 }],
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
    });
    expect(r.status).toBe(409);
    expect(r.data.error.details.issues[0]).toMatchObject({
      type: 'price_changed',
      expected_unit_price_minor: 50000,
      current_unit_price_minor: 61000,
    });
  });

  it('validates the delivery address (missing, foreign, unserved area)', async () => {
    const { c } = await customer('03001111111');
    const other = await customer('03002222222');
    const base = { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'delivery', payment_method: 'cash' };
    expect((await order(c, base)).data.error.code).toBe('address_required');
    const foreign = await order(c, { ...base, address_id: other.addressId });
    expect(foreign.status).toBe(422);
    expect(foreign.data.error.code).toBe('invalid_address');

    const far = (await c.json('POST', '/api/customer/addresses', { address_line_1: 'Somewhere far away', area: 'Lahore' })).data.address;
    const unserved = await order(c, { ...base, address_id: far.id });
    expect(unserved.data.error.code).toBe('invalid_address');
  });

  it('enforces the delivery minimum', async () => {
    const { c, addressId } = await customer();
    const r = await order(c, { items: [{ menu_item_id: 111, quantity: 1 }], fulfillment_type: 'delivery', address_id: addressId, payment_method: 'cash' });
    expect(r.status).toBe(422);
    expect(r.data.error).toMatchObject({ code: 'below_minimum', details: { minimum_order_minor: 40000, subtotal_minor: 12000 } });
  });

  it('rejects disabled fulfilment types and payment methods, and closed stores', async () => {
    const { c } = await customer();
    const items = [{ menu_item_id: 101, quantity: 1 }];
    expect((await order(c, { items, fulfillment_type: 'pickup', payment_method: 'cash' })).data.error.code).toBe('fulfillment_unavailable');
    expect((await order(c, { items, fulfillment_type: 'dine_in', payment_method: 'card' })).data.error.code).toBe('payment_method_unavailable');
    await adminCall(makeEnv(), 'PUT', '/api/admin/settings', { store_open: false });
    const closed = await order(c, { items, fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(closed.status).toBe(409);
    expect(closed.data.error.code).toBe('store_closed');
  });

  it('enforces opening hours in the store timezone when configured', async () => {
    // A schedule with no open ranges on any day = always closed.
    await adminCall(makeEnv(), 'PUT', '/api/admin/settings', {
      opening_hours: { sun: [], mon: [], tue: [], wed: [], thu: [], fri: [], sat: [] },
    });
    const { c } = await customer();
    const r = await order(c, { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' });
    expect(r.data.error.code).toBe('store_closed');
  });
});

describe('idempotency & concurrency', () => {
  const body = { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' };

  it('a repeated key returns the original order without creating a duplicate', async () => {
    const { c } = await customer();
    const key = idemKey();
    const a = await order(c, body, key);
    const b = await order(c, body, key);
    expect(a.status).toBe(201);
    expect(b.status).toBe(200);
    expect(b.data.replayed).toBe(true);
    expect(b.data.order.id).toBe(a.data.order.id);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first('n')).toBe(1);
  });

  it('the same key with a different body is a conflict', async () => {
    const { c } = await customer();
    const key = idemKey();
    await order(c, body, key);
    const r = await order(c, { ...body, items: [{ menu_item_id: 101, quantity: 2 }] }, key);
    expect(r.status).toBe(409);
    expect(r.data.error.code).toBe('idempotency_conflict');
  });

  it('keys are scoped per customer', async () => {
    const a = await customer('03001111111');
    const b = await customer('03002222222');
    const key = idemKey();
    const ra = await order(a.c, body, key);
    const rb = await order(b.c, body, key);
    expect(ra.status).toBe(201);
    expect(rb.status).toBe(201);
    expect(ra.data.order.id).not.toBe(rb.data.order.id);
  });

  it('handles 12 simultaneous checkouts with unique keys', async () => {
    const customers = await Promise.all(
      Array.from({ length: 12 }, (_, i) => customer(`0301${String(2000000 + i)}`)),
    );
    const results = await Promise.all(customers.map(({ c }) => order(c, body)));
    expect(results.map((r) => r.status)).toEqual(Array(12).fill(201));
    const numbers = new Set(results.map((r) => r.data.order.order_number));
    expect(numbers.size).toBe(12);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first('n')).toBe(12);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM pos_outbox').first('n')).toBe(12);
  });

  it('12 simultaneous submissions with the SAME key create exactly one order', async () => {
    const { c } = await customer();
    const key = idemKey();
    const results = await Promise.all(Array.from({ length: 12 }, () => order(c, body, key)));
    expect(results.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    expect(new Set(results.map((r) => r.data.order.id)).size).toBe(1);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first('n')).toBe(1);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM order_items').first('n')).toBe(1);
  });

  it('mixed concurrent load: 12 customers, each double-submitting', async () => {
    const customers = await Promise.all(Array.from({ length: 12 }, (_, i) => customer(`0302${String(3000000 + i)}`)));
    const jobs = customers.flatMap(({ c }) => {
      const key = idemKey();
      return [order(c, body, key), order(c, body, key)];
    });
    const results = await Promise.all(jobs);
    expect(results.every((r) => r.status === 200 || r.status === 201)).toBe(true);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first('n')).toBe(12);
  });
});

describe('order history', () => {
  const body = { items: [{ menu_item_id: 101, quantity: 1 }], fulfillment_type: 'dine_in', payment_method: 'cash' };

  it('customers see only their own orders', async () => {
    const alice = await customer('03001111111');
    const bob = await customer('03002222222');
    const a = (await order(alice.c, body)).data.order;
    await order(bob.c, body);

    const list = await alice.c.json('GET', '/api/orders');
    expect(list.data.orders).toHaveLength(1);
    expect(list.data.orders[0].id).toBe(a.id);
    expect((await bob.c.json('GET', `/api/orders/${a.id}`)).status).toBe(404);
    expect((await bob.c.json('GET', `/api/orders/${a.order_number}`)).status).toBe(404);
    expect((await alice.c.json('GET', `/api/orders/${a.order_number.toLowerCase()}`)).status).toBe(200);
  });

  it('customers cannot change order status through public APIs', async () => {
    const { c } = await customer();
    const o = (await order(c, body)).data.order;
    expect((await c.json('PUT', `/api/orders/${o.id}`, { status: 'completed' })).status).toBe(404);
    expect((await c.json('POST', `/api/orders/${o.id}/status`, { status: 'completed' })).status).toBe(404);
    expect((await c.json('GET', `/api/orders/${o.id}`)).data.order.status).toBe('placed');
  });

  it('POS disabled: order persisted, held, not enqueued and no fake external id', async () => {
    const e = makeEnv();
    const { c } = await customer('03001234567', e);
    const o = (await order(c, body)).data.order;
    expect(o.pos_status).toBe('awaiting_pos_configuration');
    expect(o).not.toHaveProperty('pos_external_id');
    const outbox = await env.DB.prepare('SELECT delivery_status FROM pos_outbox WHERE order_id = ?').bind(o.id).first<any>();
    expect(outbox.delivery_status).toBe('held');
    expect((e.POS_QUEUE as unknown as FakeQueue).sent).toHaveLength(0);
  });
});
