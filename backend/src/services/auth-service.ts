import type { AppConfig } from '../config';
import type { Db } from '../database/connection';
import { customersRepo } from '../database/repositories/customers';
import { sessionsRepo } from '../database/repositories/auth';
import { SESSION_TTL_MS } from '../middleware/authentication';
import { newId, randomToken, sha256Hex } from '../utils/crypto';
import { metric } from '../utils/log';
import { verifyOtp } from './otp-service';

export async function createSession(db: Db, customerId: string, at = Date.now()) {
  const token = randomToken();
  const expiresAt = at + SESSION_TTL_MS;
  await sessionsRepo.create(db, {
    id: newId(),
    customer_id: customerId,
    token_hash: await sha256Hex(token),
    expires_at: expiresAt,
    revoked_at: null,
    created_at: at,
  });
  return { token, expiresAt };
}

export async function revokeSessionToken(db: Db, token: string, at = Date.now()) {
  await sessionsRepo.revokeByHash(db, await sha256Hex(token), at);
}

/**
 * OTP verification → find-or-create the customer → brand-new session.
 * Any previous session token presented by the browser is revoked (rotation).
 */
export async function loginWithOtp(
  db: Db,
  config: AppConfig,
  phone: string,
  code: string,
  previousToken: string | null,
  at = Date.now(),
) {
  await verifyOtp(db, config, phone, code, at);
  const { customer, created } = await customersRepo.upsertVerified(db, newId(), phone, at);
  if (previousToken) await revokeSessionToken(db, previousToken, at);
  const session = await createSession(db, customer.id, at);
  metric('auth.login', { new_customer: created });
  return { customer, created, session };
}
