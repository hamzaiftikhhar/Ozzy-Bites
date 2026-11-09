/**
 * POS ↔ website media bridge.
 *
 * Source of truth for images is LOCAL (we host photos). POS JSON usually has no
 * images — only stable numeric ids. When the Worker syncs POS catalog, look up
 * media with `resolvePosMedia({ posProductId })` or `resolvePosMedia({ posDealId })`.
 *
 * POS dumps captured from admin Network tab (Oct 2026). Junk / test SKUs are
 * marked `hide: true` so they never render on the site.
 */

export type PosMediaKind = 'product' | 'deal';

export type PosMediaEntry = {
  /** Public path under /public */
  image: string;
  /** Optional cleaned label for the website */
  displayName?: string;
  /** Website category lane (not always the same as POS categoryName) */
  lane?: string;
  /** Hide from storefront (test SKUs, zero-price junk) */
  hide?: boolean;
};

/** Category fallback when a POS id has no explicit image yet. */
export const POS_CATEGORY_FALLBACK: Record<string, string> = {
  Burgers: '/menu-food/burger.jpg',
  burgers: '/menu-food/burger.jpg',
  chicken: '/hero/wings.jpg',
  pizza: '/menu-food/pizza.jpg',
  fries: '/menu-food/regular-fries.jpg',
  'Cold Drink': '/menu-food/soft-drink-can.jpg',
  'Soft Drinks': '/menu-food/soft-drink-can.jpg',
  sweet: '/menu-food/icecream.jpg',
  Deals: '/hero/burger.jpg',
  deals: '/hero/burger.jpg',
};

const DEFAULT_IMAGE = '/menu-food/burger.jpg';

