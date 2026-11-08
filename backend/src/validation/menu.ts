import { z } from 'zod';
import { validateOpeningHours } from '../utils/time';

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, 'id must be a lowercase slug');

export const menuImportSchema = z.object({
  categories: z
    .array(
      z.object({
        id: slug,
        name: z.string().trim().min(1).max(80),
        description: z.string().max(300).nullish(),
        display_order: z.number().int().default(0),
        is_active: z.boolean().default(true),
      }),
    )
    .min(1)
    .max(100),
  items: z
    .array(
      z.object({
        id: z.number().int().positive(),
        category_id: slug,
        name: z.string().trim().min(1).max(120),
        description: z.string().max(1000).default(''),
        price_minor: z.number().int().nonnegative(),
        image_url: z.string().max(500).nullish(),
        is_available: z.boolean().default(true),
        is_active: z.boolean().default(true),
        is_vegetarian: z.boolean().default(false),
        is_spicy: z.boolean().default(false),
        display_order: z.number().int().default(0),
        options: z
          .array(
            z.object({
              group: z.string().trim().min(1).max(40),
              name: z.string().trim().min(1).max(80),
              price_delta_minor: z.number().int(),
              is_required: z.boolean().default(false),
              display_order: z.number().int().default(0),
            }),
          )
          .max(50)
          .default([]),
      }),
    )
    .max(2000),
  /** When true, items/categories missing from this import are deactivated (hidden). */
  deactivate_missing: z.boolean().default(true),
});
export type MenuImport = z.infer<typeof menuImportSchema>;

const money = z.number().int().nonnegative();

export const settingsUpdateSchema = z
  .object({
    store_name: z.string().trim().min(1).max(80),
    store_open: z.boolean(),
    closed_message: z.string().max(200).nullable(),
    opening_hours: z
      .unknown()
      .nullable()
      .transform((v, ctx) => {
        if (v === null) return null;
        try {
          return validateOpeningHours(v);
        } catch (e) {
          ctx.addIssue({ code: 'custom', message: (e as Error).message });
          return z.NEVER;
        }
      }),
    delivery_enabled: z.boolean(),
    pickup_enabled: z.boolean(),
    dine_in_enabled: z.boolean(),
    delivery_minimum_order_minor: money,
    delivery_fee_minor: money,
    free_delivery_threshold_minor: money.nullable(),
    delivery_areas: z.array(z.string().trim().min(1).max(80)).max(100),
    tax_rate_bps: z.number().int().min(0).max(10000),
    prices_include_tax: z.boolean(),
    payment_methods: z.array(z.enum(['cash', 'jazzcash', 'easypaisa', 'card_on_delivery'])).max(10),
    max_item_quantity: z.number().int().min(1).max(500),
    max_order_lines: z.number().int().min(1).max(90),
  })
  .partial();
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
