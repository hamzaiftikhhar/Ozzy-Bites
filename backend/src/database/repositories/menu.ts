import { all, first, placeholders, stmt, type Db } from '../connection';

export interface CategoryRow {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: number;
  updated_at: number;
}

export interface MenuItemRow {
  id: number;
  category_id: string;
  name: string;
  description: string;
  price_minor: number;
  currency: string;
  image_url: string | null;
  is_available: number;
  is_active: number;
  is_vegetarian: number;
  is_spicy: number;
  display_order: number;
  created_at: number;
  updated_at: number;
}

export interface OptionRow {
  id: number;
  item_id: number;
  option_group: string;
  option_name: string;
  price_delta_minor: number;
  is_required: number;
  is_active: number;
  display_order: number;
}

export interface SettingsRow {
  id: 1;
  store_name: string;
  currency: string;
  timezone: string;
  store_open: number;
  closed_message: string | null;
  opening_hours: string | null;
  delivery_enabled: number;
  pickup_enabled: number;
  dine_in_enabled: number;
  delivery_minimum_order_minor: number;
  delivery_fee_minor: number;
  free_delivery_threshold_minor: number | null;
  delivery_areas: string;
  tax_rate_bps: number;
  prices_include_tax: number;
  payment_methods: string;
  max_item_quantity: number;
  max_order_lines: number;
  menu_version: number;
  updated_at: number;
}

export const settingsRepo = {
  get(db: Db) {
    return first<SettingsRow>(db, 'SELECT * FROM store_settings WHERE id = 1');
  },
  /** Cache revision: version + last-change time (survives a restore that reuses a version). */
  async revision(db: Db): Promise<string | null> {
    const r = await first<{ menu_version: number; updated_at: number }>(
      db,
      'SELECT menu_version, updated_at FROM store_settings WHERE id = 1',
    );
    return r ? `${r.menu_version}-${r.updated_at}` : null;
  },
  bumpVersionStmt(db: Db, at: number) {
    return stmt(db, 'UPDATE store_settings SET menu_version = menu_version + 1, updated_at = ? WHERE id = 1', at);
  },
};

export const menuRepo = {
  /** Full active menu in 3 queries, one round trip. */
  async loadActive(db: Db) {
    const [cats, items, opts] = await db.batch([
      db.prepare('SELECT * FROM menu_categories WHERE is_active = 1 ORDER BY display_order, name'),
      db.prepare(
        `SELECT i.* FROM menu_items i JOIN menu_categories c ON c.id = i.category_id
         WHERE i.is_active = 1 AND c.is_active = 1 ORDER BY i.display_order, i.id`,
      ),
      db.prepare(
        `SELECT o.* FROM menu_item_options o JOIN menu_items i ON i.id = o.item_id
         WHERE o.is_active = 1 AND i.is_active = 1 ORDER BY o.item_id, o.option_group, o.display_order, o.id`,
      ),
    ]);
    return {
      categories: (cats.results ?? []) as unknown as CategoryRow[],
      items: (items.results ?? []) as unknown as MenuItemRow[],
      options: (opts.results ?? []) as unknown as OptionRow[],
    };
  },

  /** Items (with their category's active flag) + options needed to price one checkout. */
  async loadForCheckout(db: Db, itemIds: number[]) {
    if (itemIds.length === 0) return { items: [], options: [] };
    const ph = placeholders(itemIds.length);
    const [items, opts] = await db.batch([
      db
        .prepare(
          `SELECT i.*, c.is_active AS category_active FROM menu_items i
           JOIN menu_categories c ON c.id = i.category_id WHERE i.id IN (${ph})`,
        )
        .bind(...itemIds),
      db.prepare(`SELECT * FROM menu_item_options WHERE item_id IN (${ph})`).bind(...itemIds),
    ]);
    return {
      items: (items.results ?? []) as unknown as (MenuItemRow & { category_active: number })[],
      options: (opts.results ?? []) as unknown as OptionRow[],
    };
  },

  findItem(db: Db, id: number) {
    return first<MenuItemRow>(db, 'SELECT * FROM menu_items WHERE id = ?', id);
  },
  optionsForItem(db: Db, id: number) {
    return all<OptionRow>(db, 'SELECT * FROM menu_item_options WHERE item_id = ? AND is_active = 1 ORDER BY option_group, display_order, id', id);
  },
};
