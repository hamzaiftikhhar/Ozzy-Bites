import { cors } from 'hono/cors';
import type { MiddlewareHandler } from 'hono';
import type { AppBindings } from '../types';

/** Exact-origin allowlist with credentials. Unknown origins get no CORS headers at all. */
export const corsMiddleware: MiddlewareHandler<AppBindings> = (c, next) =>
  cors({
    origin: (origin) => (c.var.config.allowedOrigins.includes(origin) ? origin : null),
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Idempotency-Key'],
    exposeHeaders: ['Retry-After'],
    maxAge: 600,
  })(c, next);
