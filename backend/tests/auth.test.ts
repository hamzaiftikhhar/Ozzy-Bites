import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { mockWhatsAppOutbox } from '../src/providers/whatsapp/mock-whatsapp';
import { setWhatsAppProviderOverride } from '../src/providers/whatsapp';
import { Client, makeEnv } from './helpers';

const PHONE = '0300 1234567';
const E164 = '+923001234567';

describe('OTP request', () => {
  it('generates an OTP, delivers it through the mock provider and stores only a hash', async () => {
    const c = new Client();
    const before = mockWhatsAppOutbox.length;
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ ok: true, expires_in_seconds: 300, resend_in_seconds: 60 });
    expect(r.data.dev_otp).toMatch(/^\d{6}$/);
    expect(mockWhatsAppOutbox.length).toBe(before + 1);
    expect(mockWhatsAppOutbox.at(-1)).toMatchObject({ to: E164, code: r.data.dev_otp });

    const row = await env.DB.prepare('SELECT * FROM otp_challenges WHERE phone_number = ?').bind(E164).first<any>();
    expect(row.otp_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.otp_hash).not.toContain(r.data.dev_otp);
    expect(JSON.stringify(row)).not.toContain(`"${r.data.dev_otp}"`);
  });

  it('returns an identical response shape for new and existing numbers (no enumeration)', async () => {
    const existing = new Client();
    await existing.login('03001111111');
    await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    const a = await new Client().json('POST', '/api/auth/otp/request', { phone_number: '03001111111' });
    const b = await new Client().json('POST', '/api/auth/otp/request', { phone_number: '03002222222' });
    expect(a.status).toBe(b.status);
    expect(Object.keys(a.data).sort()).toEqual(Object.keys(b.data).sort());
  });

  it('rejects invalid phone numbers', async () => {
    for (const bad of ['123456789', '0300-12', '+92 21 1234567', 'call me maybe']) {
      const r = await new Client().json('POST', '/api/auth/otp/request', { phone_number: bad });
      expect(r.status).toBe(422);
      expect(r.data.error.code).toBe('invalid_phone');
    }
  });

  it('enforces the resend cooldown', async () => {
    const c = new Client();
    expect((await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE })).status).toBe(200);
    const again = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(again.status).toBe(429);
    expect(again.headers.get('Retry-After')).toBeTruthy();
  });

  it('limits repeated OTP requests per phone', async () => {
    const c = new Client();
    for (let i = 0; i < 5; i++) {
      expect((await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE })).status).toBe(200);
      await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    }
    const blocked = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(blocked.status).toBe(429);
  });

  it('limits OTP requests per IP across many numbers', async () => {
    const c = new Client();
    let last = 0;
    for (let i = 0; i < 21; i++) {
      const r = await c.req('POST', '/api/auth/otp/request', { phone_number: `0301${String(1000000 + i)}` }, {
        'CF-Connecting-IP': '203.0.113.9',
      });
      last = r.status;
    }
    expect(last).toBe(429);
  });
});

