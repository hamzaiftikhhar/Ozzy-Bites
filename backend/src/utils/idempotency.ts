import { AppError } from './errors';
import { sha256Hex } from './crypto';

const KEY_RE = /^[A-Za-z0-9_\-:.]{8,128}$/;

export function requireIdempotencyKey(header: string | undefined | null): string {
  const key = (header ?? '').trim();
  if (!key) {
    throw new AppError(400, 'idempotency_key_required', 'An Idempotency-Key header is required.');
  }
  if (!KEY_RE.test(key)) {
    throw new AppError(400, 'invalid_idempotency_key', 'Idempotency-Key must be 8-128 URL-safe characters.');
  }
  return key;
}

/** Stable JSON (sorted keys) so the same logical request always hashes the same. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

export function requestHash(value: unknown): Promise<string> {
  return sha256Hex(canonicalJson(value));
}
