import type { Db } from '../database/connection';
import { bool, parseJson, stmt } from '../database/connection';
import { menuRepo, settingsRepo, type OptionRow, type SettingsRow } from '../database/repositories/menu';
import { currencyScale } from '../utils/money';
import { isWithinOpeningHours, type OpeningHours } from '../utils/time';
import type { MenuImport, SettingsUpdate } from '../validation/menu';

export interface PublicStore {
  name: string;
  currency: string;
  currency_scale: number;
  timezone: string;
  store_open: boolean;
  closed_message: string | null;
  opening_hours: OpeningHours | null;
  fulfillment: { delivery: boolean; pickup: boolean; dine_in: boolean };
  delivery: {
    fee_minor: number;
    minimum_order_minor: number;
    free_delivery_threshold_minor: number | null;
    areas: string[];
  };
  tax: { rate_bps: number; prices_include_tax: boolean };
  payment_methods: string[];
  max_item_quantity: number;
  max_order_lines: number;
}

export interface PublicOptionGroup {
  group: string;
  required: boolean;
  choices: { id: number; name: string; price_delta_minor: number }[];
}

export interface PublicMenuItem {
  id: number;
  category_id: string;
  name: string;
  description: string;
  price_minor: number;
  image_url: string | null;
  available: boolean;
  is_vegetarian: boolean;
  is_spicy: boolean;
  options: PublicOptionGroup[];
}

export interface PublicMenu {
  version: number;
  /** Opaque cache revision (version + settings timestamp). */
  revision: string;
  currency: string;
  currency_scale: number;
  store: PublicStore;
  categories: { id: string; name: string; description: string | null; items: PublicMenuItem[] }[];
}

export function storeView(s: SettingsRow): PublicStore {
  return {
    name: s.store_name,
    currency: s.currency,
    currency_scale: currencyScale(s.currency),
    timezone: s.timezone,
    store_open: bool(s.store_open),
    closed_message: s.closed_message,
    opening_hours: parseJson<OpeningHours | null>(s.opening_hours, null),
    fulfillment: { delivery: bool(s.delivery_enabled), pickup: bool(s.pickup_enabled), dine_in: bool(s.dine_in_enabled) },
    delivery: {
      fee_minor: s.delivery_fee_minor,
      minimum_order_minor: s.delivery_minimum_order_minor,
      free_delivery_threshold_minor: s.free_delivery_threshold_minor,
      areas: parseJson<string[]>(s.delivery_areas, []),
    },
    tax: { rate_bps: s.tax_rate_bps, prices_include_tax: bool(s.prices_include_tax) },
    payment_methods: parseJson<string[]>(s.payment_methods, []),
    max_item_quantity: s.max_item_quantity,
    max_order_lines: s.max_order_lines,
  };
}

export function isStoreOpenNow(store: PublicStore, at = Date.now()): boolean {
  return store.store_open && isWithinOpeningHours(store.opening_hours, store.timezone, at);
}

export function groupOptions(options: OptionRow[]): PublicOptionGroup[] {
  const groups = new Map<string, PublicOptionGroup>();
  for (const o of options) {
    if (!bool(o.is_active)) continue;
    let g = groups.get(o.option_group);
    if (!g) {
      g = { group: o.option_group, required: false, choices: [] };
      groups.set(o.option_group, g);
    }
    if (bool(o.is_required)) g.required = true;
    g.choices.push({ id: o.id, name: o.option_name, price_delta_minor: o.price_delta_minor });
  }
  return [...groups.values()];
}

export async function buildMenu(db: Db): Promise<PublicMenu | null> {
  stats.builds++;
  const settings = await settingsRepo.get(db);
  if (!settings) return null;
  const { categories, items, options } = await menuRepo.loadActive(db);
  const optionsByItem = new Map<number, OptionRow[]>();
  for (const o of options) {
    const list = optionsByItem.get(o.item_id) ?? [];
    list.push(o);
    optionsByItem.set(o.item_id, list);
  }
  const store = storeView(settings);
  return {
    version: settings.menu_version,
    revision: `${settings.menu_version}-${settings.updated_at}`,
    currency: settings.currency,
    currency_scale: store.currency_scale,
    store,
    categories: categories
      .map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        items: items
          .filter((i) => i.category_id === c.id)
          .map((i) => ({
            id: i.id,
            category_id: i.category_id,
            name: i.name,
            description: i.description,
            price_minor: i.price_minor,
            image_url: i.image_url,
            available: bool(i.is_available),
            is_vegetarian: bool(i.is_vegetarian),
            is_spicy: bool(i.is_spicy),
            options: groupOptions(optionsByItem.get(i.id) ?? []),
          })),
      }))
      .filter((c) => c.items.length > 0),
  };
}

// ---------------------------------------------------------------------------
// Caching: (1) per-isolate memory for MEMORY_TTL_MS, (2) Cache API entry addressed by
// menu_version (immutable — a new version is a new key), (3) D1 as source of truth.
// A version read is one single-row query; a full build happens once per version per
// data-centre. Browsers additionally cache the HTTP response for 60 s.
// ---------------------------------------------------------------------------
export const MEMORY_TTL_MS = 60_000;
export const stats = { builds: 0, versionReads: 0 };
let memory: { menu: PublicMenu; checkedAt: number } | null = null;

export function resetMenuMemoryCache() {
  memory = null;
}

const cacheKey = (revision: string) => `https://menu-cache.ozzy.internal/menu/${revision}`;

async function cacheApi(): Promise<Cache | null> {
  try {
    return typeof caches !== 'undefined' ? caches.default : null;
  } catch {
    return null;
  }
}

