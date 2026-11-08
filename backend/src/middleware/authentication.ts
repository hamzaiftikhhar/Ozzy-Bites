import type { Context, MiddlewareHandler } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { customersRepo } from '../database/repositories/customers';
import { sessionsRepo } from '../database/repositories/auth';
import { sha256Hex } from '../utils/crypto';
import { unauthorized } from '../utils/errors';
import { metric } from '../utils/log';
import type { AppBindings } from '../types';

export const SESSION_COOKIE = 'ozb_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function secureCookie(c: Context<AppBindings>): boolean {
  // Secure everywhere except plain-http local development.
  return c.var.config.appEnv !== 'development' || new URL(c.req.url).protocol === 'https:';
}

export function setSessionCookie(c: Context<AppBindings>, token: string, expiresAt: number) {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: secureCookie(c),
    sameSite: 'Lax',
    path: '/api',
    expires: new Date(expiresAt),
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(c: Context<AppBindings>) {
  deleteCookie(c, SESSION_COOKIE, { path: '/api', secure: secureCookie(c), httpOnly: true, sameSite: 'Lax' });
}

export function readSessionToken(c: Context<AppBindings>): string | null {
  const token = getCookie(c, SESSION_COOKIE);
  return token && /^[A-Za-z0-9_-]{20,100}$/.test(token) ? token : null;
}

/** Resolve the customer from the session cookie. Identity ALWAYS comes from here. */
export async function resolveSession(c: Context<AppBindings>) {
  const token = readSessionToken(c);
  if (!token) return null;
  const session = await sessionsRepo.findValidByHash(c.env.DB, await sha256Hex(token), Date.now());
  if (!session) return null;
  const customer = await customersRepo.findById(c.env.DB, session.customer_id);
  if (!customer) return null;
  return { session, customer };
}

export const requireCustomer: MiddlewareHandler<AppBindings> = async (c, next) => {
  const resolved = await resolveSession(c);
  if (!resolved) {
    if (readSessionToken(c)) {
      metric('auth.session_rejected');
      clearSessionCookie(c);
    }
    throw unauthorized();
  }
  c.set('session', resolved.session);
  c.set('customer', resolved.customer);
  await next();
};
