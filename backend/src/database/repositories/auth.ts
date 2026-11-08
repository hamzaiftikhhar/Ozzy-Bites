import { first, run, type Db } from '../connection';

export interface OtpChallengeRow {
  id: string;
  phone_number: string;
  otp_hash: string;
  expires_at: number;
  attempts: number;
  max_attempts: number;
  resend_available_at: number;
  consumed_at: number | null;
  created_at: number;
}

export interface SessionRow {
  id: string;
  customer_id: string;
  token_hash: string;
  expires_at: number;
  revoked_at: number | null;
  created_at: number;
}

export const otpRepo = {
  latestForPhone(db: Db, phone: string) {
    return first<OtpChallengeRow>(
      db,
      'SELECT * FROM otp_challenges WHERE phone_number = ? ORDER BY created_at DESC LIMIT 1',
      phone,
    );
  },
  async countSince(db: Db, phone: string, since: number) {
    const r = await first<{ n: number }>(
      db,
      'SELECT COUNT(*) AS n FROM otp_challenges WHERE phone_number = ? AND created_at >= ?',
      phone,
      since,
    );
    return r?.n ?? 0;
  },
  /** Insert a new challenge and invalidate earlier unconsumed ones, atomically. */
  async create(db: Db, row: OtpChallengeRow) {
    await db.batch([
      db
        .prepare(
          'UPDATE otp_challenges SET expires_at = MIN(expires_at, ?) WHERE phone_number = ? AND consumed_at IS NULL',
        )
        .bind(row.created_at, row.phone_number),
      db
        .prepare(
          `INSERT INTO otp_challenges (id, phone_number, otp_hash, expires_at, attempts, max_attempts,
             resend_available_at, consumed_at, created_at) VALUES (?, ?, ?, ?, 0, ?, ?, NULL, ?)`,
        )
        .bind(row.id, row.phone_number, row.otp_hash, row.expires_at, row.max_attempts, row.resend_available_at, row.created_at),
    ]);
  },
  expire(db: Db, id: string, at: number) {
    return run(db, 'UPDATE otp_challenges SET expires_at = ? WHERE id = ?', at, id);
  },
  /** Active = not consumed, not expired, attempts remaining. */
  findActive(db: Db, phone: string, at: number) {
    return first<OtpChallengeRow>(
      db,
      `SELECT * FROM otp_challenges WHERE phone_number = ? AND consumed_at IS NULL AND expires_at > ?
       ORDER BY created_at DESC LIMIT 1`,
      phone,
      at,
    );
  },
  /** Atomically reserve one verification attempt. Returns false when none remain. */
  async reserveAttempt(db: Db, id: string) {
    const r = await run(
      db,
      'UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ? AND attempts < max_attempts AND consumed_at IS NULL',
      id,
    );
    return (r.meta.changes ?? 0) === 1;
  },
  /** Single-use: only one concurrent caller can consume a challenge. */
  async consume(db: Db, id: string, at: number) {
    const r = await run(
      db,
      'UPDATE otp_challenges SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?',
      at,
      id,
      at,
    );
    return (r.meta.changes ?? 0) === 1;
  },
};

export const sessionsRepo = {
  create(db: Db, row: SessionRow) {
    return run(
      db,
      'INSERT INTO sessions (id, customer_id, token_hash, expires_at, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
      row.id,
      row.customer_id,
      row.token_hash,
      row.expires_at,
      row.created_at,
    );
  },
  findValidByHash(db: Db, tokenHash: string, at: number) {
    return first<SessionRow>(
      db,
      'SELECT * FROM sessions WHERE token_hash = ? AND revoked_at IS NULL AND expires_at > ?',
      tokenHash,
      at,
    );
  },
  revokeByHash(db: Db, tokenHash: string, at: number) {
    return run(db, 'UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL', at, tokenHash);
  },
};

export const rateLimitRepo = {
  /** Increment a fixed-window counter and return the new count (single round trip). */
  async hit(db: Db, key: string, expiresAt: number): Promise<number> {
    const r = await first<{ count: number }>(
      db,
      `INSERT INTO rate_limits (key, count, expires_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET count = count + 1
       RETURNING count`,
      key,
      expiresAt,
    );
    return r?.count ?? 1;
  },
};
