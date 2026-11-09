#!/usr/bin/env node
/**
 * Mock POS CLI — push/update/sync catalog to Ozzy, reset state, run a smoke test.
 *
 * Usage:
 *   node mock-pos/cli.mjs catalog
 *   node mock-pos/cli.mjs update [--scenario price|disable|enable|add|remove|rename|modifier|default]
 *   node mock-pos/cli.mjs sync
 *   node mock-pos/cli.mjs reset
 *   node mock-pos/cli.mjs test
 *   node mock-pos/cli.mjs status
 */
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import {
  ensureState,
  loadCatalog,
  saveCatalog,
  resetCatalogFromSeed,
  applyCatalogUpdate,
  bumpMockVersion,
  catalogStats,
  pushCatalog,
  envConfig,
  printBanner,
  STATE_DIR,
  ORDERS_LOG,
  MOCK_POS_ROOT,
} from './lib.mjs';

function loadDotEnv() {
  // Soft-load backend/.dev.vars and mock-pos/.env without overriding existing env.
  const candidates = [join(MOCK_POS_ROOT, '..', '.dev.vars'), join(MOCK_POS_ROOT, '.env')];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const t = line.trim();
      if (!t || t.startsWith('#')) continue;
      const eq = t.indexOf('=');
      if (eq < 0) continue;
      const key = t.slice(0, eq).trim();
      let val = t.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = val;
    }
  }
}

loadDotEnv();

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        args[key] = next;
        i++;
      } else {
        args[key] = true;
      }
    } else {
      args._.push(a);
    }
  }
  return args;
}

async function cmdCatalog() {
  ensureState();
  let catalog = loadCatalog();
  catalog = bumpMockVersion(catalog);
  saveCatalog(catalog);
  const stats = catalogStats(catalog);
  const cfg = envConfig();

  printBanner();
  console.log(`Catalog version: ${catalog._mock_version}`);
  console.log(`Products: ${stats.products}`);
  console.log(`Categories: ${stats.categories}`);
  console.log(`Checksum: ${stats.checksum}`);
  console.log('');
  console.log('Sending catalog to:');
  console.log(`${cfg.apiUrl}/api/admin/menu/import`);
  console.log('');

  const result = await pushCatalog(catalog, cfg);
  console.log(`Response: ${result.status} ${result.ok ? 'OK' : 'FAILED'}`);
  console.log(typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2));
  console.log('');
  if (result.ok) {
    console.log('Catalog successfully synchronized.');
    process.exit(0);
  }
  console.error('Catalog sync failed.');
  process.exit(1);
}

async function cmdUpdate() {
  const args = parseArgs(process.argv.slice(3));
  const scenario = args.scenario || 'default';
  ensureState();
  let catalog = loadCatalog();
  catalog = applyCatalogUpdate(catalog, scenario);
  saveCatalog(catalog);
  const stats = catalogStats(catalog);
  const cfg = envConfig();

  printBanner(`Update scenario: ${scenario}`);
  console.log(`Catalog version: ${catalog._mock_version}`);
  console.log(`Products: ${stats.products}`);
  console.log(`Categories: ${stats.categories}`);
  console.log(`Checksum: ${stats.checksum}`);
  console.log('');
  console.log('Sending updated catalog to:');
  console.log(`${cfg.apiUrl}/api/admin/menu/import`);
  console.log('');

  const result = await pushCatalog(catalog, cfg);
  console.log(`Response: ${result.status} ${result.ok ? 'OK' : 'FAILED'}`);
  console.log(typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2));
  console.log('');
  if (result.ok) {
    console.log('Updated catalog successfully synchronized.');
    process.exit(0);
  }
  console.error('Catalog update failed.');
  process.exit(1);
}

async function cmdSync() {
  // Full reconciliation: reload working catalog and push entire snapshot (same contract as push).
  printBanner('Full catalog reconciliation (sync)');
  await cmdCatalog();
}

function cmdReset() {
  resetCatalogFromSeed();
  for (const f of ['orders.jsonl', 'received-event-ids.json', 'seq.json']) {
    const p = join(STATE_DIR, f);
    if (existsSync(p)) rmSync(p);
  }
  ensureState();
  printBanner('State reset from seed/menu.json');
  const stats = catalogStats(loadCatalog());
  console.log(`Products: ${stats.products}`);
  console.log(`Categories: ${stats.categories}`);
}

function cmdStatus() {
  ensureState();
  const catalog = loadCatalog();
  const stats = catalogStats(catalog);
  const cfg = envConfig();
  printBanner('Status');
  console.log(`API URL: ${cfg.apiUrl}`);
  console.log(`Listen port (orders server): ${cfg.listenPort}`);
  console.log(`MOCK_POS_MODE: ${cfg.mode}`);
  console.log(`Catalog version: ${catalog._mock_version ?? '(unset)'}`);
  console.log(`Products: ${stats.products}`);
  console.log(`Categories: ${stats.categories}`);
  console.log(`Checksum: ${stats.checksum}`);
  console.log(`Orders log: ${existsSync(ORDERS_LOG) ? ORDERS_LOG : '(empty)'}`);
  if (existsSync(ORDERS_LOG)) {
    const lines = readFileSync(ORDERS_LOG, 'utf8').trim().split('\n').filter(Boolean);
    console.log(`Orders received: ${lines.length}`);
  }
}

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  if (raw.length) {
    return raw.map((c) => c.split(';')[0]).join('; ');
  }
  const single = res.headers.get('set-cookie');
  if (!single) return '';
  return single.split(',').map((p) => p.trim().split(';')[0]).filter((p) => p.includes('=')).join('; ');
}

