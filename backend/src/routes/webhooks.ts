import { Hono } from 'hono';
import { z } from 'zod';
import { applyPosStatusEvent, verifyPosSignature } from '../services/pos-service';
import { hmacSha256Hex, timingSafeEqual } from '../utils/crypto';
import { AppError } from '../utils/errors';
import { metric } from '../utils/log';
import { parseBody } from '../validation/common';
import { orderStatusSchema } from '../validation/orders';
import type { AppBindings } from '../types';

export const webhookRoutes = new Hono<AppBindings>();

const posStatusSchema = z
  .object({
    event_id: z.string().min(8).max(128),
    status: orderStatusSchema,
    order_number: z.string().max(32).optional(),
    order_id: z.string().max(64).optional(),
    external_id: z.string().max(128).optional(),
  })
  .refine((v) => v.order_number || v.order_id || v.external_id, 'An order reference is required');

/**
 * POST /api/webhooks/pos/status
 * Header X-Pos-Signature: t={unix},v1={hex HMAC-SHA256(POS_WEBHOOK_SECRET, "{t}.{raw body}")}
 * Unsigned, badly signed or stale (>5 min) requests are rejected; event_id de-duplicates.
 */
webhookRoutes.post('/pos/status', async (c) => {
  const secret = c.var.config.pos.webhookSecret;
  if (!secret || secret.length < 16) {
    throw new AppError(503, 'pos_webhook_not_configured', 'POS webhooks are not configured.');
  }
  const raw = await c.req.text();
  if (!(await verifyPosSignature(secret, c.req.header('X-Pos-Signature'), raw))) {
    metric('pos.webhook_rejected', { reason: 'signature' });
    throw new AppError(401, 'invalid_signature', 'Invalid signature.');
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new AppError(400, 'invalid_request', 'Body must be JSON.');
  }
  const event = parseBody(posStatusSchema, json);
  const result = await applyPosStatusEvent(c.env.DB, event);
  return c.json({ ok: true, ...result });
});

/** Meta webhook verification handshake (GET) — needed when subscribing to message status updates. */
webhookRoutes.get('/whatsapp', (c) => {
  const token = c.var.config.whatsapp.verifyToken;
  const mode = c.req.query('hub.mode');
  const challenge = c.req.query('hub.challenge') ?? '';
  if (token && mode === 'subscribe' && timingSafeEqual(c.req.query('hub.verify_token') ?? '', token)) {
    return c.text(challenge);
  }
  return c.text('Forbidden', 403);
});

/** Message delivery status callbacks from Meta. Signed with the app secret. Only counted. */
webhookRoutes.post('/whatsapp', async (c) => {
  const appSecret = c.var.config.whatsapp.appSecret;
  if (!appSecret) throw new AppError(503, 'whatsapp_webhook_not_configured', 'Not configured.');
  const raw = await c.req.text();
  const sig = (c.req.header('X-Hub-Signature-256') ?? '').replace(/^sha256=/, '');
  if (!sig || !timingSafeEqual(await hmacSha256Hex(appSecret, raw), sig)) {
    throw new AppError(401, 'invalid_signature', 'Invalid signature.');
  }
  try {
    const body = JSON.parse(raw) as { entry?: { changes?: { value?: { statuses?: { status?: string }[] } }[] }[] };
    for (const e of body.entry ?? [])
      for (const ch of e.changes ?? [])
        for (const st of ch.value?.statuses ?? []) metric('whatsapp.message_status', { status: st.status ?? 'unknown' });
  } catch {
    /* ignore malformed payloads after signature check */
  }
  return c.json({ ok: true });
});
