import { Hono } from 'hono';
import { clearSessionCookie, readSessionToken, requireCustomer, setSessionCookie } from '../middleware/authentication';
import { clientIp, enforceRateLimit } from '../middleware/rate-limit';
import { loginWithOtp, revokeSessionToken } from '../services/auth-service';
import { customerView } from '../services/customer-service';
import { requestOtp } from '../services/otp-service';
import { AppError } from '../utils/errors';
import { metric } from '../utils/log';
import { normalizePhone } from '../utils/phone';
import { otpRequestSchema, otpVerifySchema } from '../validation/auth';
import { parseBody } from '../validation/common';
import type { AppBindings } from '../types';
import { noStore, readJson } from './_helpers';

export const authRoutes = new Hono<AppBindings>();

function phoneOrThrow(raw: string, callingCode: string) {
  const phone = normalizePhone(raw, callingCode);
  if (!phone) {
    throw new AppError(422, 'invalid_phone', 'Enter a valid mobile number, e.g. 0300 1234567.');
  }
  return phone;
}

authRoutes.post('/otp/request', async (c) => {
  noStore(c);
  const body = parseBody(otpRequestSchema, await readJson(c));
  const phone = phoneOrThrow(body.phone_number, c.var.config.defaultCallingCode);
  await enforceRateLimit(c, 'otp_req_ip', clientIp(c), 20, 60 * 60);
  await enforceRateLimit(c, 'otp_req_phone_day', phone, 10, 24 * 60 * 60);
  const result = await requestOtp(c.env.DB, c.var.config, phone);
  // Same response whether or not the number already has an account (no enumeration).
  return c.json({ ok: true, ...result });
});

authRoutes.post('/otp/verify', async (c) => {
  noStore(c);
  const body = parseBody(otpVerifySchema, await readJson(c));
  const phone = phoneOrThrow(body.phone_number, c.var.config.defaultCallingCode);
  await enforceRateLimit(c, 'otp_verify_ip', clientIp(c), 60, 60 * 60);
  const { customer, created, session } = await loginWithOtp(
    c.env.DB,
    c.var.config,
    phone,
    body.otp,
    readSessionToken(c),
  );
  setSessionCookie(c, session.token, session.expiresAt);
  return c.json({ customer: customerView(customer), is_new_customer: created });
});

authRoutes.get('/me', requireCustomer, (c) => {
  noStore(c);
  return c.json({ customer: customerView(c.var.customer) });
});

authRoutes.post('/logout', async (c) => {
  noStore(c);
  const token = readSessionToken(c);
  if (token) await revokeSessionToken(c.env.DB, token);
  clearSessionCookie(c);
  metric('auth.logout');
  return c.json({ ok: true });
});
