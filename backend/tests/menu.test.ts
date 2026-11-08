import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { getMenu, MEMORY_TTL_MS, resetMenuMemoryCache, stats } from '../src/services/menu-service';
import { adminCall, call, makeEnv } from './helpers';

const getJson = async (path: string, headers: Record<string, string> = {}) => {
  const res = await call(makeEnv(), path, { headers });
  return { status: res.status, headers: res.headers, data: (await res.json().catch(() => null)) as any };
};

describe('GET /api/menu', () => {
  it('returns categories and items in the frontend’s shape with integer prices', async () => {
    const r = await getJson('/api/menu');
    expect(r.status).toBe(200);
    expect(r.data.currency).toBe('PKR');
    expect(r.data.currency_scale).toBe(2);
    expect(r.data.categories.length).toBeGreaterThan(5);
    const broast = r.data.categories.flatMap((c: any) => c.items).find((i: any) => i.id === 110);
    expect(broast).toMatchObject({ name: 'Ozzy Injected Broast', price_minor: 84000, available: true });
    expect(broast.options[0]).toMatchObject({ group: 'Size', required: true });
    expect(broast.options[0].choices.map((c: any) => [c.name, c.price_delta_minor])).toEqual([
      ['Quarter', 0],
      ['Half', 61000],
      ['Full', 165000],
    ]);
    for (const item of r.data.categories.flatMap((c: any) => c.items)) expect(Number.isInteger(item.price_minor)).toBe(true);
    expect(r.data.store).toMatchObject({
      is_open: true,
      fulfillment: { delivery: true, dine_in: true, pickup: false },
      delivery: { fee_minor: 9900, minimum_order_minor: 40000, free_delivery_threshold_minor: 150000 },
      payment_methods: ['cash', 'jazzcash', 'easypaisa'],
    });
  });

  it('sets browser/edge cache headers and supports conditional requests', async () => {
    const r = await getJson('/api/menu');
    expect(r.headers.get('Cache-Control')).toBe('public, max-age=60, stale-while-revalidate=300');
    const etag = r.headers.get('ETag')!;
    expect(etag).toMatch(/^W\/"menu-\d+-\d+-o"$/);
    const again = await call(makeEnv(), '/api/menu', { headers: { 'If-None-Match': etag } });
    expect(again.status).toBe(304);
  });

  it('excludes inactive items, keeps sold-out items as unavailable', async () => {
    await env.DB.prepare('UPDATE menu_items SET is_active = 0 WHERE id = 101').run();
    await env.DB.prepare('UPDATE menu_items SET is_available = 0 WHERE id = 102').run();
    await env.DB.prepare('UPDATE store_settings SET menu_version = menu_version + 1').run();
    const items = (await getJson('/api/menu')).data.categories.flatMap((c: any) => c.items);
    expect(items.find((i: any) => i.id === 101)).toBeUndefined();
    expect(items.find((i: any) => i.id === 102)).toMatchObject({ available: false });
    expect((await getJson('/api/menu/101')).status).toBe(404);
    expect((await getJson('/api/menu/102')).data.item.available).toBe(false);
  });

  it('serves repeated reads from cache without rebuilding from D1', async () => {
    const t0 = Date.now();
    await getMenu(env.DB, t0);
    const builds = stats.builds;
    const reads = stats.versionReads;
    for (let i = 0; i < 20; i++) await getMenu(env.DB, t0 + i * 100); // within the memory TTL
    expect(stats.builds).toBe(builds);
    expect(stats.versionReads).toBe(reads); // zero D1 queries
    // After the TTL only the single-row version check runs; no full rebuild.
    await getMenu(env.DB, t0 + MEMORY_TTL_MS + 1);
    expect(stats.versionReads).toBe(reads + 1);
    expect(stats.builds).toBe(builds);
    // A cold isolate is served from the version-addressed Cache API entry.
    resetMenuMemoryCache();
    await getMenu(env.DB, t0 + MEMORY_TTL_MS + 2);
    expect(stats.builds).toBe(builds);
  });

  it('a menu import bumps the version and refreshes cached data', async () => {
    const before = (await getJson('/api/menu')).data;
    const menu = await import('../seed/menu.json');
    const data = JSON.parse(JSON.stringify(menu.default));
    data.items.find((i: any) => i.id === 101).price_minor = 65000;
    const res = await adminCall(makeEnv(), 'POST', '/api/admin/menu/import', data);
    expect(res.status).toBe(200);
    const after = (await getJson('/api/menu')).data; // same isolate: memory cache was reset
    expect(after.version).toBe(before.version + 1);
    expect(after.categories.flatMap((c: any) => c.items).find((i: any) => i.id === 101).price_minor).toBe(65000);
  });

  it('import deactivates items missing from the import', async () => {
    const menu = await import('../seed/menu.json');
    const data = JSON.parse(JSON.stringify(menu.default));
    data.items = data.items.filter((i: any) => i.id !== 103);
    expect((await adminCall(makeEnv(), 'POST', '/api/admin/menu/import', data)).status).toBe(200);
    const items = (await getJson('/api/menu')).data.categories.flatMap((c: any) => c.items);
    expect(items.find((i: any) => i.id === 103)).toBeUndefined();
    const row = await env.DB.prepare('SELECT is_active FROM menu_items WHERE id = 103').first<any>();
    expect(row.is_active).toBe(0); // kept for order history, hidden from menu
  });

  it('a settings change also refreshes the menu payload', async () => {
    const v1 = (await getJson('/api/menu')).data.version;
    const r = await adminCall(makeEnv(), 'PUT', '/api/admin/settings', { store_open: false });
    expect(r.status).toBe(200);
    const m = (await getJson('/api/menu')).data;
    expect(m.version).toBe(v1 + 1);
    expect(m.store.is_open).toBe(false);
  });
});

describe('admin API protection', () => {
  it('rejects missing or wrong admin tokens', async () => {
    const e = makeEnv();
    expect((await call(e, '/api/admin/settings')).status).toBe(401);
    expect((await call(e, '/api/admin/settings', { headers: { Authorization: 'Bearer wrong' } })).status).toBe(401);
  });

  it('is disabled when no admin token is configured', async () => {
    const e = makeEnv({ ADMIN_IMPORT_TOKEN: '' });
    expect((await call(e, '/api/admin/settings', { headers: { Authorization: 'Bearer ' } })).status).toBe(503);
  });

  it('validates imports (unknown category)', async () => {
    const r = await adminCall(makeEnv(), 'POST', '/api/admin/menu/import', {
      categories: [{ id: 'deals', name: 'Deals' }],
      items: [{ id: 1, category_id: 'nope', name: 'X', price_minor: 100 }],
    });
    expect(r.status).toBe(422);
  });

  it('config-check reports problems by name without exposing secrets', async () => {
    const r = await adminCall(makeEnv({ POS_ENABLED: 'true', POS_MODE: 'webhook' }), 'GET', '/api/admin/config-check');
    expect(r.status).toBe(200);
    expect(r.data.pos.ready).toBe(false);
    expect(r.data.errors.pos).toContain('POS_WEBHOOK_URL is not set');
    expect(JSON.stringify(r.data)).not.toContain('test-auth-secret');
  });
});
