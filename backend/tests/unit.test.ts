import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config';
import { MetaWhatsAppProvider } from '../src/providers/whatsapp/meta-whatsapp';
import { canTransition } from '../src/services/order-service';
import { backoffSeconds } from '../src/services/pos-service';
import { generateOtp, randomReference, timingSafeEqual } from '../src/utils/crypto';
import { canonicalJson } from '../src/utils/idempotency';
import { addMinor, applyBasisPoints, formatMinor, includedTax, majorStringToMinor, multiplyMinor } from '../src/utils/money';
import { normalizePhone } from '../src/utils/phone';
import { isWithinOpeningHours } from '../src/utils/time';
import type { Env } from '../src/env';

describe('phone normalisation', () => {
  it.each([
    ['03001234567', '+923001234567'],
    ['0300 123 4567', '+923001234567'],
    ['0300-1234567', '+923001234567'],
    ['+92 300 1234567', '+923001234567'],
    ['00923001234567', '+923001234567'],
    ['923001234567', '+923001234567'],
    ['3001234567', '+923001234567'],
    ['+44 7911 123456', '+447911123456'],
  ])('%s -> %s', (input, expected) => expect(normalizePhone(input, '92')).toBe(expected));

  it.each(['', '123', '123456789', '+92 42 1234567', '0300 12', 'abc', '+92300+1234567', '9'.repeat(40)])(
    'rejects %s',
    (input) => expect(normalizePhone(input, '92')).toBeNull(),
  );
});

describe('money (integer minor units)', () => {
  it('adds and multiplies integers only', () => {
    expect(addMinor(61000, 9900)).toBe(70900);
    expect(multiplyMinor(145000, 3)).toBe(435000);
    expect(() => addMinor(1.5)).toThrow();
    expect(() => multiplyMinor(100, 1.5)).toThrow();
  });
  it('basis points and included tax', () => {
    expect(applyBasisPoints(61000, 1600)).toBe(9760);
    expect(applyBasisPoints(333, 1500)).toBe(50); // 49.95 rounds half-up
    expect(includedTax(11600, 1600)).toBe(1600);
    expect(includedTax(10000, 0)).toBe(0);
  });
  it('parses and formats without floating point', () => {
    expect(majorStringToMinor('12.50', 'USD')).toBe(1250);
    expect(majorStringToMinor('610', 'PKR')).toBe(61000);
    expect(majorStringToMinor('5', 'JPY')).toBe(5);
    expect(() => majorStringToMinor('1.234', 'USD')).toThrow();
    expect(formatMinor(1250, 'USD')).toBe('12.50');
    expect(formatMinor(61000, 'PKR')).toBe('610');
    // Classic float trap: 0.1 + 0.2
    expect(addMinor(majorStringToMinor('0.10', 'USD'), majorStringToMinor('0.20', 'USD'))).toBe(30);
  });
});

describe('order status transitions', () => {
  it('moves forward only, cancellation before ready, terminal states frozen', () => {
    expect(canTransition('placed', 'accepted', 'delivery')).toBe(true);
    expect(canTransition('placed', 'preparing', 'pickup')).toBe(true); // skip allowed
    expect(canTransition('preparing', 'accepted', 'delivery')).toBe(false); // backwards
    expect(canTransition('ready', 'out_for_delivery', 'delivery')).toBe(true);
    expect(canTransition('ready', 'out_for_delivery', 'dine_in')).toBe(false);
    expect(canTransition('preparing', 'cancelled', 'delivery')).toBe(true);
    expect(canTransition('ready', 'cancelled', 'delivery')).toBe(false);
    expect(canTransition('completed', 'cancelled', 'delivery')).toBe(false);
    expect(canTransition('cancelled', 'placed', 'delivery')).toBe(false);
    expect(canTransition('placed', 'placed', 'delivery')).toBe(false);
  });
});

describe('opening hours', () => {
  // 2026-11-04 is a Wednesday. Asia/Karachi = UTC+5.
  const at = (isoLocalPk: string) => Date.parse(`${isoLocalPk}+05:00`);
  const hours = { wed: [['10:00', '02:00']] as [string, string][], thu: [['10:00', '02:00']] as [string, string][] };
  it('handles ranges past midnight in the store timezone', () => {
    expect(isWithinOpeningHours(hours, 'Asia/Karachi', at('2026-11-04T09:59:00'))).toBe(false);
    expect(isWithinOpeningHours(hours, 'Asia/Karachi', at('2026-11-04T10:00:00'))).toBe(true);
    expect(isWithinOpeningHours(hours, 'Asia/Karachi', at('2026-11-04T23:30:00'))).toBe(true);
    expect(isWithinOpeningHours(hours, 'Asia/Karachi', at('2026-11-05T01:59:00'))).toBe(true); // Wed spill-over
    expect(isWithinOpeningHours(hours, 'Asia/Karachi', at('2026-11-05T02:00:00'))).toBe(false);
    expect(isWithinOpeningHours(null, 'Asia/Karachi', at('2026-11-05T05:00:00'))).toBe(true);
  });
});

