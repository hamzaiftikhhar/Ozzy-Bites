/**
 * Delivery / checkout rules for Ozzy Bites KRK.
 *
 * The LIVE values come from the API (store settings in D1, returned with GET /api/menu).
 * The constants below are the source for the backend seed (backend/scripts/build-seed.mjs)
 * and are no longer used for pricing in the browser.
 */
import type { ApiStore } from '@/lib/api';

export const DELIVERY_FEE = 99;
export const FREE_DELIVERY_MIN = 1500;
export const MIN_DELIVERY_ORDER = 400;

export const DELIVERY_AREAS = [
  'Kot Radha Kishan (city)',
  'Grand City',
  'Near Main Bazar',
  'Railway Road',
  'Kasur Road side',
  'Other (specify in address)',
] as const;

export const PAYMENT_OPTIONS = [
  {
    id: 'cash' as const,
    label: 'Cash on delivery / counter',
    hint: 'Pay when you receive your order',
  },
  {
    id: 'jazzcash' as const,
    label: 'JazzCash',
    hint: 'Pay on delivery — or transfer after we confirm on WhatsApp',
  },
  {
    id: 'easypaisa' as const,
    label: 'EasyPaisa',
    hint: 'Pay on delivery — or transfer after we confirm on WhatsApp',
  },
] as const;

export type CheckoutPayment = (typeof PAYMENT_OPTIONS)[number]['id'];

export const PAYMENT_LABELS: Record<string, string> = {
  cash: 'Cash',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
  card_on_delivery: 'Card on delivery',
};

const PAYMENT_HINTS: Record<string, { label: string; hint: string }> = {
  ...Object.fromEntries(PAYMENT_OPTIONS.map((p) => [p.id, { label: p.label, hint: p.hint }])),
  card_on_delivery: { label: 'Card on delivery', hint: 'Pay by card when your order arrives' },
};

/** Payment choices the store currently allows (all manual — no online card payment). */
export function paymentOptionsFor(store: ApiStore | null) {
  const ids = store?.payment_methods ?? [];
  return ids.map((id) => ({ id, ...(PAYMENT_HINTS[id] ?? { label: id, hint: '' }) }));
}

/** Estimate shown before submitting. The server's calculation is authoritative. */
export function estimateDeliveryFeeMinor(subtotalMinor: number, store: ApiStore | null, delivery: boolean): number {
  if (!delivery || !store) return 0;
  const threshold = store.delivery.free_delivery_threshold_minor;
  return threshold !== null && subtotalMinor >= threshold ? 0 : store.delivery.fee_minor;
}
