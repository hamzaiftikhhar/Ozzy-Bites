/**
 * Browser client for the Ozzy Bites ordering API (Express + SQLite on EC2 / local).
 *
 * - Authentication is an HttpOnly session cookie set by the API; no token is ever
 *   stored in JavaScript or localStorage. Every request uses `credentials: 'include'`.
 * - NEXT_PUBLIC_API_BASE_URL is the only API setting exposed to the browser. Never put
 *   secrets in NEXT_PUBLIC_* variables.
 */

// Prefer same-origin (empty) so Next can rewrite /api → Express and cookies stay first-party.
// Override with NEXT_PUBLIC_API_BASE_URL only when the browser must call the API host directly.
export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '').replace(/\/$/, '');

export const AUTH_EXPIRED_EVENT = 'ozzy:auth-expired';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type Json = Record<string, unknown> | unknown[];

export async function api<T>(
  path: string,
  options: { method?: string; body?: Json; headers?: Record<string, string>; signal?: AbortSignal } = {},
): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      credentials: 'include',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') throw err;
    throw new ApiError(0, 'network_error', 'Could not reach Ozzy Bites. Check your connection and try again.');
  }

  if (res.status === 304) return undefined as T;
  const data = (await res.json().catch(() => null)) as
    | (T & { error?: { code: string; message: string; details?: unknown } })
    | null;
  if (!res.ok) {
    const e = data?.error;
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    throw new ApiError(res.status, e?.code ?? 'http_error', e?.message ?? 'Something went wrong. Please try again.', e?.details);
  }
  return data as T;
}

/** Minor units → major units for display (PKR: 61000 → 610). */
export function fromMinor(minor: number, scale = 2): number {
  return minor / 10 ** scale;
}

export function formatMoney(minor: number, scale = 2): string {
  const major = fromMinor(minor, scale);
  return `Rs. ${Number.isInteger(major) ? major : major.toFixed(scale)}`;
}

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `chk-${crypto.randomUUID()}`;
  return `chk-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

// ---------------------------------------------------------------------------
// Response types (mirror ec2/api/server.mjs)
// ---------------------------------------------------------------------------
export type ApiFulfillment = 'delivery' | 'pickup' | 'dine_in';

export interface ApiCustomer {
  id: string;
  name: string | null;
  email: string | null;
  phone_number: string;
  phone_verified: boolean;
  created_at: string;
}

export interface ApiAddress {
  id: string;
  label: string | null;
  recipient_name: string | null;
  phone_number: string | null;
  address_line_1: string;
  address_line_2: string | null;
  area: string | null;
  city: string | null;
  postal_code: string | null;
  delivery_instructions: string | null;
  is_default: boolean;
}

export type AddressInput = Partial<Omit<ApiAddress, 'id' | 'is_default'>> & {
  address_line_1: string;
  is_default?: boolean;
};

export interface ApiStore {
  name: string;
  currency: string;
  currency_scale: number;
  timezone: string;
  is_open: boolean;
  store_open: boolean;
  closed_message: string | null;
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

export interface ApiMenuItem {
  id: number;
  category_id: string;
  name: string;
  description: string;
  price_minor: number;
  image_url: string | null;
  available: boolean;
  is_vegetarian: boolean;
  is_spicy: boolean;
  options: { group: string; required: boolean; choices: { id: number; name: string; price_delta_minor: number }[] }[];
}

export interface ApiMenu {
  version: number;
  currency: string;
  currency_scale: number;
  store: ApiStore;
  categories: { id: string; name: string; description: string | null; items: ApiMenuItem[] }[];
}

export type ApiOrderStatus = 'placed' | 'accepted' | 'preparing' | 'ready' | 'out_for_delivery' | 'completed' | 'cancelled';
export type ApiPosStatus = 'awaiting_pos_configuration' | 'pending' | 'sent' | 'failed';

export interface ApiOrder {
  id: string;
  order_number: string;
  status: ApiOrderStatus;
  payment_status: 'unpaid' | 'paid' | 'refunded';
  payment_method: string;
  fulfillment_type: ApiFulfillment;
  currency: string;
  subtotal_minor: number;
  tax_minor: number;
  delivery_fee_minor: number;
  total_minor: number;
  items: {
    menu_item_id: number;
    name: string;
    unit_price_minor: number;
    quantity: number;
    options: { id: number; group: string; name: string; price_delta_minor: number }[];
    line_total_minor: number;
  }[];
  delivery_address: Record<string, string | null> | null;
  customer: { name: string | null; phone_number: string | null };
  notes: string | null;
  allergy_notes: string | null;
  pos_status: ApiPosStatus;
  created_at: string;
  updated_at: string;
}

export interface CartIssue {
  index: number;
  menu_item_id: number;
  type: 'unavailable' | 'price_changed' | 'invalid_option' | 'invalid_quantity';
  name?: string;
  message?: string;
  expected_unit_price_minor?: number;
  current_unit_price_minor?: number;
}

export interface OrderLineInput {
  menu_item_id: number;
  quantity: number;
  selected_options: number[];
  expected_unit_price_minor?: number;
}

export interface CreateOrderInput {
  items: OrderLineInput[];
  fulfillment_type: ApiFulfillment;
  address_id: string | null;
  payment_method: string;
  notes?: string;
  customer_name?: string;
}

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------
export const authApi = {
  requestOtp: (phone_number: string) =>
    api<{ ok: true; expires_in_seconds: number; resend_in_seconds: number; dev_otp?: string }>('/api/auth/otp/request', {
      method: 'POST',
      body: { phone_number },
    }),
  verifyOtp: (phone_number: string, otp: string) =>
    api<{ customer: ApiCustomer; is_new_customer: boolean }>('/api/auth/otp/verify', {
      method: 'POST',
      body: { phone_number, otp },
    }),
  me: () => api<{ customer: ApiCustomer }>('/api/auth/me'),
  logout: () => api<{ ok: true }>('/api/auth/logout', { method: 'POST', body: {} }),
};

export const customerApi = {
  updateProfile: (body: { name?: string; email?: string | null }) =>
    api<{ customer: ApiCustomer }>('/api/customer/profile', { method: 'PUT', body }),
  addresses: () => api<{ addresses: ApiAddress[] }>('/api/customer/addresses'),
  createAddress: (body: AddressInput) =>
    api<{ address: ApiAddress }>('/api/customer/addresses', { method: 'POST', body }),
  updateAddress: (id: string, body: AddressInput) =>
    api<{ address: ApiAddress }>(`/api/customer/addresses/${encodeURIComponent(id)}`, { method: 'PUT', body }),
  deleteAddress: (id: string) =>
    api<{ ok: true }>(`/api/customer/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  deleteAccount: () => api<{ ok: true }>('/api/customer/account', { method: 'DELETE' }),
};

export const menuApi = {
  get: (signal?: AbortSignal) => api<ApiMenu>('/api/menu', { signal }),
};

export const orderApi = {
  create: (body: CreateOrderInput, idempotencyKey: string) =>
    api<{ order: ApiOrder; replayed: boolean }>('/api/orders', {
      method: 'POST',
      body: body as unknown as Json,
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  list: () => api<{ orders: ApiOrder[] }>('/api/orders'),
  get: (id: string) => api<{ order: ApiOrder }>(`/api/orders/${encodeURIComponent(id)}`),
};
