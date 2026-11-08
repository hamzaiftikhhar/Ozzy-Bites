import type { OtpMessage, SendResult, WhatsAppProvider } from './interface';

/** Messages "sent" by the mock provider (development/test inspection only). */
export const mockWhatsAppOutbox: OtpMessage[] = [];

/**
 * Local-development provider. Nothing leaves the machine. The code is printed to the
 * wrangler console so developers can complete the flow by hand. Refused in production
 * by config validation (see config.ts) — it can never be constructed there.
 */
export class MockWhatsAppProvider implements WhatsAppProvider {
  readonly name = 'mock' as const;

  async sendOtp(message: OtpMessage): Promise<SendResult> {
    mockWhatsAppOutbox.push(message);
    if (mockWhatsAppOutbox.length > 100) mockWhatsAppOutbox.shift();
    console.log(`[mock-whatsapp] OTP for ${message.to}: ${message.code} (dev only)`);
    return { messageId: `mock-${mockWhatsAppOutbox.length}` };
  }
}
