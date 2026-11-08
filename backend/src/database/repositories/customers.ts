import { all, first, run, stmt, type Db } from '../connection';

export interface CustomerRow {
  id: string;
  name: string | null;
  email: string | null;
  phone_number: string;
  phone_verified_at: number | null;
  deleted_at: number | null;
  created_at: number;
  updated_at: number;
}

export interface AddressRow {
  id: string;
  customer_id: string;
  label: string | null;
  recipient_name: string | null;
  phone_number: string | null;
  address_line_1: string;
  address_line_2: string | null;
  area: string | null;
  city: string | null;
  postal_code: string | null;
  delivery_instructions: string | null;
  is_default: number;
  created_at: number;
  updated_at: number;
}

export const customersRepo = {
  findById(db: Db, id: string) {
    return first<CustomerRow>(db, 'SELECT * FROM customers WHERE id = ? AND deleted_at IS NULL', id);
  },

  /** Create-or-verify by phone. Returns the row and whether it was newly created. */
  async upsertVerified(db: Db, id: string, phone: string, at: number) {
    const row = await first<CustomerRow & { created_now: number }>(
      db,
      `INSERT INTO customers (id, phone_number, phone_verified_at, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?3, ?3)
       ON CONFLICT(phone_number) DO UPDATE SET
         phone_verified_at = COALESCE(customers.phone_verified_at, excluded.phone_verified_at),
         updated_at = excluded.updated_at
       RETURNING *, (id = ?1) AS created_now`,
      id,
      phone,
      at,
    );
    if (!row) throw new Error('customer upsert returned no row');
    const { created_now, ...customer } = row;
    return { customer: customer as CustomerRow, created: created_now === 1 };
  },

  updateProfile(db: Db, id: string, fields: { name?: string | null; email?: string | null }, at: number) {
    return first<CustomerRow>(
      db,
      `UPDATE customers SET
         name = CASE WHEN ?2 THEN ?3 ELSE name END,
         email = CASE WHEN ?4 THEN ?5 ELSE email END,
         updated_at = ?6
       WHERE id = ?1 AND deleted_at IS NULL RETURNING *`,
      id,
      fields.name !== undefined ? 1 : 0,
      fields.name ?? null,
      fields.email !== undefined ? 1 : 0,
      fields.email ?? null,
      at,
    );
  },

  /** Right-to-erasure: remove PII but keep order financials for bookkeeping. */
  async anonymize(db: Db, id: string, at: number) {
    await db.batch([
      stmt(db, 'DELETE FROM customer_addresses WHERE customer_id = ?', id),
      stmt(db, 'UPDATE sessions SET revoked_at = ? WHERE customer_id = ? AND revoked_at IS NULL', at, id),
      stmt(
        db,
        `UPDATE orders SET customer_snapshot = '{"name":null,"phone_number":null,"email":null}',
           delivery_address_snapshot = NULL, customer_notes = NULL, allergy_notes = NULL, updated_at = ?
         WHERE customer_id = ?`,
        at,
        id,
      ),
      stmt(
        db,
        `UPDATE customers SET name = NULL, email = NULL, phone_number = 'deleted:' || id,
           deleted_at = ?, updated_at = ? WHERE id = ?`,
        at,
        at,
        id,
      ),
    ]);
  },
};

export const addressesRepo = {
  list(db: Db, customerId: string) {
    return all<AddressRow>(
      db,
      'SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY is_default DESC, updated_at DESC',
      customerId,
    );
  },
  find(db: Db, customerId: string, id: string) {
    return first<AddressRow>(db, 'SELECT * FROM customer_addresses WHERE id = ? AND customer_id = ?', id, customerId);
  },
  async count(db: Db, customerId: string) {
    const r = await first<{ n: number }>(db, 'SELECT COUNT(*) AS n FROM customer_addresses WHERE customer_id = ?', customerId);
    return r?.n ?? 0;
  },
  async insert(db: Db, row: AddressRow) {
    const statements = [];
    if (row.is_default) {
      statements.push(
        stmt(db, 'UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ? AND is_default = 1', row.customer_id),
      );
    }
    statements.push(
      stmt(
        db,
        `INSERT INTO customer_addresses (id, customer_id, label, recipient_name, phone_number, address_line_1,
           address_line_2, area, city, postal_code, delivery_instructions, is_default, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        row.id,
        row.customer_id,
        row.label,
        row.recipient_name,
        row.phone_number,
        row.address_line_1,
        row.address_line_2,
        row.area,
        row.city,
        row.postal_code,
        row.delivery_instructions,
        row.is_default,
        row.created_at,
        row.updated_at,
      ),
    );
    await db.batch(statements);
  },
  async update(db: Db, row: AddressRow) {
    const statements = [];
    if (row.is_default) {
      statements.push(
        stmt(
          db,
          'UPDATE customer_addresses SET is_default = 0 WHERE customer_id = ? AND is_default = 1 AND id != ?',
          row.customer_id,
          row.id,
        ),
      );
    }
    statements.push(
      stmt(
        db,
        `UPDATE customer_addresses SET label = ?, recipient_name = ?, phone_number = ?, address_line_1 = ?,
           address_line_2 = ?, area = ?, city = ?, postal_code = ?, delivery_instructions = ?, is_default = ?,
           updated_at = ?
         WHERE id = ? AND customer_id = ?`,
        row.label,
        row.recipient_name,
        row.phone_number,
        row.address_line_1,
        row.address_line_2,
        row.area,
        row.city,
        row.postal_code,
        row.delivery_instructions,
        row.is_default,
        row.updated_at,
        row.id,
        row.customer_id,
      ),
    );
    await db.batch(statements);
  },
  async remove(db: Db, customerId: string, id: string) {
    const r = await run(db, 'DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?', id, customerId);
    return (r.meta.changes ?? 0) > 0;
  },
};
