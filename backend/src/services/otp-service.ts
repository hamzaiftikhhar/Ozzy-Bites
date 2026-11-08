import type { AppConfig } from '../config';
import { otpRepo } from '../database/repositories/auth';
import type { Db } from '../database/connection';
import { getWhatsAppProvider } from '../providers/whatsapp';
import { WhatsAppSendError } from '../providers/whatsapp/interface';
import { generateOtp, hmacSha256Hex, newId, timingSafeEqual } from '../utils/crypto';
import { AppError, tooManyRequests } from '../utils/errors';
import { logError, metric } from '../utils/log';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_PHONE_PER_HOUR = 5;

function hashOtp(secret: string, challengeId: string, phone: string, code: string) {
  return hmacSha256Hex(secret, `otp:${challengeId}:${phone}:${code}`);
}

export interface OtpRequestResult {
  expires_in_seconds: number;
  resend_in_seconds: number;
  /** Only ever present with the mock provider outside production. */
  dev_otp?: string;
}

export async function requestOtp(db: Db, config: AppConfig, phone: string, at = Date.now()): Promise<OtpRequestResult> {
  const provider = getWhatsAppProvider(config); // fails closed when misconfigured
  const secret = config.authSecret!; // guaranteed by getWhatsAppProvider (auth errors checked)

  const latest = await otpRepo.latestForPhone(db, phone);
  if (latest && latest.resend_available_at > at) {
    throw tooManyRequests('Please wait before requesting another code.', (latest.resend_available_at - at) / 1000);
  }
  if ((await otpRepo.countSince(db, phone, at - 60 * 60 * 1000)) >= OTP_MAX_PER_PHONE_PER_HOUR) {
    metric('otp.request_blocked', { reason: 'phone_hourly_limit' });
    throw tooManyRequests('Too many codes requested for this number. Try again later.', 60 * 60);
  }

  const useFixed = config.devFixedOtp !== null && provider.name === 'mock';
  const code = useFixed ? config.devFixedOtp! : generateOtp();
  const id = newId();
  await otpRepo.create(db, {
    id,
    phone_number: phone,
    otp_hash: await hashOtp(secret, id, phone, code),
    expires_at: at + OTP_TTL_MS,
    attempts: 0,
    max_attempts: OTP_MAX_ATTEMPTS,
    resend_available_at: at + OTP_RESEND_COOLDOWN_MS,
    consumed_at: null,
    created_at: at,
  });

  try {
    await provider.sendOtp({ to: phone, code, expiresInMinutes: OTP_TTL_MS / 60000 });
  } catch (err) {
    await otpRepo.expire(db, id, at);
    logError('otp.send_failed', err, { provider: provider.name });
    metric('otp.send_failed', { provider: provider.name });
    throw new AppError(
      502,
      'otp_send_failed',
      'We could not send the code right now. Please try again shortly.',
      undefined,
      err instanceof WhatsAppSendError && err.retryable ? { 'Retry-After': '30' } : undefined,
    );
  }
  metric('otp.requested', { provider: provider.name });

  const result: OtpRequestResult = {
    expires_in_seconds: OTP_TTL_MS / 1000,
    resend_in_seconds: OTP_RESEND_COOLDOWN_MS / 1000,
  };
  if (provider.name === 'mock' && !config.isProduction) result.dev_otp = code;
  return result;
}

const invalid = (remaining?: number) =>
  new AppError(400, 'invalid_otp', 'The code is incorrect or has expired.',
    remaining === undefined ? undefined : { attempts_remaining: remaining });

/** Verifies and consumes the active challenge. Throws on any failure. */
export async function verifyOtp(db: Db, config: AppConfig, phone: string, code: string, at = Date.now()) {
  getWhatsAppProvider(config); // same fail-closed configuration gate
  const secret = config.authSecret!;

  const challenge = await otpRepo.findActive(db, phone, at);
  if (!challenge) {
    metric('auth.failure', { reason: 'no_active_challenge' });
    throw invalid();
  }
  if (!(await otpRepo.reserveAttempt(db, challenge.id))) {
    metric('auth.failure', { reason: 'attempts_exceeded' });
    throw new AppError(429, 'otp_attempts_exceeded', 'Too many incorrect attempts. Please request a new code.');
  }
  const expected = await hashOtp(secret, challenge.id, phone, code);
  if (!timingSafeEqual(expected, challenge.otp_hash)) {
    metric('auth.failure', { reason: 'wrong_code' });
    throw invalid(Math.max(0, challenge.max_attempts - challenge.attempts - 1));
  }
  if (!(await otpRepo.consume(db, challenge.id, at))) {
    metric('auth.failure', { reason: 'already_consumed' });
    throw invalid();
  }
}
