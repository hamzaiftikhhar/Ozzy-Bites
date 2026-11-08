import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { Client } from './helpers';

const addr = (over: Record<string, unknown> = {}) => ({
  label: 'Home',
  address_line_1: 'House 12, Street 4',
  area: 'Grand City',
  city: 'Kot Radha Kishan',
  ...over,
});

describe('customer profile', () => {
  it('requires authentication', async () => {
    expect((await new Client().json('GET', '/api/customer/profile')).status).toBe(401);
  });

  it('retrieves and updates the profile; phone comes from the verified session', async () => {
    const c = new Client();
    await c.login('03001234567');
    const p = await c.json('GET', '/api/customer/profile');
    expect(p.status).toBe(200);
    expect(p.data.customer).toMatchObject({ phone_number: '+923001234567', name: null, phone_verified: true });

    const u = await c.json('PUT', '/api/customer/profile', { name: '  Ali Khan ', email: 'Ali@Example.com', phone_number: '+920000000000' });
    expect(u.status).toBe(200);
    expect(u.data.customer).toMatchObject({ name: 'Ali Khan', email: 'ali@example.com', phone_number: '+923001234567' });
  });

  it('validates profile input', async () => {
    const c = new Client();
    await c.login();
    expect((await c.json('PUT', '/api/customer/profile', { email: 'not-an-email' })).status).toBe(422);
    expect((await c.json('PUT', '/api/customer/profile', {})).status).toBe(422);
  });
});

describe('addresses', () => {
  it('creates, lists, updates and deletes addresses', async () => {
    const c = new Client();
    await c.login();
    const created = await c.json('POST', '/api/customer/addresses', addr());
    expect(created.status).toBe(201);
    expect(created.data.address.is_default).toBe(true); // first address becomes default
    const id = created.data.address.id;

    const list = await c.json('GET', '/api/customer/addresses');
    expect(list.data.addresses).toHaveLength(1);

    const upd = await c.json('PUT', `/api/customer/addresses/${id}`, addr({ address_line_1: 'House 99, Street 1', delivery_instructions: 'Ring twice' }));
    expect(upd.status).toBe(200);
    expect(upd.data.address).toMatchObject({ address_line_1: 'House 99, Street 1', delivery_instructions: 'Ring twice', is_default: true });

    expect((await c.json('DELETE', `/api/customer/addresses/${id}`)).status).toBe(200);
    expect((await c.json('GET', '/api/customer/addresses')).data.addresses).toHaveLength(0);
  });

  it('keeps exactly one default address', async () => {
    const c = new Client();
    await c.login();
    const a = (await c.json('POST', '/api/customer/addresses', addr())).data.address;
    const b = (await c.json('POST', '/api/customer/addresses', addr({ label: 'Work', is_default: true }))).data.address;
    let list = (await c.json('GET', '/api/customer/addresses')).data.addresses;
    expect(list.filter((x: any) => x.is_default).map((x: any) => x.id)).toEqual([b.id]);

    await c.json('PUT', `/api/customer/addresses/${a.id}`, addr({ is_default: true }));
    list = (await c.json('GET', '/api/customer/addresses')).data.addresses;
    expect(list.filter((x: any) => x.is_default).map((x: any) => x.id)).toEqual([a.id]);

    // Deleting the default promotes another.
    await c.json('DELETE', `/api/customer/addresses/${a.id}`);
    list = (await c.json('GET', '/api/customer/addresses')).data.addresses;
    expect(list).toHaveLength(1);
    expect(list[0].is_default).toBe(true);
  });

  it('validates address input', async () => {
    const c = new Client();
    await c.login();
    expect((await c.json('POST', '/api/customer/addresses', addr({ address_line_1: 'x' }))).status).toBe(422);
    expect((await c.json('POST', '/api/customer/addresses', addr({ phone_number: 'abc' }))).status).toBe(422);
  });

  it('one customer cannot read or modify another customer’s addresses or account', async () => {
    const alice = new Client();
    await alice.login('03001111111');
    const aliceAddr = (await alice.json('POST', '/api/customer/addresses', addr())).data.address;

    const bob = new Client();
    const bobCustomer = await bob.login('03002222222');
    expect((await bob.json('GET', '/api/customer/addresses')).data.addresses).toHaveLength(0);
    expect((await bob.json('PUT', `/api/customer/addresses/${aliceAddr.id}`, addr({ address_line_1: 'Hacked street 1' }))).status).toBe(404);
    expect((await bob.json('DELETE', `/api/customer/addresses/${aliceAddr.id}`)).status).toBe(404);
    // A customer_id in the body is ignored — identity comes from the session.
    const p = await bob.json('PUT', '/api/customer/profile', { name: 'Bob', customer_id: 'someone-else' });
    expect(p.data.customer.id).toBe(bobCustomer.id);

    const still = await alice.json('GET', '/api/customer/addresses');
    expect(still.data.addresses[0].address_line_1).toBe('House 12, Street 4');
  });

  it('account deletion anonymises the customer and ends the session', async () => {
    const c = new Client();
    await c.login();
    await c.json('POST', '/api/customer/addresses', addr());
    expect((await c.json('DELETE', '/api/customer/account')).status).toBe(200);
    expect((await c.json('GET', '/api/auth/me')).status).toBe(401);
    // The same phone can register again as a brand-new customer (after the resend cooldown).
    await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    const again = new Client();
    const r = await again.json('POST', '/api/auth/otp/request', { phone_number: '03001234567' });
    const v = await again.json('POST', '/api/auth/otp/verify', { phone_number: '03001234567', otp: r.data.dev_otp });
    expect(v.data.is_new_customer).toBe(true);
    expect((await again.json('GET', '/api/customer/addresses')).data.addresses).toHaveLength(0);
  });
});
