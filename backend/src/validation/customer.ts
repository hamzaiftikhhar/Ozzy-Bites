import { z } from 'zod';
import { optionalText } from './common';

export const profileUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    email: z
      .union([z.literal(''), z.email().max(254)])
      .nullish()
      .transform((v) => (v ? v.toLowerCase() : v === undefined ? undefined : null)),
  })
  .refine((v) => v.name !== undefined || v.email !== undefined, 'Nothing to update');

export const addressSchema = z.object({
  label: optionalText(40),
  recipient_name: optionalText(80),
  phone_number: optionalText(32),
  address_line_1: z.string().trim().min(5, 'Enter a full address (house / street)').max(200),
  address_line_2: optionalText(200),
  area: optionalText(80),
  city: optionalText(80),
  postal_code: optionalText(20),
  delivery_instructions: optionalText(300),
  is_default: z.boolean().optional().default(false),
});
