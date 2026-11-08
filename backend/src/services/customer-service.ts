import type { AppConfig } from '../config';
import type { Db } from '../database/connection';
import { addressesRepo, customersRepo, type AddressRow, type CustomerRow } from '../database/repositories/customers';
import { newId } from '../utils/crypto';
import { AppError, notFound } from '../utils/errors';
import { normalizePhone } from '../utils/phone';
import { iso } from '../utils/time';
import type { z } from 'zod';
import type { addressSchema } from '../validation/customer';

export const MAX_ADDRESSES = 10;

/** Public customer shape — no session / login metadata. */
export function customerView(c: CustomerRow) {
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    phone_number: c.phone_number,
    phone_verified: c.phone_verified_at !== null,
    created_at: iso(c.created_at),
  };
}

export function addressView(a: AddressRow) {
  return {
    id: a.id,
    label: a.label,
    recipient_name: a.recipient_name,
    phone_number: a.phone_number,
    address_line_1: a.address_line_1,
    address_line_2: a.address_line_2,
    area: a.area,
    city: a.city,
    postal_code: a.postal_code,
    delivery_instructions: a.delivery_instructions,
    is_default: a.is_default === 1,
    created_at: iso(a.created_at),
    updated_at: iso(a.updated_at),
  };
}

type AddressInput = z.infer<typeof addressSchema>;

function normalizeAddressPhone(config: AppConfig, phone: string | null) {
  if (!phone) return null;
  const n = normalizePhone(phone, config.defaultCallingCode);
  if (!n) throw new AppError(422, 'validation_failed', 'Some fields are invalid.', [
    { path: 'phone_number', message: 'Invalid phone number' },
  ]);
  return n;
}

export const customerService = {
  async updateProfile(db: Db, customerId: string, fields: { name?: string; email?: string | null }) {
    const row = await customersRepo.updateProfile(db, customerId, fields, Date.now());
    if (!row) throw notFound('Customer not found.');
    return row;
  },

  async createAddress(db: Db, config: AppConfig, customerId: string, input: AddressInput) {
    const existing = await addressesRepo.count(db, customerId);
    if (existing >= MAX_ADDRESSES) {
      throw new AppError(422, 'address_limit', `You can save up to ${MAX_ADDRESSES} addresses.`);
    }
    const at = Date.now();
    const row: AddressRow = {
      id: newId(),
      customer_id: customerId,
      ...input,
      phone_number: normalizeAddressPhone(config, input.phone_number),
      // First address becomes the default automatically.
      is_default: input.is_default || existing === 0 ? 1 : 0,
      created_at: at,
      updated_at: at,
    };
    await addressesRepo.insert(db, row);
    return row;
  },

  async updateAddress(db: Db, config: AppConfig, customerId: string, id: string, input: AddressInput) {
    const current = await addressesRepo.find(db, customerId, id);
    if (!current) throw notFound('Address not found.');
    const row: AddressRow = {
      ...current,
      ...input,
      phone_number: normalizeAddressPhone(config, input.phone_number),
      is_default: input.is_default ? 1 : current.is_default,
      updated_at: Date.now(),
    };
    await addressesRepo.update(db, row);
    return row;
  },

  async deleteAddress(db: Db, customerId: string, id: string) {
    const current = await addressesRepo.find(db, customerId, id);
    if (!current) throw notFound('Address not found.');
    await addressesRepo.remove(db, customerId, id);
    // Promote another address to default so the customer always has one if any remain.
    if (current.is_default) {
      const rest = await addressesRepo.list(db, customerId);
      if (rest[0]) await addressesRepo.update(db, { ...rest[0], is_default: 1, updated_at: Date.now() });
    }
  },
};
