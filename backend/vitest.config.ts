import { readFileSync } from 'node:fs';
import path from 'node:path';
import { defineWorkersConfig, readD1Migrations } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig(async () => {
  const migrations = await readD1Migrations(path.join(__dirname, 'migrations'));
  // Seed statements generated from the existing frontend menu (scripts/build-seed.mjs).
  const seed = readFileSync(path.join(__dirname, 'seed', 'seed.sql'), 'utf8')
    .split(/;\n(?=INSERT|$)/)
    .map((s) => s.replace(/^--.*$/gm, '').trim())
    .filter(Boolean);

  return {
    test: {
      setupFiles: ['./tests/setup.ts'],
      testTimeout: 30_000,
      poolOptions: {
        workers: {
          singleWorker: true,
          isolatedStorage: true,
          main: './src/index.ts',
          wrangler: { configPath: './wrangler.jsonc' },
          miniflare: {
            bindings: {
              APP_ENV: 'test',
              FRONTEND_ORIGIN: 'http://localhost:3000',
              AUTH_SECRET: 'test-auth-secret-0123456789abcdefghijklmnop',
              WHATSAPP_PROVIDER: 'mock',
              DEV_FIXED_OTP: '',
              POS_ENABLED: 'false',
              POS_MODE: 'mock',
              ADMIN_IMPORT_TOKEN: 'test-admin-token-0123456789abcdefghijklmnop',
              TEST_MIGRATIONS: migrations,
              TEST_SEED: seed,
            },
          },
        },
      },
    },
  };
});
