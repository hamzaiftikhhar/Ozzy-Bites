/**
 * Environment tweaks for running the Cloudflare toolchain on this repo's dev machines.
 * - Cloudflare's CLIs refuse to start on macOS < 13.5, although the pinned workerd build
 *   (1.20260114) runs fine on macOS 12. They skip that check when CI is set, so CI is set
 *   ONLY on macOS < 13.5. No effect on Linux or newer macOS.
 * - The wrangler banner's npm update check can stall for minutes on slow networks.
 */
import { release } from 'node:os';

export function compatEnv(base = process.env) {
  const env = {
    ...base,
    WRANGLER_SEND_METRICS: base.WRANGLER_SEND_METRICS ?? 'false',
    WRANGLER_HIDE_BANNER: base.WRANGLER_HIDE_BANNER ?? 'true',
  };
  if (process.platform === 'darwin') {
    // Darwin 22.6 = macOS 13.5
    const [major, minor] = release().split('.').map(Number);
    if (major < 22 || (major === 22 && minor < 6)) env.CI = env.CI ?? '1';
  }
  return env;
}
