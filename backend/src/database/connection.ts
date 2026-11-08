/**
 * Thin helpers over D1. Every query uses bound parameters — never string concatenation
 * of user input. `db.batch()` runs statements in a single transaction.
 */
export type Db = D1Database;

export async function first<T>(db: Db, sql: string, ...params: unknown[]): Promise<T | null> {
  return (await db.prepare(sql).bind(...params).first<T>()) ?? null;
}

export async function all<T>(db: Db, sql: string, ...params: unknown[]): Promise<T[]> {
  const res = await db.prepare(sql).bind(...params).all<T>();
  return res.results ?? [];
}

export async function run(db: Db, sql: string, ...params: unknown[]): Promise<D1Result> {
  return db.prepare(sql).bind(...params).run();
}

export function stmt(db: Db, sql: string, ...params: unknown[]): D1PreparedStatement {
  return db.prepare(sql).bind(...params);
}

export const bool = (v: unknown) => v === 1 || v === true;
export const int = (v: boolean) => (v ? 1 : 0);

export function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== 'string' || !value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** "?, ?, ?" for IN clauses (values are still bound). */
export const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(', ');
