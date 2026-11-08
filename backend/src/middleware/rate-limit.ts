import type { Context } from 'hono';
import { rateLimitRepo } from '../database/repositories/auth';
import { hmacSha256Hex, sha256Hex } from '../utils/crypto';
import { tooManyRequests } from '../utils/errors';
import { metric } from '../utils/log';
import type { AppBindings } from '../types';

export function clientIp(c: Context<AppBindings>): string {
  return c.req.header('CF-Connecting-IP') ?? c.req.header('X-Real-IP') ?? 'unknown';
}

/** Hash identifiers so raw IPs / phone numbers are never stored in rate_limits. */
export async function hashIdentifier(c: Context<AppBindings>, value: string): Promise<string> {
  const secret = c.var.config.authSecret;
  const h = secret ? await hmacSha256Hex(secret, `rl:${value}`) : await sha256Hex(`rl:${value}`);
  return h.slice(0, 32);
}

/**
 * Fixed-window limiter backed by D1 (no Redis/KV/Durable Objects needed at this scale).
 * Throws 429 when `limit` hits are exceeded within `windowSeconds`.
 */
export async function enforceRateLimit(
  c: Context<AppBindings>,
  bucket: string,
  identifier: string,
  limit: number,
  windowSeconds: number,
): Promise<void> {
  const windowMs = windowSeconds * 1000;
  const nowMs = Date.now();
  const windowStart = Math.floor(nowMs / windowMs) * windowMs;
  const key = `${bucket}:${await hashIdentifier(c, identifier)}:${windowStart}`;
  const count = await rateLimitRepo.hit(c.env.DB, key, windowStart + windowMs);
  if (count > limit) {
    metric('rate_limit.blocked', { bucket });
    throw tooManyRequests('Too many requests. Please wait and try again.', (windowStart + windowMs - nowMs) / 1000);
  }
}
