/**
 * Money helpers. Every amount is an integer number of minor units (e.g. paisa for PKR,
 * cents for USD). No floating point is ever used for arithmetic on money.
 */

/** ISO 4217 minor-unit exponents for currencies we are likely to see. */
const CURRENCY_SCALE: Record<string, number> = {
  PKR: 2,
  USD: 2,
  EUR: 2,
  GBP: 2,
  AED: 2,
  SAR: 2,
  INR: 2,
  JPY: 0,
  KWD: 3,
  BHD: 3,
  OMR: 3,
};

export function currencyScale(currency: string): number {
  const scale = CURRENCY_SCALE[currency.toUpperCase()];
  if (scale === undefined) throw new Error(`Unsupported currency ${currency}`);
  return scale;
}

export function assertMinor(value: number, label = 'amount'): number {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${label} must be a non-negative safe integer (got ${value})`);
  }
  return value;
}

export function addMinor(...values: number[]): number {
  let total = 0;
  for (const v of values) {
    assertMinor(v);
    total += v;
  }
  return assertMinor(total, 'sum');
}

export function multiplyMinor(unit: number, quantity: number): number {
  assertMinor(unit, 'unit');
  if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('quantity must be an integer');
  return assertMinor(unit * quantity, 'product');
}

/**
 * Percentage in basis points with banker-free "round half up" on integers.
 * e.g. applyBasisPoints(10000, 1600) === 1600 (16% of 100.00).
 */
export function applyBasisPoints(amount: number, bps: number): number {
  assertMinor(amount);
  assertMinor(bps, 'bps');
  // (amount * bps + 5000) / 10000 using integer math
  return Math.floor((amount * bps + 5000) / 10000);
}

/** Tax already included in a gross amount: gross - gross / (1 + rate). */
export function includedTax(gross: number, bps: number): number {
  assertMinor(gross);
  assertMinor(bps, 'bps');
  if (bps === 0) return 0;
  const net = Math.floor((gross * 10000 + Math.floor((10000 + bps) / 2)) / (10000 + bps));
  return gross - net;
}

/** Convert a major-unit decimal string ("610", "12.50") to minor units without floats. */
export function majorStringToMinor(value: string, currency: string): number {
  const scale = currencyScale(currency);
  const m = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!m) throw new Error(`Invalid amount "${value}"`);
  const frac = (m[2] ?? '').padEnd(scale, '0');
  if (frac.length > scale) throw new Error(`Too many decimals in "${value}" for ${currency}`);
  return assertMinor(Number.parseInt(m[1], 10) * 10 ** scale + (scale ? Number.parseInt(frac, 10) : 0));
}

export function formatMinor(amount: number, currency: string): string {
  const scale = currencyScale(currency);
  const major = Math.floor(amount / 10 ** scale);
  const frac = amount % 10 ** scale;
  return scale && frac ? `${major}.${String(frac).padStart(scale, '0')}` : String(major);
}
