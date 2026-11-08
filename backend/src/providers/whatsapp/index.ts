import type { AppConfig } from '../../config';
import { serviceUnavailable } from '../../utils/errors';
import type { WhatsAppProvider } from './interface';
import { MetaWhatsAppProvider } from './meta-whatsapp';
import { MockWhatsAppProvider } from './mock-whatsapp';

let override: WhatsAppProvider | null = null;
/** Test hook: inject a provider (e.g. a failing one). */
export function setWhatsAppProviderOverride(p: WhatsAppProvider | null) {
  override = p;
}

/**
 * Fails closed: when the configured provider is unusable (missing credentials, mock in
 * production, unknown provider) authentication is unavailable — it is never bypassed.
 */
export function getWhatsAppProvider(config: AppConfig): WhatsAppProvider {
  if (config.errors.auth.length > 0) {
    throw serviceUnavailable('auth_unavailable', 'Phone verification is temporarily unavailable.');
  }
  if (override) return override;
  if (config.whatsapp.provider === 'mock') {
    if (config.isProduction) throw serviceUnavailable('auth_unavailable', 'Phone verification is temporarily unavailable.');
    return new MockWhatsAppProvider();
  }
  return new MetaWhatsAppProvider(config.whatsapp);
}
