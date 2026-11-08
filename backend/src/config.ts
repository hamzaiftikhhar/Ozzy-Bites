import type { Env } from './env';

export type AppEnvironment = 'development' | 'test' | 'production';

export interface AppConfig {
  appEnv: AppEnvironment;
  isProduction: boolean;
  allowedOrigins: string[];
  storeName: string;
  timezone: string;
  currency: string;
  defaultCallingCode: string;
  authSecret: string | null;
  whatsapp: {
    provider: 'mock' | 'meta' | 'invalid';
    phoneNumberId: string;
    accessToken: string;
    apiVersion: string;
    verifyToken: string;
    appSecret: string;
    templateName: string;
    templateLanguage: string;
  };
  devFixedOtp: string | null;
  pos: {
    enabled: boolean;
    mode: 'mock' | 'webhook' | 'invalid';
    webhookUrl: string;
    webhookSecret: string;
    timeoutMs: number;
    mockBehavior: string;
  };
  adminToken: string | null;
  /** Problems that make a feature unusable. Keys are feature names. */
  errors: { auth: string[]; pos: string[]; admin: string[]; general: string[] };
}

const s = (v: string | undefined) => (typeof v === 'string' ? v.trim() : '');

const cache = new WeakMap<object, AppConfig>();

/** Parse and validate configuration. Production never silently falls back to mocks. */
export function loadConfig(env: Env): AppConfig {
  const hit = cache.get(env as object);
  if (hit) return hit;

  const rawEnv = s(env.APP_ENV) || 'production';
  const appEnv: AppEnvironment =
    rawEnv === 'development' || rawEnv === 'test' ? rawEnv : 'production';
  const isProduction = appEnv === 'production';
  const errors: AppConfig['errors'] = { auth: [], pos: [], admin: [], general: [] };

  const allowedOrigins = s(env.FRONTEND_ORIGIN)
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (allowedOrigins.length === 0) errors.general.push('FRONTEND_ORIGIN is not set');
  if (isProduction && allowedOrigins.some((o) => !o.startsWith('https://'))) {
    errors.general.push('FRONTEND_ORIGIN must only contain https:// origins in production');
  }

  const authSecret = s(env.AUTH_SECRET) || null;
  if (!authSecret || authSecret.length < 32) {
    errors.auth.push('AUTH_SECRET must be set (>= 32 characters)');
  }

  const providerRaw = s(env.WHATSAPP_PROVIDER) || (isProduction ? 'meta' : 'mock');
  const provider = providerRaw === 'mock' || providerRaw === 'meta' ? providerRaw : 'invalid';
  const whatsapp = {
    provider: provider as AppConfig['whatsapp']['provider'],
    phoneNumberId: s(env.WHATSAPP_PHONE_NUMBER_ID),
    accessToken: s(env.WHATSAPP_ACCESS_TOKEN),
    apiVersion: s(env.WHATSAPP_API_VERSION) || 'v21.0',
    verifyToken: s(env.WHATSAPP_VERIFY_TOKEN),
    appSecret: s(env.WHATSAPP_APP_SECRET),
    templateName: s(env.WHATSAPP_OTP_TEMPLATE_NAME),
    templateLanguage: s(env.WHATSAPP_OTP_TEMPLATE_LANGUAGE) || 'en',
  };
  if (provider === 'invalid') errors.auth.push(`WHATSAPP_PROVIDER "${providerRaw}" is not supported`);
  if (provider === 'mock' && isProduction) {
    errors.auth.push('WHATSAPP_PROVIDER=mock is not allowed in production');
  }
  if (provider === 'meta') {
    if (!whatsapp.phoneNumberId) errors.auth.push('WHATSAPP_PHONE_NUMBER_ID is not set');
    if (!whatsapp.accessToken) errors.auth.push('WHATSAPP_ACCESS_TOKEN is not set');
    if (!whatsapp.templateName) errors.auth.push('WHATSAPP_OTP_TEMPLATE_NAME is not set');
  }

  const fixed = s(env.DEV_FIXED_OTP);
  const devFixedOtp = !isProduction && /^\d{6}$/.test(fixed) ? fixed : null;

  const posEnabled = s(env.POS_ENABLED).toLowerCase() === 'true';
  const modeRaw = s(env.POS_MODE) || 'mock';
  const mode = modeRaw === 'mock' || modeRaw === 'webhook' ? modeRaw : 'invalid';
  const timeout = Number.parseInt(s(env.POS_TIMEOUT_MS) || '8000', 10);
  const pos = {
    enabled: posEnabled,
    mode: mode as AppConfig['pos']['mode'],
    webhookUrl: s(env.POS_WEBHOOK_URL),
    webhookSecret: s(env.POS_WEBHOOK_SECRET),
    timeoutMs: Number.isFinite(timeout) && timeout > 0 ? Math.min(timeout, 25_000) : 8000,
    mockBehavior: s(env.POS_MOCK_BEHAVIOR) || 'success',
  };
  if (posEnabled) {
    if (mode === 'invalid') errors.pos.push(`POS_MODE "${modeRaw}" is not supported`);
    if (mode === 'mock' && isProduction) errors.pos.push('POS_MODE=mock is not allowed in production');
    if (mode === 'webhook') {
      if (!pos.webhookUrl) errors.pos.push('POS_WEBHOOK_URL is not set');
      else if (isProduction && !pos.webhookUrl.startsWith('https://')) {
        errors.pos.push('POS_WEBHOOK_URL must use https in production');
      }
      if (!pos.webhookSecret || pos.webhookSecret.length < 16) {
        errors.pos.push('POS_WEBHOOK_SECRET must be set (>= 16 characters)');
      }
    }
  }

  const adminRaw = s(env.ADMIN_IMPORT_TOKEN);
  const adminToken = adminRaw.length >= 32 ? adminRaw : null;
  if (!adminToken) errors.admin.push('ADMIN_IMPORT_TOKEN must be set (>= 32 characters)');

  const config: AppConfig = {
    appEnv,
    isProduction,
    allowedOrigins,
    storeName: s(env.STORE_NAME) || 'Ozzy Bites',
    timezone: s(env.STORE_TIMEZONE) || 'UTC',
    currency: (s(env.CURRENCY_CODE) || 'PKR').toUpperCase(),
    defaultCallingCode: (s(env.DEFAULT_COUNTRY_CALLING_CODE) || '92').replace(/\D/g, ''),
    authSecret,
    whatsapp,
    devFixedOtp,
    pos,
    adminToken,
    errors,
  };
  cache.set(env as object, config);
  return config;
}

/** True when the POS pipeline is enabled and correctly configured. */
export function posReady(config: AppConfig): boolean {
  return config.pos.enabled && config.errors.pos.length === 0;
}