/** POS product.id → media */
export const POS_PRODUCT_MEDIA: Record<number, PosMediaEntry> = {
  // —— Burgers ——
  90: { image: '/menu-food/burger.jpg', displayName: 'Blaze', lane: 'Burgers' },
  117: { image: '/menu-food/sandwich.jpg', displayName: 'Blast Wrap', lane: 'Burgers' },
  149: { image: '/menu-food/burger.jpg', displayName: 'Ozzy Burger', lane: 'Burgers' },
  150: { image: '/menu-food/burger.jpg', displayName: 'Beef Burger Single Patty', lane: 'Burgers' },
  151: { image: '/menu-food/burger.jpg', displayName: 'Beef Burger Double Patty', lane: 'Burgers' },
  144: { image: '/menu-food/burger.jpg', displayName: 'Cheese Slice', lane: 'Burgers' },
  152: { image: '/menu-food/sandwich.jpg', displayName: 'Bun', lane: 'Burgers', hide: true },
  153: { image: '/menu-food/garlic-dip.jpg', displayName: 'Garlic Sauce', lane: 'Burgers' },
  134: { image: '/menu-food/burger.jpg', displayName: 'Khana', lane: 'Burgers', hide: true },

  // —— Chicken (POS category) ——
  2: { image: '/menu-food/burger.jpg', displayName: 'Chicken Spice', lane: 'Burgers' },
  3: { image: '/menu-food/burger.jpg', displayName: 'Patty Burger', lane: 'Burgers' },
  4: { image: '/menu-food/burger.jpg', displayName: 'Mighty Thunder', lane: 'Burgers' },
  5: { image: '/menu-food/sandwich.jpg', displayName: 'Arabic Roll', lane: 'Starters' },
  6: { image: '/hero/wings.jpg', displayName: 'Fried Chicken 1pc', lane: 'Broast' },
  7: { image: '/menu-food/injected-broast-hq.jpg', displayName: 'Fried Chicken 3pc', lane: 'Broast' },
  8: { image: '/menu-food/wings.jpg', displayName: 'Hot Wings 1pc', lane: 'Starters' },
  10: { image: '/hero/wings.jpg', displayName: 'Flaming Wings 1pc', lane: 'Starters' },
  12: { image: '/menu-food/sandwich.jpg', displayName: 'Ozzy Sandwich', lane: 'Starters' },
  13: { image: '/menu-food/calzone-chunks.jpg', displayName: 'Calzone Chunks', lane: 'Starters' },
  14: { image: '/menu-food/crunchy-chicken-pasta.jpg', displayName: 'Crunchy Chicken Pasta Half', lane: 'Cheesy & Crispy' },
  15: { image: '/menu-food/crunchy-chicken-pasta.jpg', displayName: 'Crunchy Chicken Pasta Full', lane: 'Cheesy & Crispy' },
  16: { image: '/menu-food/bbq-pasta.jpg', displayName: 'BBQ Pasta Half', lane: 'Cheesy & Crispy' },
  9: { image: DEFAULT_IMAGE, hide: true },
  11: { image: DEFAULT_IMAGE, hide: true },

  // —— Fries / sides (POS dumps many chicken items under fries) ——
  22: { image: '/menu-food/loaded-fries.jpg', displayName: 'Loaded Fries', lane: 'Cheesy & Crispy' },
  25: { image: '/menu-food/regular-fries.jpg', displayName: 'Fries Regular', lane: 'Cheesy & Crispy' },
  26: { image: '/menu-food/regular-fries.jpg', displayName: 'Fries Large', lane: 'Cheesy & Crispy' },
  27: { image: '/menu-food/regular-fries.jpg', displayName: 'Fries Family', lane: 'Cheesy & Crispy' },
  93: { image: '/menu-food/crispy-chicken-strips.jpg', displayName: 'Crispy Chicken Strips 4PCS', lane: 'Cheesy & Crispy' },
  94: { image: '/menu-food/crispy-chicken-strips.jpg', displayName: 'Crispy Chicken Strips 8PCS', lane: 'Cheesy & Crispy' },
  95: { image: '/menu-food/nuggets.jpg', displayName: 'Chicken Nuggets 5PCS', lane: 'Starters' },
  96: { image: '/menu-food/spin-roll.jpg', displayName: 'Spin Roll Behari', lane: 'Starters' },
  105: { image: '/hero/wings.jpg', displayName: 'Boneless Fish Quarter', lane: 'Broast' },
  131: { image: '/hero/wings.jpg', displayName: 'Boneless Fish Half', lane: 'Broast' },
  132: { image: '/hero/wings.jpg', displayName: 'Boneless Fish Full', lane: 'Broast' },
  143: { image: '/menu-food/nuggets.jpg', displayName: 'Arabic Nuggets', lane: 'Starters' },
  146: { image: '/menu-food/injected-broast-hq.jpg', displayName: 'Injected Broast Half', lane: 'Broast' },
  118: { image: DEFAULT_IMAGE, hide: true },
  119: { image: DEFAULT_IMAGE, hide: true },

  // —— Pizza ——
  31: { image: '/menu-food/pizza.jpg', displayName: 'Crown Crust Medium', lane: 'Signature Pizza' },
  32: { image: '/hero/pizza.jpg', displayName: 'Crown Crust Large', lane: 'Signature Pizza' },
  33: { image: '/hero/pizza.jpg', displayName: 'Crown Crust Party', lane: 'Signature Pizza' },
  34: { image: '/menu-food/pizza.jpg', displayName: 'Stuff Crust Medium', lane: 'Signature Pizza' },
  35: { image: '/hero/pizza.jpg', displayName: 'Stuff Crust Large', lane: 'Signature Pizza' },
  36: { image: '/hero/pizza.jpg', displayName: 'Stuff Crust Party', lane: 'Signature Pizza' },
  39: { image: '/menu-food/pizza.jpg', displayName: 'Grill Bite Medium', lane: 'Signature Pizza' },
  40: { image: '/hero/pizza.jpg', displayName: 'Grill Bite Large', lane: 'Signature Pizza' },
  41: { image: '/hero/pizza.jpg', displayName: 'Grill Bite Party', lane: 'Signature Pizza' },
  46: { image: '/menu-food/pizza.jpg', displayName: 'Pepperoni Lover Small', lane: 'Legendere Pizza' },
  47: { image: '/menu-food/pizza.jpg', displayName: 'Pepperoni Lover Medium', lane: 'Legendere Pizza' },
  48: { image: '/hero/pizza.jpg', displayName: 'Pepperoni Lover Large', lane: 'Legendere Pizza' },
  49: { image: '/hero/pizza.jpg', displayName: 'Pepperoni Lover Party', lane: 'Legendere Pizza' },
  37: { image: DEFAULT_IMAGE, hide: true },
  38: { image: DEFAULT_IMAGE, hide: true },

  // —— Cold drinks ——
  97: { image: '/menu-food/soft-drink-15l.jpg', displayName: 'Coke 1.5L', lane: 'Soft Drinks' },
  98: { image: '/menu-food/soft-drink-15l.jpg', displayName: 'Sprite 1.5L', lane: 'Soft Drinks' },
  99: { image: '/menu-food/water-bottle.jpg', displayName: 'Water 1.5L', lane: 'Soft Drinks' },
  100: { image: '/menu-food/water-bottle.jpg', displayName: 'Water 500ml', lane: 'Soft Drinks' },
  109: { image: '/menu-food/soft-drink-can.jpg', displayName: 'Coke 250ml', lane: 'Soft Drinks' },
  110: { image: '/menu-food/lemon-lime-soda.jpg', displayName: 'Sprite 250ml', lane: 'Soft Drinks' },
  111: { image: '/menu-food/soft-drink-can.jpg', displayName: 'Coke 350ml', lane: 'Soft Drinks' },
  112: { image: '/menu-food/lemon-lime-soda.jpg', displayName: 'Sprite 350ml', lane: 'Soft Drinks' },
  113: { image: '/menu-food/soft-drink-can.jpg', displayName: 'Coke 500ml', lane: 'Soft Drinks' },
  114: { image: '/menu-food/lemon-lime-soda.jpg', displayName: 'Sprite 500ml', lane: 'Soft Drinks' },
  135: { image: '/menu-food/citrus-soda.jpg', displayName: 'Dew 250ml', lane: 'Soft Drinks' },
  136: { image: '/menu-food/citrus-soda.jpg', displayName: 'Dew 500ml', lane: 'Soft Drinks' },
  137: { image: '/menu-food/citrus-soda.jpg', displayName: 'Dew 345ml', lane: 'Soft Drinks' },
  138: { image: '/menu-food/energy-drink.jpg', displayName: 'Sting 250ml', lane: 'Soft Drinks' },
  139: { image: '/menu-food/lemon-lime-soda.jpg', displayName: 'Sprite 500ml', lane: 'Soft Drinks' },

  // —— Sweets ——
  160: { image: '/menu-food/icecream.jpg', displayName: 'Ice Cream Single', lane: 'Ice Cream' },
  161: { image: '/menu-food/icecream.jpg', displayName: 'Ice Cream Double', lane: 'Ice Cream' },
};

