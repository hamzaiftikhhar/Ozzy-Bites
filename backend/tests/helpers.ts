import { createExecutionContext, env, waitOnExecutionContext } from 'cloudflare:test';
import { app } from '../src/index';
import type { Env, PosQueueMessage } from '../src/env';

export const ORIGIN = 'http://localhost:3000';
export const ADMIN = 'test-admin-token-0123456789abcdefghijklmnop';

export interface FakeQueue {
  sent: PosQueueMessage[];
  failNext: boolean;
  send(body: PosQueueMessage): Promise<void>;
  sendBatch(): Promise<void>;
}

export function fakeQueue(): FakeQueue {
  const q: FakeQueue = {
    sent: [],
    failNext: false,
    async send(body) {
      if (q.failNext) {
        q.failNext = false;
        throw new Error('queue unavailable');
      }
      q.sent.push(body);
    },
    async sendBatch() {},
  };
  return q;
}

/** A fresh env object (config is cached per env object, so overrides take effect). */
export function makeEnv(over: Partial<Record<keyof Env, unknown>> = {}): Env {
  return { ...env, POS_QUEUE: fakeQueue(), ...over } as unknown as Env;
}

export async function call(e: Env, path: string, init: RequestInit = {}): Promise<Response> {
  const ctx = createExecutionContext();
  const res = await app.fetch(new Request(`http://localhost:8787${path}`, init), e, ctx);
  await waitOnExecutionContext(ctx);
  return res;
}

/** Browser-like client: keeps the session cookie and sends Origin + JSON headers. */
export class Client {
  cookie = '';
  constructor(
    public e: Env = makeEnv(),
    public origin: string = ORIGIN,
  ) {}

  async req(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { Origin: this.origin, ...headers };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (this.cookie) h.Cookie = this.cookie;
    const res = await call(this.e, path, {
      method,
      headers: h,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const setCookie = res.headers.get('Set-Cookie');
    if (setCookie) {
      const m = /ozb_session=([^;]*)/.exec(setCookie);
      if (m) this.cookie = m[1] && !/Max-Age=0/i.test(setCookie) ? `ozb_session=${m[1]}` : '';
    }
    return res;
  }

  async json<T = any>(method: string, path: string, body?: unknown, headers?: Record<string, string>) {
    const res = await this.req(method, path, body, headers);
    const data = (await res.json().catch(() => null)) as T;
    return { status: res.status, data, headers: res.headers };
  }

  async login(phone = '03001234567') {
    const r = await this.json('POST', '/api/auth/otp/request', { phone_number: phone });
    if (r.status !== 200) throw new Error(`otp request failed ${r.status} ${JSON.stringify(r.data)}`);
    const v = await this.json('POST', '/api/auth/otp/verify', { phone_number: phone, otp: r.data.dev_otp });
    if (v.status !== 200) throw new Error(`verify failed ${v.status} ${JSON.stringify(v.data)}`);
    return v.data.customer as { id: string; phone_number: string };
  }
}

export async function adminCall(e: Env, method: string, path: string, body?: unknown) {
  const res = await call(e, path, {
    method,
    headers: { Authorization: `Bearer ${ADMIN}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, data: (await res.json().catch(() => null)) as any };
}

/** Sizes of Broast (item 110) from the seeded menu. */
export async function optionId(itemId: number, name: string): Promise<number> {
  const row = await env.DB.prepare('SELECT id FROM menu_item_options WHERE item_id = ? AND option_name = ?')
    .bind(itemId, name)
    .first<{ id: number }>();
  if (!row) throw new Error(`option ${itemId}/${name} not found`);
  return row.id;
}

let keyCounter = 0;
export const idemKey = () => `test-key-${Date.now()}-${++keyCounter}`;
