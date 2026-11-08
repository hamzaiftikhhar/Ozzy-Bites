import type { CartItem } from '@/context/CartContext';
import type { MenuItem } from '@/data/menuData';
import type { CartIssue, OrderLineInput } from '@/lib/api';

/**
 * Turn local cart lines into API order lines. Lines saved before the API existed only
 * have an id like "110-Half"; they are resolved against the current menu.
 */
export function toOrderLines(
  items: CartItem[],
  findItem: (id: number) => MenuItem | undefined,
  scale = 2,
): { lines: OrderLineInput[]; lineToCartId: string[]; unresolved: CartItem[] } {
  const lines: OrderLineInput[] = [];
  const lineToCartId: string[] = [];
  const unresolved: CartItem[] = [];
  for (const ci of items) {
    let menuItemId = ci.menuItemId;
    let optionIds = ci.optionIds;
    if (menuItemId === undefined) {
      const m = /^(\d+)(?:-(.+))?$/.exec(ci.id);
      const menuItem = m ? findItem(Number(m[1])) : undefined;
      if (!m || !menuItem) {
        unresolved.push(ci);
        continue;
      }
      menuItemId = menuItem.id;
      if (m[2]) {
        const variant = menuItem.variants?.find((v) => v.label === m[2]);
        if (!variant?.optionId) {
          unresolved.push(ci);
          continue;
        }
        optionIds = [variant.optionId];
      } else {
        optionIds = [];
      }
    }
    lines.push({
      menu_item_id: menuItemId,
      quantity: ci.quantity,
      selected_options: optionIds ?? [],
      // What the customer saw — the server compares this to detect price changes.
      expected_unit_price_minor: ci.unitPriceMinor ?? Math.round(ci.price * 10 ** scale),
    });
    lineToCartId.push(ci.id);
  }
  return { lines, lineToCartId, unresolved };
}

/** Apply the server's cart_changed answer: drop unavailable lines, adopt current prices. */
export function applyCartIssues(items: CartItem[], issues: CartIssue[], lineToCartId: string[], scale = 2): CartItem[] {
  const remove = new Set<string>();
  const prices = new Map<string, number>();
  for (const issue of issues) {
    const id = lineToCartId[issue.index];
    if (!id) continue;
    if (issue.type === 'unavailable' || issue.type === 'invalid_option') remove.add(id);
    if (issue.type === 'price_changed' && issue.current_unit_price_minor !== undefined) {
      prices.set(id, issue.current_unit_price_minor);
    }
  }
  return items
    .filter((i) => !remove.has(i.id))
    .map((i) => {
      const minor = prices.get(i.id);
      return minor === undefined ? i : { ...i, unitPriceMinor: minor, price: minor / 10 ** scale };
    });
}
