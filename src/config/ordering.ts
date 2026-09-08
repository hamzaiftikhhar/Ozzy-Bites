/** Delivery / checkout rules for Ozzy Bites KRK */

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

export function calcDeliveryFee(subtotal: number, fulfillment: 'delivery' | 'dinein'): number {
  if (fulfillment !== 'delivery') return 0;
  return subtotal >= FREE_DELIVERY_MIN ? 0 : DELIVERY_FEE;
}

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
