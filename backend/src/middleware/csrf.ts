import type { MiddlewareHandler } from 'hono';
import { AppError } from '../utils/errors';
import type { AppBindings } from '../types';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated routes (layered on SameSite=Lax cookies):
 *  1. State-changing requests must carry an Origin header from the exact allowlist.
 *  2. Bodies must be application/json, which forces a CORS preflight cross-origin.
 * Webhook and admin routes are excluded: they never use cookies and authenticate by
 * signature / bearer token instead.
 */
export const csrfMiddleware: MiddlewareHandler<AppBindings> = async (c, next) => {
  if (SAFE.has(c.req.method)) return next();
  const path = c.req.path;
  if (path.startsWith('/api/webhooks/') || path.startsWith('/api/admin/')) return next();

  const origin = c.req.header('Origin');
  if (!origin || !c.var.config.allowedOrigins.includes(origin)) {
    throw new AppError(403, 'origin_not_allowed', 'Request origin is not allowed.');
  }
  const length = c.req.header('Content-Length');
  const hasBody = c.req.method !== 'DELETE' || (length !== undefined && length !== '0');
  if (hasBody) {
    const type = (c.req.header('Content-Type') ?? '').toLowerCase();
    if (!type.startsWith('application/json')) {
      throw new AppError(415, 'unsupported_media_type', 'Content-Type must be application/json.');
    }
  }
  return next();
};
