import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { loadConfig } from './config';
import type { Env, PosQueueMessage } from './env';
import { corsMiddleware } from './middleware/cors';
import { csrfMiddleware } from './middleware/csrf';
import { bodyLimit } from './middleware/body-limit';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { customerRoutes } from './routes/customer';
import { menuRoutes } from './routes/menu';
import { orderRoutes } from './routes/orders';
import { webhookRoutes } from './routes/webhooks';
import { cleanupExpiredRecords, handlePosDeadLetter, handlePosQueue, recoverPendingOutbox } from './services/pos-service';
import { AppError } from './utils/errors';
import { logError } from './utils/log';
import type { AppBindings } from './types';

export const app = new Hono<AppBindings>();

app.use('*', async (c, next) => {
  const started = Date.now();
  c.set('config', loadConfig(c.env));
  c.set('requestId', crypto.randomUUID());
  await next();
  // API latency / status, no PII (path params like order ids are not logged).
  const route = c.req.routePath || 'unmatched';
  console.log(
    JSON.stringify({ metric: 'http.request', method: c.req.method, route, status: c.res.status, ms: Date.now() - started }),
  );
});
app.use('*', secureHeaders({ crossOriginResourcePolicy: 'cross-origin' }));
app.use('/api/*', corsMiddleware);
const defaultLimit = bodyLimit(32 * 1024);
app.use('/api/*', (c, next) =>
  // Admin menu import has its own 1 MB limit (routes/admin.ts).
  c.req.path.startsWith('/api/admin/') ? next() : defaultLimit(c, next),
);
app.use('/api/*', csrfMiddleware);

app.get('/api/health', (c) => {
  const cfg = c.var.config;
  const ok = cfg.errors.general.length === 0 && cfg.errors.auth.length === 0;
  c.header('Cache-Control', 'no-store');
  return c.json({ ok, env: cfg.appEnv }, ok ? 200 : 503);
});

app.route('/api/auth', authRoutes);
app.route('/api/customer', customerRoutes);
app.route('/api/menu', menuRoutes);
app.route('/api/orders', orderRoutes);
app.route('/api/webhooks', webhookRoutes);
app.route('/api/admin', adminRoutes);

app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Not found.' } }, 404));

app.onError((err, c) => {
  if (err instanceof AppError) {
    if (err.headers) for (const [k, v] of Object.entries(err.headers)) c.header(k, v);
    return c.json({ error: { code: err.code, message: err.message, details: err.details } }, err.status);
  }
  // Unknown errors: log server-side, return a generic message (no stack / SQL text).
  logError('unhandled', err, { route: c.req.routePath, request_id: c.var.requestId });
  return c.json({ error: { code: 'internal_error', message: 'Something went wrong. Please try again.' } }, 500);
});

export default {
  fetch: app.fetch,

  async queue(batch: MessageBatch<PosQueueMessage>, env: Env, _ctx?: ExecutionContext) {
    if (batch.queue.endsWith('-dlq')) return handlePosDeadLetter(batch, env);
    return handlePosQueue(batch, env);
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(
      (async () => {
        try {
          await recoverPendingOutbox(env);
        } catch (err) {
          logError('cron.recovery_failed', err);
        }
        try {
          await cleanupExpiredRecords(env.DB);
        } catch (err) {
          logError('cron.cleanup_failed', err);
        }
      })(),
    );
  },
} satisfies ExportedHandler<Env, PosQueueMessage>;
