#!/usr/bin/env node
/** Runs the pinned local wrangler with compatEnv() (see scripts/compat-env.mjs). */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { compatEnv } from './compat-env.mjs';

const bin = createRequire(import.meta.url).resolve('wrangler/bin/wrangler.js');
const child = spawn(process.execPath, [bin, ...process.argv.slice(2)], { stdio: 'inherit', env: compatEnv() });
child.on('exit', (code, signal) => (signal ? process.kill(process.pid, signal) : process.exit(code ?? 1)));
