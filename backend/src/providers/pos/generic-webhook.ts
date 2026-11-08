import { hmacSha256Hex } from '../../utils/crypto';
import { PosSubmissionError, type PosAdapter, type PosOrderPayload, type PosSubmissionResult } from './interface';

export interface GenericWebhookConfig {
  url: string;
  secret: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

/**
 * Generic signed JSON webhook, for a POS that can accept inbound order webhooks.
 *
 * Request:
 *   POST {POS_WEBHOOK_URL}
 *   Content-Type: application/json
 *   Idempotency-Key: {event_id}
 *   X-Ozzy-Event: order.created
 *   X-Ozzy-Signature: t={unix_seconds},v1={hex HMAC-SHA256(secret, "{t}.{raw_body}")}
 *   body: PosOrderPayload
 *
 * Response contract (documented in docs/POS_INTEGRATION.md):
 *   2xx                 -> accepted. Optional JSON {"external_id": "..."} (or "id").
 *   408, 425, 429, 5xx  -> temporary failure, retried with backoff.
 *   other 4xx           -> permanent rejection, order flagged for staff attention.
 */
export class GenericWebhookPosAdapter implements PosAdapter {
  readonly name = 'webhook';
  constructor(private readonly cfg: GenericWebhookConfig) {}

  async sign(body: string, timestampSeconds: number): Promise<string> {
    const sig = await hmacSha256Hex(this.cfg.secret, `${timestampSeconds}.${body}`);
    return `t=${timestampSeconds},v1=${sig}`;
  }

  async submitOrder(order: PosOrderPayload): Promise<PosSubmissionResult> {
    const body = JSON.stringify(order);
    const ts = Math.floor((this.cfg.now ?? Date.now)() / 1000);
    const doFetch = this.cfg.fetchImpl ?? fetch;
    let res: Response;
    try {
      res = await doFetch(this.cfg.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': order.event_id,
          'X-Ozzy-Event': order.event_type,
          'X-Ozzy-Signature': await this.sign(body, ts),
        },
        body,
        signal: AbortSignal.timeout(this.cfg.timeoutMs),
      });
    } catch (err) {
      const name = (err as Error)?.name;
      throw new PosSubmissionError(name === 'TimeoutError' || name === 'AbortError' ? 'POS request timed out' : `POS network error: ${name}`, true);
    }

    const text = await res.text().catch(() => '');
    if (res.status >= 200 && res.status < 300) {
      let externalId: string | null = null;
      if (text) {
        try {
          const data = JSON.parse(text) as Record<string, unknown>;
          const candidate = data.external_id ?? data.id ?? data.order_id;
          if (typeof candidate === 'string' && candidate.length > 0 && candidate.length <= 128) externalId = candidate;
          else if (typeof candidate === 'number' && Number.isFinite(candidate)) externalId = String(candidate);
        } catch {
          // Non-JSON 2xx: the POS accepted the order but returned no usable id.
        }
      }
      return { externalId };
    }
    const retryable = res.status === 408 || res.status === 425 || res.status === 429 || res.status >= 500 || res.status < 200 || (res.status >= 300 && res.status < 400);
    throw new PosSubmissionError(`POS responded ${res.status}`, retryable);
  }
}
