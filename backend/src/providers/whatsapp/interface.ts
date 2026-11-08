export interface OtpMessage {
  /** E.164 recipient, e.g. +923001234567 */
  to: string;
  code: string;
  expiresInMinutes: number;
}

export interface SendResult {
  /** Provider message id when the provider returns one. */
  messageId: string | null;
}

export interface WhatsAppProvider {
  readonly name: 'mock' | 'meta';
  sendOtp(message: OtpMessage): Promise<SendResult>;
}

export class WhatsAppSendError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'WhatsAppSendError';
  }
}
