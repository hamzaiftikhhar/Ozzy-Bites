#!/usr/bin/env node
/**
 * Starts the simple Express + SQLite API for Playwright (port 8788).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, copyFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiDir = path.join(root, 'ec2', 'api');
const dataDir = path.join(root, 'ec2', 'data', 'e2e');
const menuSrc = path.join(root, 'ec2', 'seed', 'menu.json');
const menuDst = path.join(apiDir, 'menu.json');

mkdirSync(dataDir, { recursive: true });
rmSync(path.join(dataDir, 'ozzy.sqlite'), { force: true });
rmSync(path.join(dataDir, 'ozzy.sqlite-wal'), { force: true });
rmSync(path.join(dataDir, 'ozzy.sqlite-shm'), { force: true });
if (existsSync(menuSrc)) copyFileSync(menuSrc, menuDst);

const origin = process.env.E2E_FRONTEND_ORIGIN ?? 'http://localhost:3100';
const child = spawn(
  process.execPath,
  ['--experimental-sqlite', path.join(apiDir, 'server.mjs')],
  {
    cwd: apiDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: '8788',
      DATA_DIR: dataDir,
      MENU_PATH: menuDst,
      DEV_FIXED_OTP: '123456',
      FRONTEND_ORIGIN: origin,
      NODE_OPTIONS: '--experimental-sqlite',
    },
  },
);

const stop = () => child.kill('SIGTERM');
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
child.on('exit', (code) => process.exit(code ?? 0));
