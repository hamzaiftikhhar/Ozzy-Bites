import type { MiddlewareHandler } from 'hono';
import { AppError } from '../utils/errors';
import type { AppBindings } from '../types';

const tooLarge = () => new AppError(413, 'payload_too_large', 'Request body is too large.');

/**
 * Request size limit. Rejects early on Content-Length, otherwise reads at most
 * `maxBytes` from the stream and buffers it (bodies here are small JSON documents).
 */
export function bodyLimit(maxBytes: number): MiddlewareHandler<AppBindings> {
  return async (c, next) => {
    const body = c.req.raw.body;
    if (!body) return next();
    const declared = c.req.header('Content-Length');
    if (declared !== undefined && Number(declared) > maxBytes) throw tooLarge();

    const reader = body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw tooLarge();
      }
      chunks.push(value);
    }
    const buf = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      buf.set(chunk, offset);
      offset += chunk.byteLength;
    }
    c.req.raw = new Request(c.req.raw, { body: buf });
    return next();
  };
}