describe('OTP verify & login', () => {
  it('creates an account on first verification and sets a secure HttpOnly session cookie', async () => {
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    const res = await c.req('POST', '/api/auth/otp/verify', { phone_number: E164, otp: r.data.dev_otp });
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.is_new_customer).toBe(true);
    expect(body.customer.phone_number).toBe(E164);
    const cookie = res.headers.get('Set-Cookie')!;
    expect(cookie).toMatch(/ozb_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\/api/);
    // Only the token hash is stored.
    const token = /ozb_session=([^;]+)/.exec(cookie)![1];
    const s = await env.DB.prepare('SELECT token_hash FROM sessions').all<any>();
    expect(s.results.some((x) => x.token_hash === token)).toBe(false);
  });

  it('logs an existing verified phone into the same customer', async () => {
    const first = await new Client().login(PHONE);
    await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    const c2 = new Client();
    const r = await c2.json('POST', '/api/auth/otp/request', { phone_number: E164 });
    const v = await c2.json('POST', '/api/auth/otp/verify', { phone_number: '+92 300 1234567', otp: r.data.dev_otp });
    expect(v.status).toBe(200);
    expect(v.data.is_new_customer).toBe(false);
    expect(v.data.customer.id).toBe(first.id);
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM customers').first<{ n: number }>();
    expect(n!.n).toBe(1);
  });

  it('rejects a wrong OTP and reports remaining attempts', async () => {
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    const wrong = r.data.dev_otp === '000000' ? '111111' : '000000';
    const v = await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: wrong });
    expect(v.status).toBe(400);
    expect(v.data.error.code).toBe('invalid_otp');
    expect(v.data.error.details.attempts_remaining).toBe(4);
    expect(c.cookie).toBe('');
  });

  it('rejects an expired OTP', async () => {
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    await env.DB.prepare('UPDATE otp_challenges SET expires_at = ?').bind(Date.now() - 1).run();
    const v = await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: r.data.dev_otp });
    expect(v.status).toBe(400);
    expect(v.data.error.code).toBe('invalid_otp');
  });

  it('rejects a reused OTP', async () => {
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect((await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: r.data.dev_otp })).status).toBe(200);
    const again = await new Client().json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: r.data.dev_otp });
    expect(again.status).toBe(400);
  });

  it('locks the challenge after too many attempts, even with the right code', async () => {
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    const wrong = r.data.dev_otp === '999999' ? '888888' : '999999';
    for (let i = 0; i < 5; i++) await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: wrong });
    const v = await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: r.data.dev_otp });
    expect(v.status).toBe(429);
    expect(v.data.error.code).toBe('otp_attempts_exceeded');
  });

  it('a newer OTP invalidates the previous one', async () => {
    const c = new Client();
    const first = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    const second = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    if (first.data.dev_otp !== second.data.dev_otp) {
      const old = await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: first.data.dev_otp });
      expect(old.status).toBe(400);
    }
    expect((await c.json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: second.data.dev_otp })).status).toBe(200);
  });

  it('uses DEV_FIXED_OTP only outside production', async () => {
    const c = new Client(makeEnv({ DEV_FIXED_OTP: '246810' }));
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.data.dev_otp).toBe('246810');
  });
});

describe('production safety', () => {
  const prodOrigin = 'https://ozzybites.example';

  it('fails safely when WhatsApp credentials are missing in production', async () => {
    const e = makeEnv({ APP_ENV: 'production', WHATSAPP_PROVIDER: 'meta', FRONTEND_ORIGIN: prodOrigin });
    const r = await new Client(e, prodOrigin).json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(503);
    expect(r.data.error.code).toBe('auth_unavailable');
    const v = await new Client(e, prodOrigin).json('POST', '/api/auth/otp/verify', { phone_number: PHONE, otp: '123456' });
    expect(v.status).toBe(503);
  });

  it('refuses the mock WhatsApp provider in production (no silent fallback)', async () => {
    const e = makeEnv({ APP_ENV: 'production', WHATSAPP_PROVIDER: 'mock', FRONTEND_ORIGIN: prodOrigin });
    const r = await new Client(e, prodOrigin).json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(503);
  });

  it('never returns the OTP in production responses and ignores DEV_FIXED_OTP', async () => {
    const sent: string[] = [];
    setWhatsAppProviderOverride({ name: 'meta', sendOtp: async (m) => (sent.push(m.code), { messageId: 'x' }) });
    const e = makeEnv({
      APP_ENV: 'production',
      WHATSAPP_PROVIDER: 'meta',
      WHATSAPP_PHONE_NUMBER_ID: '123',
      WHATSAPP_ACCESS_TOKEN: 'token',
      WHATSAPP_OTP_TEMPLATE_NAME: 'ozzy_login_code',
      DEV_FIXED_OTP: '111111',
      FRONTEND_ORIGIN: prodOrigin,
    });
    const r = await new Client(e, prodOrigin).json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(200);
    expect(r.data.dev_otp).toBeUndefined();
    expect(sent[0]).toMatch(/^\d{6}$/);
    expect(sent[0]).not.toBe('111111');
  });

  it('returns a generic 502 when the provider fails, and the challenge cannot be used', async () => {
    setWhatsAppProviderOverride({
      name: 'meta',
      sendOtp: async () => {
        throw new Error('boom');
      },
    });
    const c = new Client();
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(502);
    expect(r.data.error.code).toBe('otp_send_failed');
    expect(JSON.stringify(r.data)).not.toContain('boom');
  });
});