/** POS deal.id → media (use hero product photo for the bundle) */
export const POS_DEAL_MEDIA: Record<number, PosMediaEntry> = {
  1: { image: '/menu-food/wings.jpg', displayName: 'Hot Wings 5pcs', lane: 'Deals' },
  2: { image: '/Menu_Images/chicken-wings.jpg', displayName: 'Hot Wings 10pcs', lane: 'Deals' },
  3: { image: '/menu-food/ozzy-platter.jpg', displayName: 'Special Roasted Platter', lane: 'Platter' },
  4: { image: '/menu-food/ozzy-platter.jpg', displayName: 'Ozzy Platter', lane: 'Platter' },
  5: { image: '/menu-food/deal-1.jpg', displayName: 'Deal 1', lane: 'Deals' },
  6: { image: '/menu-food/deal-2.jpg', displayName: 'Deal 2', lane: 'Deals' },
  7: { image: '/menu-food/deal-3.jpg', displayName: 'Deal 3', lane: 'Deals' },
  8: { image: '/menu-food/deal-4.jpg', displayName: 'Deal 4', lane: 'Deals' },
  9: { image: '/menu-food/deal-5.jpg', displayName: 'Deal 5', lane: 'Deals' },
  10: { image: '/menu-food/deal-6.jpg', displayName: 'Deal 6', lane: 'Deals' },
  11: { image: '/hero/wings.jpg', displayName: 'Flaming Wings 10pcs', lane: 'Deals' },
  12: { image: '/menu-food/wings.jpg', displayName: 'Flaming Wings 5pcs', lane: 'Deals' },
};

/**
 * Direct website menu_item.id → media (wins over POS bridge when set).
 * Use for curated storefront photos that don’t match a POS SKU photo yet.
 */
