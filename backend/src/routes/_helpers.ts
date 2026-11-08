import type { Context } from 'hono';
import { badRequest } from '../utils/errors';
import type { AppBindings } from '../types';

export async function readJson(c: Context<AppBindings>): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw badRequest('Request body must be valid JSON.');
  }
}

export const noStore = (c: Context<AppBindings>) => c.header('Cache-Control', 'no-store');
