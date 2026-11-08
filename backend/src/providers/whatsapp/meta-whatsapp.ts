import { WhatsAppSendError, type OtpMessage, type SendResult, type WhatsAppProvider } from './interface';

export interface MetaWhatsAppConfig {
  phoneNumberId: string;
  accessToken: string;
  apiVersion: string;
  templateName: string;
  templateLanguage: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * WhatsApp Cloud API (Meta) — sends an approved AUTHENTICATION template with a
 * one-time-password "copy code" button.
 *
 *   POST https://graph.facebook.com/{version}/{phone_number_id}/messages
 *
 * The template must be created in WhatsApp Manager with category "Authentication"
 * (see docs/WHATSAPP_SETUP.md). The code is passed both as the body parameter and as
 * the button URL parameter, which is what Meta requires for authentication templates.
 *
 * NOT VERIFIED AGAINST A LIVE ACCOUNT: this adapter has only been exercised with a
 * stubbed fetch. Test it with real credentials before relying on it.
 */
export class MetaWhatsAppProvider implements WhatsAppProvider {
  readonly name = 'meta' as const;

  constructor(private readonly cfg: MetaWhatsAppConfig) {}

  buildRequest(message: OtpMessage): { url: string; init: RequestInit } {
    const url = `https://graph.facebook.com/${encodeURIComponent(this.cfg.apiVersion)}/${encodeURIComponent(
      this.cfg.phoneNumberId,
    )}/messages`;
    const body = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: message.to.replace(/^\+/, ''),
      type: 'template',
      template: {
        name: this.cfg.templateName,
        language: { code: this.cfg.templateLanguage },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: message.code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: message.code }] },
        ],
      },
    };
    return {
      url,
      init: {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.cfg.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      },
    };
  }

  async sendOtp(message: OtpMessage): Promise<SendResult> {
    const { url, init } = this.buildRequest(message);
    const doFetch = this.cfg.fetchImpl ?? fetch;
    let res: Response;
    try {
      res = await doFetch(url, { ...init, signal: AbortSignal.timeout(this.cfg.timeoutMs ?? 8000) });
    } catch (err) {
      throw new WhatsAppSendError(`WhatsApp request failed: ${(err as Error).name}`, true);
    }
    const text = await res.text();
    if (!res.ok) {
      // Log only Meta's error code/type — never the token or the OTP.
      let code = '';
      try {
        const e = JSON.parse(text)?.error;
        code = `${e?.type ?? ''}:${e?.code ?? ''}:${e?.error_subcode ?? ''}`;
      } catch {
        /* non-JSON error */
      }
      throw new WhatsAppSendError(`WhatsApp API ${res.status} ${code}`, res.status >= 500 || res.status === 429);
    }
    try {
      const data = JSON.parse(text) as { messages?: { id?: string }[] };
      return { messageId: data.messages?.[0]?.id ?? null };
    } catch {
      return { messageId: null };
    }
  }
}