async function cmdTest() {
  const cfg = envConfig();
  printBanner('Smoke test (catalog → menu → auth → order)');
  console.log(`API: ${cfg.apiUrl}`);
  console.log('');

  // 1. Push catalog
  let catalog = loadCatalog();
  catalog = bumpMockVersion(catalog);
  saveCatalog(catalog);
  const push = await pushCatalog(catalog, cfg);
  console.log(`STEP 1 catalog push: ${push.status} ${push.ok ? 'OK' : 'FAIL'}`);
  if (!push.ok) {
    console.error(push.body);
    process.exit(1);
  }

  // 2. Public menu
  const menuRes = await fetch(`${cfg.apiUrl}/api/menu`);
  const menu = await menuRes.json();
  const flatItems = menu.categories?.flatMap((c) => c.items || []) ?? [];
  console.log(`STEP 2 /api/menu: ${menuRes.status} (items=${flatItems.length})`);
  if (!menuRes.ok) process.exit(1);

  // 3. Auth with DEV_FIXED_OTP / mock WhatsApp (session cookie)
  const phone = `0333${String(1000000 + (Date.now() % 8999999))}`;
  const otpReq = await fetch(`${cfg.apiUrl}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ phone_number: phone }),
  });
  const otpBody = await otpReq.json().catch(() => ({}));
  const otp = process.env.DEV_FIXED_OTP || otpBody.dev_otp;
  if (!otp) {
    console.error('STEP 3 FAIL: no DEV_FIXED_OTP / dev_otp. Set DEV_FIXED_OTP in .dev.vars');
    process.exit(1);
  }
  const verify = await fetch(`${cfg.apiUrl}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
    body: JSON.stringify({ phone_number: phone, otp }),
  });
  const verifyBody = await verify.json().catch(() => ({}));
  const cookie = cookieFrom(verify);
  console.log(`STEP 3 auth: ${verify.status} ${cookie ? 'OK' : 'FAIL'}`);
  if (!verify.ok || !cookie) {
    console.error(verifyBody);
    process.exit(1);
  }

  await fetch(`${cfg.apiUrl}/api/customer/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookie,
    },
    body: JSON.stringify({ name: 'Mock POS Tester' }),
  });

  // 4. Place order (idempotent) — prefer items with no required options
  const pick =
    flatItems.find((i) => i.available !== false && !(i.options || []).some((o) => o.required)) ||
    flatItems.find((i) => i.available !== false) ||
    { id: 101 };
  const orderItems = [{ menu_item_id: pick.id, quantity: 1, selected_options: [] }];
  const requiredChoice = (pick.options || []).find((o) => o.required)?.choices?.[0];
  if (requiredChoice?.id) orderItems[0].selected_options = [requiredChoice.id];
  const idem = `mock-pos-test-${Date.now()}`;
  const orderRes = await fetch(`${cfg.apiUrl}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookie,
      'Idempotency-Key': idem,
    },
    body: JSON.stringify({
      items: orderItems,
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
    }),
  });
  const orderBody = await orderRes.json().catch(() => ({}));
  console.log(`STEP 4 create order: ${orderRes.status}`);
  console.log(JSON.stringify(orderBody, null, 2));

  // 5. Idempotent replay
  const replay = await fetch(`${cfg.apiUrl}/api/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'http://localhost:3000',
      Cookie: cookie,
      'Idempotency-Key': idem,
    },
    body: JSON.stringify({
      items: orderItems,
      fulfillment_type: 'dine_in',
      payment_method: 'cash',
    }),
  });
  const replayBody = await replay.json().catch(() => ({}));
  const sameId = orderBody.order?.id && orderBody.order?.id === replayBody.order?.id;
  console.log(`STEP 5 idempotent replay: ${replay.status} same_order=${sameId}`);

  console.log('');
  if (orderRes.ok && sameId) {
    console.log('Smoke test passed.');
    console.log('Note: POS webhook delivery requires mock-pos:orders running + POS_MODE=webhook.');
    process.exit(0);
  }
  console.error('Smoke test failed.');
  process.exit(1);
}

function usage() {
  console.log(`Usage: node mock-pos/cli.mjs <command>

Commands:
  catalog              Push current mock catalog to Ozzy admin import
  update [--scenario]  Mutate catalog then push (price|disable|enable|add|remove|rename|modifier|default)
  sync                 Full catalog reconciliation push
  reset                Reset catalog state from seed/menu.json
  status               Show mock POS local status
  test                 End-to-end smoke: catalog → menu → auth → order → idempotency
  help                 Show this help

Env:
  MOCK_POS_API_URL     Ozzy API base (default http://127.0.0.1:8787)
  ADMIN_IMPORT_TOKEN   Bearer for /api/admin/menu/import
  MOCK_POS_MODE        Order server failure mode (see README)
  MOCK_POS_PORT        Order server port (default 8790)
`);
}

const cmd = process.argv[2] || 'help';
try {
  if (cmd === 'catalog') await cmdCatalog();
  else if (cmd === 'update') await cmdUpdate();
  else if (cmd === 'sync') await cmdSync();
  else if (cmd === 'reset') cmdReset();
  else if (cmd === 'status') cmdStatus();
  else if (cmd === 'test') await cmdTest();
  else usage();
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}
