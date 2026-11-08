# WhatsApp OTP — Meta account setup

Status: **the Meta adapter is implemented but has NOT been tested against a live Meta
account.** It has only been exercised with a stubbed HTTP client. Do one real test send
after completing the steps below before relying on it.

The backend sends codes through the **WhatsApp Cloud API** directly (no Twilio, no
paid auth SaaS). Code generation, hashing, expiry (5 min), attempt limits (5), resend
cooldown (60 s) and rate limits are all handled by the Worker — Meta only delivers the
message.

## Steps

1. **Meta Business account** — <https://business.facebook.com>. Complete business
   verification (needed to lift the initial messaging limits).
2. **Developer app** — <https://developers.facebook.com/apps> → *Create app* → type
   *Business* → add the **WhatsApp** product.
3. **Phone number** — WhatsApp → API Setup → add a business number. The number must not
   be active on the regular WhatsApp/WhatsApp Business app (use a dedicated SIM or
   migrate it). Note the **Phone number ID** → `WHATSAPP_PHONE_NUMBER_ID`.
4. **Permanent access token** — Business Settings → Users → *System users* → add an
   admin system user → *Assign assets* (the app + the WhatsApp account, full control) →
   *Generate token* with `whatsapp_business_messaging` and `whatsapp_business_management`.
   → `WHATSAPP_ACCESS_TOKEN` (store only with `wrangler secret put`). Do **not** use the
   24-hour temporary token from the API Setup page in production.
5. **Authentication template** — WhatsApp Manager → Message templates → *Create* →
   category **Authentication** → delivery *Copy code* (one-time password button).
   - Name, e.g. `ozzy_login_code` → `WHATSAPP_OTP_TEMPLATE_NAME`
   - Language, e.g. English (`en`) → `WHATSAPP_OTP_TEMPLATE_LANGUAGE`
     (must match the template language code exactly, e.g. `en` or `en_US`)
   - Optionally enable "Add security recommendation" and "expires in 5 minutes".
   - Wait for approval.
6. **API version** — set `WHATSAPP_API_VERSION` to the Graph API version shown in your
   app dashboard (e.g. `v21.0` or newer).
7. **Payment method** — WhatsApp Manager → Payment settings. Authentication messages are
   billed per message by Meta; check the current rate card for Pakistan.
8. **(Optional) delivery-status webhook** — App → WhatsApp → Configuration → Webhook:
   - Callback URL: `https://api.ozzybites.pk/api/webhooks/whatsapp`
   - Verify token: any random string → `WHATSAPP_VERIFY_TOKEN`
   - App secret (App settings → Basic) → `WHATSAPP_APP_SECRET`
   - Subscribe to `messages`. The Worker only counts delivery statuses in logs.
9. Set `WHATSAPP_PROVIDER=meta` (already the production default) and deploy.

## What the Worker sends

```http
POST https://graph.facebook.com/{WHATSAPP_API_VERSION}/{WHATSAPP_PHONE_NUMBER_ID}/messages
Authorization: Bearer {WHATSAPP_ACCESS_TOKEN}
Content-Type: application/json

{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "923001234567",
  "type": "template",
  "template": {
    "name": "ozzy_login_code",
    "language": { "code": "en" },
    "components": [
      { "type": "body",   "parameters": [{ "type": "text", "text": "482913" }] },
      { "type": "button", "sub_type": "url", "index": "0",
        "parameters": [{ "type": "text", "text": "482913" }] }
    ]
  }
}
```

## First live test

```bash
curl -X POST https://api.ozzybites.pk/api/auth/otp/request \
  -H 'Origin: https://ozzybites.pk' -H 'Content-Type: application/json' \
  -d '{"phone_number":"0300 1234567"}'
```

Expected: `{"ok":true,...}` (no `dev_otp` field) and a WhatsApp message. On failure the
API returns `502 otp_send_failed`; `npm run wrangler -- tail --env production` shows the Meta
error type/code (never the token or the code).
