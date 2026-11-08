#!/usr/bin/env node
/**
 * Starts an isolated API for browser tests: fresh local D1 (backend/.wrangler/e2e),
 * migrations + seed applied, mock WhatsApp + mock POS, on port 8788.
 */
import { execFileSync, spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'backend');
const persist = '.wrangler/e2e';
const wrangler = (args, opts = {}) =>
  execFileSync(process.execPath, ['scripts/wrangler.mjs', ...args], { cwd: backend, stdio: 'inherit', ...opts });

rmSync(path.join(backend, persist), { recursive: true, force: true });
wrangler(['d1', 'migrations', 'apply', 'ozzy-bites', '--local', '--persist-to', persist]);
wrangler(['d1', 'execute', 'ozzy-bites', '--local', '--persist-to', persist, '--file', 'seed/seed.sql'], {
  stdio: ['inherit', 'ignore', 'inherit'],
});

const origin = process.env.E2E_FRONTEND_ORIGIN ?? 'http://localhost:3100';
const child = spawn(
  process.execPath,
  [
    'scripts/wrangler.mjs', 'dev', '--port', '8788', '--persist-to', persist,
    '--var', `FRONTEND_ORIGIN:${origin}`,
    '--var', 'POS_ENABLED:true',
    '--var', 'POS_MODE:mock',
    '--var', 'WHATSAPP_PROVIDER:mock',
  ],
  { cwd: backend, stdio: 'inherit' },
);
const stop = () => child.kill('SIGTERM');
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.on('exit', (code) => process.exit(code ?? 0));
