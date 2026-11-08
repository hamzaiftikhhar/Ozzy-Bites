#!/usr/bin/env node
/**
 * Static pre-deploy check of wrangler.jsonc "env.production". It cannot see secret
 * VALUES (those live in Cloudflare); it lists which secrets must exist and verifies
 * the non-secret vars. At runtime the Worker re-checks everything and fails closed
 * (GET /api/admin/config-check shows the live result).
 *   npm run check:prod-config
 */
import { readFileSync } from 'node:fs';

const raw = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
// Strip // comments (none of our string values contain "//" except URLs, which we protect).
const json = raw.replace(/("(?:[^"\\]|\\.)*")|\/\/[^\n]*/g, (m, str) => str ?? '');
const cfg = JSON.parse(json.replace(/,(\s*[}\]])/g, '$1'));
const prod = cfg.env?.production ?? {};
const vars = prod.vars ?? {};
const problems = [];

if (vars.APP_ENV !== 'production') problems.push('APP_ENV must be "production"');
const origins = String(vars.FRONTEND_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (!origins.length) problems.push('FRONTEND_ORIGIN is empty (set your exact https origin(s))');
if (origins.some((o) => !o.startsWith('https://'))) problems.push('FRONTEND_ORIGIN must use https://');
if (vars.WHATSAPP_PROVIDER !== 'meta') problems.push('WHATSAPP_PROVIDER must be "meta" in production');
if (!vars.WHATSAPP_OTP_TEMPLATE_NAME) problems.push('WHATSAPP_OTP_TEMPLATE_NAME is empty');
if (vars.POS_ENABLED === 'true') {
  if (vars.POS_MODE !== 'webhook') problems.push('POS_MODE must be "webhook" when POS_ENABLED=true');
  if (!String(vars.POS_WEBHOOK_URL ?? '').startsWith('https://')) problems.push('POS_WEBHOOK_URL must be an https URL');
}
const db = (prod.d1_databases ?? [])[0];
if (!db || /^0{8}-/.test(db.database_id)) problems.push('env.production d1_databases[0].database_id is still the placeholder');

const secrets = ['AUTH_SECRET', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN', 'ADMIN_IMPORT_TOKEN'];
const optional = ['WHATSAPP_VERIFY_TOKEN', 'WHATSAPP_APP_SECRET', ...(vars.POS_ENABLED === 'true' ? ['POS_WEBHOOK_SECRET'] : [])];

console.log('Required secrets (wrangler secret put <NAME> --env production):');
for (const s of secrets) console.log(`  - ${s}`);
console.log('Optional / feature secrets:');
for (const s of optional) console.log(`  - ${s}`);
if (problems.length) {
  console.error('\nProduction configuration problems:');
  for (const p of problems) console.error(`  ✗ ${p}`);
  process.exit(1);
}
console.log('\n✓ wrangler.jsonc production vars look complete.');