export async function getMenu(db: Db, at = Date.now()): Promise<PublicMenu | null> {
  if (memory && at - memory.checkedAt < MEMORY_TTL_MS) return memory.menu;

  stats.versionReads++;
  const revision = await settingsRepo.revision(db);
  if (revision === null) return null;
  if (memory && memory.menu.revision === revision) {
    memory.checkedAt = at;
    return memory.menu;
  }

  const cache = await cacheApi();
  if (cache) {
    const hit = await cache.match(cacheKey(revision));
    if (hit) {
      const menu = (await hit.json()) as PublicMenu;
      memory = { menu, checkedAt: at };
      return menu;
    }
  }

  const menu = await buildMenu(db);
  if (!menu) return null;
  memory = { menu, checkedAt: at };
  if (cache) {
    await cache.put(
      cacheKey(menu.revision),
      new Response(JSON.stringify(menu), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=86400' },
      }),
    );
  }
  return menu;
}

// ---------------------------------------------------------------------------
// Admin: import & settings
// ---------------------------------------------------------------------------
export async function importMenu(db: Db, data: MenuImport, at = Date.now()) {
  const settings = await settingsRepo.get(db);
  if (!settings) throw new Error('store_settings row missing — run the seed first');
  const currency = settings.currency;
  const statements: D1PreparedStatement[] = [];

  if (data.deactivate_missing) {
    statements.push(stmt(db, 'UPDATE menu_categories SET is_active = 0, updated_at = ?', at));
    statements.push(stmt(db, 'UPDATE menu_items SET is_active = 0, updated_at = ?', at));
    statements.push(stmt(db, 'UPDATE menu_item_options SET is_active = 0'));
  }
  for (const c of data.categories) {
    statements.push(
      stmt(
        db,
        `INSERT INTO menu_categories (id, name, description, display_order, is_active, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description,
           display_order = excluded.display_order, is_active = excluded.is_active, updated_at = excluded.updated_at`,
        c.id, c.name, c.description ?? null, c.display_order, c.is_active ? 1 : 0, at,
      ),
    );
  }
  for (const i of data.items) {
    statements.push(
      stmt(
        db,
        `INSERT INTO menu_items (id, category_id, name, description, price_minor, currency, image_url, is_available,
           is_active, is_vegetarian, is_spicy, display_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET category_id = excluded.category_id, name = excluded.name,
           description = excluded.description, price_minor = excluded.price_minor, currency = excluded.currency,
           image_url = excluded.image_url, is_available = excluded.is_available, is_active = excluded.is_active,
           is_vegetarian = excluded.is_vegetarian, is_spicy = excluded.is_spicy,
           display_order = excluded.display_order, updated_at = excluded.updated_at`,
        i.id, i.category_id, i.name, i.description, i.price_minor, currency, i.image_url ?? null,
        i.is_available ? 1 : 0, i.is_active ? 1 : 0, i.is_vegetarian ? 1 : 0, i.is_spicy ? 1 : 0,
        i.display_order, at, at,
      ),
    );
    for (const o of i.options) {
      statements.push(
        stmt(
          db,
          `INSERT INTO menu_item_options (item_id, option_group, option_name, price_delta_minor, is_required, is_active, display_order)
           VALUES (?, ?, ?, ?, ?, 1, ?)
           ON CONFLICT(item_id, option_group, option_name) DO UPDATE SET price_delta_minor = excluded.price_delta_minor,
             is_required = excluded.is_required, is_active = 1, display_order = excluded.display_order`,
          i.id, o.group, o.name, o.price_delta_minor, o.is_required ? 1 : 0, o.display_order,
        ),
      );
    }
  }
  statements.push(settingsRepo.bumpVersionStmt(db, at));
  await db.batch(statements); // one transaction: all-or-nothing
  resetMenuMemoryCache();
  return { categories: data.categories.length, items: data.items.length, version: settings.menu_version + 1 };
}

const SETTINGS_COLUMNS: Record<keyof SettingsUpdate, (v: never) => unknown> = {
  store_name: (v: string) => v,
  store_open: (v: boolean) => (v ? 1 : 0),
  closed_message: (v: string | null) => v,
  opening_hours: (v: unknown) => (v === null ? null : JSON.stringify(v)),
  delivery_enabled: (v: boolean) => (v ? 1 : 0),
  pickup_enabled: (v: boolean) => (v ? 1 : 0),
  dine_in_enabled: (v: boolean) => (v ? 1 : 0),
  delivery_minimum_order_minor: (v: number) => v,
  delivery_fee_minor: (v: number) => v,
  free_delivery_threshold_minor: (v: number | null) => v,
  delivery_areas: (v: string[]) => JSON.stringify(v),
  tax_rate_bps: (v: number) => v,
  prices_include_tax: (v: boolean) => (v ? 1 : 0),
  payment_methods: (v: string[]) => JSON.stringify(v),
  max_item_quantity: (v: number) => v,
  max_order_lines: (v: number) => v,
};

export async function updateSettings(db: Db, update: SettingsUpdate, at = Date.now()) {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(update)) {
    const toDb = SETTINGS_COLUMNS[key as keyof SettingsUpdate];
    if (!toDb || value === undefined) continue;
    sets.push(`${key} = ?`); // column names come from the fixed whitelist above
    values.push(toDb(value as never));
  }
  if (sets.length === 0) return settingsRepo.get(db);
  await db
    .prepare(`UPDATE store_settings SET ${sets.join(', ')}, menu_version = menu_version + 1, updated_at = ? WHERE id = 1`)
    .bind(...values, at)
    .run();
  resetMenuMemoryCache();
  return settingsRepo.get(db);
}
