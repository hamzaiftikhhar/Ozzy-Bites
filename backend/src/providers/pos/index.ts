import { posReady, type AppConfig } from '../../config';
import { GenericWebhookPosAdapter } from './generic-webhook';
import type { PosAdapter } from './interface';
import { MockPosAdapter, type MockPosBehavior } from './mock-pos';

let override: PosAdapter | null = null;
/** Test hook: inject an adapter. */
export function setPosAdapterOverride(a: PosAdapter | null) {
  override = a;
}

/** Returns null when POS delivery is disabled or misconfigured (orders are held, never faked). */
export function getPosAdapter(config: AppConfig): PosAdapter | null {
  if (!posReady(config)) return null;
  if (override) return override;
  if (config.pos.mode === 'mock') {
    if (config.isProduction) return null;
    return new MockPosAdapter(config.pos.mockBehavior as MockPosBehavior);
  }
  if (config.pos.mode === 'webhook') {
    return new GenericWebhookPosAdapter({
      url: config.pos.webhookUrl,
      secret: config.pos.webhookSecret,
      timeoutMs: config.pos.timeoutMs,
    });
  }
  return null;
}
