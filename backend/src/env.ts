/** Worker bindings and environment variables. Secrets are marked. */
export interface Env {
  DB: D1Database;
  POS_QUEUE: Queue<PosQueueMessage>;

  APP_ENV: string; // development | test | production
  FRONTEND_ORIGIN: string; // comma separated exact origins
  PUBLIC_APP_URL?: string;
  API_BASE_URL?: string;

  STORE_NAME?: string;
  STORE_TIMEZONE?: string;
  CURRENCY_CODE?: string;
  DEFAULT_COUNTRY_CALLING_CODE?: string;

  AUTH_SECRET?: string; // secret

  WHATSAPP_PROVIDER?: string; // mock | meta
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_ACCESS_TOKEN?: string; // secret
  WHATSAPP_API_VERSION?: string;
  WHATSAPP_VERIFY_TOKEN?: string; // secret
  WHATSAPP_APP_SECRET?: string; // secret
  WHATSAPP_OTP_TEMPLATE_NAME?: string;
  WHATSAPP_OTP_TEMPLATE_LANGUAGE?: string;
  DEV_FIXED_OTP?: string;

  POS_ENABLED?: string;
  POS_MODE?: string; // mock | webhook
  POS_WEBHOOK_URL?: string;
  POS_WEBHOOK_SECRET?: string; // secret
  POS_TIMEOUT_MS?: string;
  /** Development/test only: mock POS behaviour (success | fail | timeout | reject). */
  POS_MOCK_BEHAVIOR?: string;

  ADMIN_IMPORT_TOKEN?: string; // secret
}

export interface PosQueueMessage {
  outbox_id: string;
}