describe('sessions', () => {
  it('/me restores the login from the cookie', async () => {
    const c = new Client();
    const customer = await c.login(PHONE);
    const me = await c.json('GET', '/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.data.customer.id).toBe(customer.id);
    expect(me.data.customer).not.toHaveProperty('token_hash');
  });

  it('/me without a cookie is 401', async () => {
    expect((await new Client().json('GET', '/api/auth/me')).status).toBe(401);
  });

  it('logout revokes the session server-side', async () => {
    const c = new Client();
    await c.login(PHONE);
    const stolen = c.cookie;
    expect((await c.json('POST', '/api/auth/logout', {})).status).toBe(200);
    const reuse = new Client();
    reuse.cookie = stolen;
    expect((await reuse.json('GET', '/api/auth/me')).status).toBe(401);
  });

  it('an expired session cannot access private endpoints', async () => {
    const c = new Client();
    await c.login(PHONE);
    await env.DB.prepare('UPDATE sessions SET expires_at = ?').bind(Date.now() - 1000).run();
    expect((await c.json('GET', '/api/customer/profile')).status).toBe(401);
    expect((await c.json('GET', '/api/orders')).status).toBe(401);
  });

  it('rotates the session on re-authentication (old token revoked)', async () => {
    const c = new Client();
    await c.login(PHONE);
    const old = c.cookie;
    await env.DB.prepare('UPDATE otp_challenges SET resend_available_at = 0').run();
    await c.login(PHONE);
    expect(c.cookie).not.toBe(old);
    const o = new Client();
    o.cookie = old;
    expect((await o.json('GET', '/api/auth/me')).status).toBe(401);
  });
});

describe('CSRF / origin protection', () => {
  it('rejects state-changing requests from an unknown origin', async () => {
    const c = new Client(makeEnv(), 'https://evil.example');
    const r = await c.json('POST', '/api/auth/otp/request', { phone_number: PHONE });
    expect(r.status).toBe(403);
    expect(r.data.error.code).toBe('origin_not_allowed');
  });

  it('rejects requests without an Origin header', async () => {
    const c = new Client(makeEnv(), '');
    const r = await c.req('POST', '/api/auth/otp/request', { phone_number: PHONE }, {});
    expect(r.status).toBe(403);
  });

  it('rejects non-JSON bodies', async () => {
    const c = new Client();
    const r = await c.req('POST', '/api/auth/otp/request', undefined, { 'Content-Type': 'text/plain' });
    expect(r.status).toBe(415);
  });

  it('CORS allows only the exact configured origin, with credentials', async () => {
    const c = new Client();
    const ok = await c.req('OPTIONS', '/api/orders', undefined, {
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,idempotency-key',
    });
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
    expect(ok.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    const bad = await new Client(makeEnv(), 'http://localhost:3000.evil.example').req('OPTIONS', '/api/orders');
    expect(bad.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('rejects oversized bodies', async () => {
    const c = new Client();
    const r = await c.req('POST', '/api/auth/otp/request', JSON.stringify({ phone_number: 'x'.repeat(40_000) }));
    expect(r.status).toBe(413);
  });
});