describe('crypto helpers', () => {
  it('generates 6-digit OTPs and unambiguous references', () => {
    const otps = new Set(Array.from({ length: 200 }, generateOtp));
    for (const o of otps) expect(o).toMatch(/^\d{6}$/);
    expect(otps.size).toBeGreaterThan(190);
    expect(randomReference(6)).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });
  it('canonical JSON is key-order independent', () => {
    expect(canonicalJson({ b: 1, a: [{ d: 1, c: 2 }] })).toBe(canonicalJson({ a: [{ c: 2, d: 1 }], b: 1 }));
  });
  it('POS retry backoff', () => {
    expect([1, 2, 3, 4, 5, 6, 10].map(backoffSeconds)).toEqual([30, 60, 120, 240, 480, 900, 900]);
  });
});

describe('configuration checks', () => {
  const base = { APP_ENV: 'production', FRONTEND_ORIGIN: 'https://ozzybites.example', AUTH_SECRET: 'x'.repeat(40) } as unknown as Env;
  it('production defaults to the real WhatsApp provider and reports missing credentials', () => {
    const cfg = loadConfig({ ...base } as Env);
    expect(cfg.whatsapp.provider).toBe('meta');
    expect(cfg.errors.auth).toEqual([
      'WHATSAPP_PHONE_NUMBER_ID is not set',
      'WHATSAPP_ACCESS_TOKEN is not set',
      'WHATSAPP_OTP_TEMPLATE_NAME is not set',
    ]);
  });
  it('unknown APP_ENV is treated as production (fail closed)', () => {
    expect(loadConfig({ ...base, APP_ENV: 'staging' } as Env).isProduction).toBe(true);
  });
  it('flags http origins, short secrets and webhook POS without secret', () => {
    const cfg = loadConfig({
      ...base,
      FRONTEND_ORIGIN: 'http://insecure.example',
      AUTH_SECRET: 'short',
      POS_ENABLED: 'true',
      POS_MODE: 'webhook',
      POS_WEBHOOK_URL: 'http://pos.example',
    } as Env);
    expect(cfg.errors.general[0]).toMatch(/https/);
    expect(cfg.errors.auth[0]).toMatch(/AUTH_SECRET/);
    expect(cfg.errors.pos).toEqual(['POS_WEBHOOK_URL must use https in production', 'POS_WEBHOOK_SECRET must be set (>= 16 characters)']);
  });
  it('DEV_FIXED_OTP is ignored in production', () => {
    expect(loadConfig({ ...base, DEV_FIXED_OTP: '123456' } as Env).devFixedOtp).toBeNull();
    expect(loadConfig({ ...base, APP_ENV: 'test', DEV_FIXED_OTP: '123456' } as Env).devFixedOtp).toBe('123456');
  });
});

describe('MetaWhatsAppProvider request format', () => {
  const provider = (fetchImpl: typeof fetch) =>
    new MetaWhatsAppProvider({
      phoneNumberId: '1234567890',
      accessToken: 'EAAG-test-token',
      apiVersion: 'v21.0',
      templateName: 'ozzy_login_code',
      templateLanguage: 'en',
      fetchImpl,
    });

  it('sends an authentication template with body + copy-code button parameters', async () => {
    let req: Request | null = null;
    const p = provider(async (i, init) => {
      req = new Request(i as string, init);
      return Response.json({ messages: [{ id: 'wamid.X' }] });
    });
    expect(await p.sendOtp({ to: '+923001234567', code: '482913', expiresInMinutes: 5 })).toEqual({ messageId: 'wamid.X' });
    expect(req!.url).toBe('https://graph.facebook.com/v21.0/1234567890/messages');
    expect(req!.headers.get('Authorization')).toBe('Bearer EAAG-test-token');
    expect(await req!.json()).toEqual({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: '923001234567',
      type: 'template',
      template: {
        name: 'ozzy_login_code',
        language: { code: 'en' },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: '482913' }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: '482913' }] },
        ],
      },
    });
  });

  it('error messages never include the token or code', async () => {
    const p = provider(async () => Response.json({ error: { type: 'OAuthException', code: 190 } }, { status: 401 }));
    const err = await p.sendOtp({ to: '+923001234567', code: '482913', expiresInMinutes: 5 }).catch((e) => e);
    expect(err.message).toBe('WhatsApp API 401 OAuthException:190:');
    expect(err.retryable).toBe(false);
  });
});