export const WEBSITE_ITEM_MEDIA: Record<number, PosMediaEntry> = {
  // Curated from printed Ozzy Bites menu photos (HQ regenerations of menu thumbs)
  1: { image: '/menu-food/ozzy-sandwich.jpg', displayName: 'Ozzy Sandwich' },
  2: { image: '/menu-food/calzone-chunks.jpg', displayName: 'Calzone Chunks' },
  3: { image: '/menu-food/hot-wings.jpg', displayName: 'Hot Wings' },
  4: { image: '/menu-food/flaming-wings.jpg', displayName: 'Flaming Wings' },
  5: { image: '/menu-food/arabic-roll.jpg', displayName: 'Arabic Roll' },
  6: { image: '/menu-food/injected-broast-hq.jpg', displayName: 'Fried Chicken' },
  7: { image: '/menu-food/spin-roll.jpg', displayName: 'Spin Roll' },
  8: { image: '/menu-food/arabian-nuggets.jpg', displayName: 'Hot Shots' },
  9: { image: '/menu-food/arabian-nuggets.jpg', displayName: 'Chicken Nuggets' },
  10: { image: '/menu-food/arabian-nuggets.jpg', displayName: 'Arabian Nuggets' },
  24: { image: '/menu-food/ozzy-special-burger.jpg', displayName: 'Ozzy Special Burger' },
  30: { image: '/menu-food/ozzy-platter.jpg', displayName: 'Special Platter 1' },
  31: { image: '/menu-food/ozzy-platter.jpg', displayName: 'Ozzy Platter' },
  40: { image: '/menu-food/crown-crust-pizza.jpg', displayName: 'Crown Crust' },
  66: { image: '/menu-food/pizza.jpg', displayName: 'Extra Topping', hide: true },
  70: { image: '/menu-food/ozzy-square-pizza.jpg', displayName: 'Ozzy Square' },
  71: { image: '/menu-food/ozzy-square-pizza.jpg', displayName: 'Ozzy Slice' },
  80: { image: '/menu-food/crispy-chicken-strips.jpg', displayName: 'Crispy Chicken Strip' },
  81: { image: '/menu-food/crunchy-chicken-pasta.jpg', displayName: 'Crunchy Chicken Pasta' },
  82: { image: '/menu-food/bbq-pasta.jpg', displayName: 'BBQ Pasta' },
  85: { image: '/menu-food/loaded-fries.jpg', displayName: 'Loaded Fries' },
  86: { image: '/menu-food/regular-fries.jpg', displayName: 'Regular Fries' },
  90: { image: '/menu-food/soft-drinks-lineup.jpg', displayName: 'Soft Drink Regular' },
  91: { image: '/menu-food/lemon-lime-soda.jpg', displayName: 'Soft Drink 350ml' },
  92: { image: '/menu-food/soft-drink-can.jpg', displayName: 'Soft Drink Can' },
  93: { image: '/menu-food/soft-drink-can.jpg', displayName: 'Soft Drink 500ml' },
  94: { image: '/menu-food/soft-drink-15l.jpg', displayName: 'Soft Drink 1.5 Liter' },
  95: { image: '/menu-food/energy-drink.jpg', displayName: 'Sting' },
  96: { image: '/menu-food/water-bottle.jpg', displayName: 'Small Water' },
  97: { image: '/menu-food/water-bottle.jpg', displayName: 'Large Water' },
  98: { image: '/menu-food/mint-margarita.jpg', displayName: 'Mint Margarita' },
  110: { image: '/menu-food/injected-broast-hq.jpg', displayName: 'Ozzy Injected Broast' },
  111: { image: '/menu-food/garlic-dip.jpg', displayName: 'Garlic Dip' },
  112: { image: '/menu-food/fiery-dip.jpg', displayName: 'Fiery Dip' },
  120: { image: '/menu-food/ice-cream-jumbo.jpg', displayName: 'Ice Cream' },
  // Deals — match printed combo photos
  101: { image: '/menu-food/deal-1.jpg', displayName: 'Deal 1' },
  102: { image: '/menu-food/deal-2.jpg', displayName: 'Deal 2' },
  103: { image: '/menu-food/deal-3.jpg', displayName: 'Deal 3' },
  104: { image: '/menu-food/deal-4.jpg', displayName: 'Deal 4' },
  105: { image: '/menu-food/deal-5.jpg', displayName: 'Deal 5' },
  106: { image: '/menu-food/deal-6.jpg', displayName: 'Deal 6' },
};

