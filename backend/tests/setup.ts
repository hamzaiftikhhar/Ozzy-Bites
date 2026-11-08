import { applyD1Migrations, env } from 'cloudflare:test';
import { beforeEach } from 'vitest';
import { resetMenuMemoryCache } from '../src/services/menu-service';
import { setPosAdapterOverride } from '../src/providers/pos';
import { setWhatsAppProviderOverride } from '../src/providers/whatsapp';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
const seeded = await env.DB.prepare('SELECT COUNT(*) AS n FROM store_settings').first<{ n: number }>();
if (!seeded?.n) {
  await env.DB.batch(env.TEST_SEED.map((sql) => env.DB.prepare(sql)));
}

beforeEach(() => {
  resetMenuMemoryCache();
  setPosAdapterOverride(null);
  setWhatsAppProviderOverride(null);
});
