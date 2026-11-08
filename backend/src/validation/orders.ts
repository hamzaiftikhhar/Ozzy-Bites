import { z } from 'zod';
import { optionalText } from './common';

export const orderItemSchema = z.object({
  menu_item_id: z.number().int().positive(),
  quantity: z.number().int(),
  selected_options: z.array(z.number().int().positive()).max(10).default([]),
  /** What the customer saw. Only compared to detect price changes — never used for pricing. */
  expected_unit_price_minor: z.number().int().nonnegative().optional(),
});

// Unknown keys (e.g. a client-supplied "total") are stripped and ignored.
export const createOrderSchema = z.object({
  items: z.array(orderItemSchema).max(100),
  fulfillment_type: z.enum(['delivery', 'pickup', 'dine_in']),
  address_id: z.string().max(64).nullish(),
  payment_method: z.string().min(1).max(32),
  notes: optionalText(500),
  allergy_notes: optionalText(300),
  customer_name: z.string().trim().min(1).max(80).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderStatusSchema = z.enum([
  'placed',
  'accepted',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
]);
