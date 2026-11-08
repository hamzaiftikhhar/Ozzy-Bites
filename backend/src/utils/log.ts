/**
 * Minimal structured logging. Workers Observability indexes JSON log lines, so each
 * metric is one log event: {"metric":"otp.requested", ...}. Never pass OTP codes,
 * tokens, full phone numbers or addresses to these functions.
 */
type Fields = Record<string, string | number | boolean | null | undefined>;

export function metric(name: string, fields: Fields = {}): void {
  console.log(JSON.stringify({ metric: name, ...fields }));
}

export function logError(event: string, err: unknown, fields: Fields = {}): void {
  const message = err instanceof Error ? err.message : String(err);
  console.error(JSON.stringify({ level: 'error', event, error: message.slice(0, 300), ...fields }));
}