/**
 * Bridge: current website menu_item.id → POS id.
 * Lets today’s seed keep working while we migrate to POS-native ids.
 */
export const WEBSITE_TO_POS: Record<number, { kind: PosMediaKind; posId: number }> = {
  101: { kind: 'deal', posId: 5 },
  102: { kind: 'deal', posId: 6 },
  103: { kind: 'deal', posId: 7 },
  104: { kind: 'deal', posId: 8 },
  105: { kind: 'deal', posId: 9 },
  106: { kind: 'deal', posId: 10 },
  30: { kind: 'deal', posId: 3 },
  31: { kind: 'deal', posId: 4 },
  3: { kind: 'deal', posId: 1 },
  4: { kind: 'deal', posId: 12 },
  22: { kind: 'product', posId: 90 },
  24: { kind: 'product', posId: 149 },
  23: { kind: 'product', posId: 4 },
  20: { kind: 'product', posId: 3 },
  21: { kind: 'product', posId: 2 },
  25: { kind: 'product', posId: 144 },
  1: { kind: 'product', posId: 12 },
  2: { kind: 'product', posId: 13 },
  5: { kind: 'product', posId: 5 },
  6: { kind: 'product', posId: 6 },
  7: { kind: 'product', posId: 96 },
  9: { kind: 'product', posId: 95 },
  10: { kind: 'product', posId: 143 },
  40: { kind: 'product', posId: 31 },
  41: { kind: 'product', posId: 34 },
  43: { kind: 'product', posId: 39 },
  80: { kind: 'product', posId: 93 },
  85: { kind: 'product', posId: 22 },
  86: { kind: 'product', posId: 25 },
  110: { kind: 'product', posId: 146 },
  111: { kind: 'product', posId: 153 },
  120: { kind: 'product', posId: 160 },
};

export function resolvePosMedia(input: {
  posProductId?: number | null;
  posDealId?: number | null;
  websiteMenuItemId?: number | null;
  categoryName?: string | null;
  fallbackImage?: string | null;
}): { image: string; displayName?: string; lane?: string; hide: boolean; posId?: number; kind?: PosMediaKind } {
  let kind: PosMediaKind | undefined;
  let posId: number | undefined;
  let entry: PosMediaEntry | undefined;

  if (input.websiteMenuItemId != null && WEBSITE_ITEM_MEDIA[input.websiteMenuItemId]) {
    entry = WEBSITE_ITEM_MEDIA[input.websiteMenuItemId];
  } else if (input.posDealId != null && POS_DEAL_MEDIA[input.posDealId]) {
    kind = 'deal';
    posId = input.posDealId;
    entry = POS_DEAL_MEDIA[posId];
  } else if (input.posProductId != null && POS_PRODUCT_MEDIA[input.posProductId]) {
    kind = 'product';
    posId = input.posProductId;
    entry = POS_PRODUCT_MEDIA[posId];
  } else if (input.websiteMenuItemId != null && WEBSITE_TO_POS[input.websiteMenuItemId]) {
    const bridge = WEBSITE_TO_POS[input.websiteMenuItemId];
    kind = bridge.kind;
    posId = bridge.posId;
    entry = kind === 'deal' ? POS_DEAL_MEDIA[posId] : POS_PRODUCT_MEDIA[posId];
  }

  if (entry?.hide) {
    return { image: entry.image, displayName: entry.displayName, lane: entry.lane, hide: true, posId, kind };
  }

  if (entry) {
    return { image: entry.image, displayName: entry.displayName, lane: entry.lane, hide: false, posId, kind };
  }

  const cat = input.categoryName?.trim() || '';
  const byCat = cat ? POS_CATEGORY_FALLBACK[cat] : undefined;
  return {
    image: input.fallbackImage || byCat || DEFAULT_IMAGE,
    hide: false,
  };
}

/** True for obvious POS junk that should never hit the storefront. */
export function isPosJunkName(name: string): boolean {
  const n = name.trim();
  if (!n) return true;
  if (/^[0P.]+$/i.test(n)) return true;
  if (/^\d+$/.test(n)) return true;
  if (n.length < 2) return true;
  return false;
}
