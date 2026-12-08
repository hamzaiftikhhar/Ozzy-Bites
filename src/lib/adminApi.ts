import { API_BASE_URL } from '@/lib/api';

const ADMIN_TOKEN_KEY = 'ozb_admin_token';

export class AdminApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function getStoredToken() {
  if (typeof window === 'undefined') return null;
  return sessionStorage.getItem(ADMIN_TOKEN_KEY);
}

function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  else sessionStorage.removeItem(ADMIN_TOKEN_KEY);
}

async function adminFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && init?.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (!isForm && !headers['Content-Type']) headers['Content-Type'] = 'application/json';
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new AdminApiError(
      0,
      'network_error',
      'Cannot reach the API. Start Express on :8787 (npm run api) and refresh.',
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fallback =
      res.status === 404
        ? 'Admin API not found — restart the Express server so /api/admin routes load.'
        : 'Request failed';
    throw new AdminApiError(
      res.status,
      data?.error?.code || 'error',
      data?.error?.message || fallback,
    );
  }
  return data as T;
}

export type AdminUser = {
  id: string;
  email: string;
  name: string | null;
  is_active: boolean;
  created_at: string;
};

export type AdminStats = {
  customers: number;
  orders: number;
  items: number;
  revenue_minor: number;
  recent_orders: Array<{
    id: string;
    order_number: string;
    status: string;
    fulfillment_type?: string;
    total_minor: number;
    created_at: string;
    customer: { name?: string; phone_number?: string };
  }>;
};

export type AdminCustomer = {
  id: string;
  name: string | null;
  email: string | null;
  phone_number: string;
  created_at: string;
};

export type AdminOrder = {
  id: string;
  order_number: string;
  status: string;
  payment_status: string;
  payment_method: string;
  fulfillment_type: string;
  total_minor: number;
  currency: string;
  items: Array<{ name: string; quantity: number; unit_price_minor?: number }>;
  customer: { name?: string; phone_number?: string };
  created_at: string;
};

export type AdminCategory = {
  id: string;
  name: string;
  description: string | null;
  display_order: number;
  is_active: number;
};

export type AdminItem = {
  id: number;
  category_id: string;
  category_name?: string;
  name: string;
  description: string | null;
  price_minor: number;
  image_url: string | null;
  is_available: number;
  is_active: number;
  is_vegetarian: number;
  is_spicy: number;
  display_order: number;
};

export type SalesReport = {
  range: { key: string; label: string; from: string; to: string };
  totals: {
    orders: number;
    cancelled: number;
    completed: number;
    revenue_minor: number;
    avg_order_minor: number;
  };
  by_fulfillment: Array<{
    type: string;
    orders: number;
    cancelled: number;
    revenue_minor: number;
  }>;
  by_day: Array<{
    date: string;
    orders: number;
    cancelled: number;
    revenue_minor: number;
    delivery: number;
    dine_in: number;
    pickup: number;
  }>;
};

export const adminApi = {
  login: async (email: string, password: string) => {
    const data = await adminFetch<{ ok: true; token?: string; admin?: AdminUser }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (data.token) setStoredToken(data.token);
    return data;
  },
  logout: async () => {
    try {
      await adminFetch<{ ok: true }>('/api/admin/logout', { method: 'POST', body: '{}' });
    } finally {
      setStoredToken(null);
    }
  },
  me: () => adminFetch<{ ok: true; admin: AdminUser }>('/api/admin/me'),
  listAdmins: () => adminFetch<{ admins: AdminUser[] }>('/api/admin/admins'),
  createAdmin: (body: { email: string; password: string; name?: string }) =>
    adminFetch<{ admin: AdminUser }>('/api/admin/admins', { method: 'POST', body: JSON.stringify(body) }),
  updateAdmin: (id: string, body: { is_active?: boolean; name?: string; password?: string }) =>
    adminFetch<{ admin: AdminUser }>(`/api/admin/admins/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  stats: () => adminFetch<AdminStats>('/api/admin/stats'),
  customers: () => adminFetch<{ customers: AdminCustomer[] }>('/api/admin/customers'),
  orders: () => adminFetch<{ orders: AdminOrder[] }>('/api/admin/orders'),
  setOrderStatus: (id: string, status: string) =>
    adminFetch<{ order: { id: string; order_number: string; status: string } }>(
      `/api/admin/orders/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
    ),
  categories: () => adminFetch<{ categories: AdminCategory[] }>('/api/admin/categories'),
  createCategory: (body: { id: string; name: string; description?: string; display_order?: number }) =>
    adminFetch<{ category: AdminCategory }>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  items: () => adminFetch<{ items: AdminItem[] }>('/api/admin/items'),
  createItem: (body: Record<string, unknown>) =>
    adminFetch<{ item: AdminItem }>('/api/admin/items', { method: 'POST', body: JSON.stringify(body) }),
  updateItem: (id: number, body: Record<string, unknown>) =>
    adminFetch<{ item: AdminItem }>(`/api/admin/items/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteItem: (id: number) =>
    adminFetch<{ ok: true }>(`/api/admin/items/${id}`, { method: 'DELETE' }),
  uploadPhoto: (file: File) => {
    const body = new FormData();
    body.append('photo', file);
    return adminFetch<{ url: string; bytes: number; mime: string }>('/api/admin/uploads', {
      method: 'POST',
      body,
    });
  },
  salesReport: (range: 'today' | 'week' | 'month' = 'today') =>
    adminFetch<SalesReport>(`/api/admin/reports/sales?range=${encodeURIComponent(range)}`),
};

export function moneyPkr(minor: number) {
  return `Rs. ${(minor / 100).toFixed(0)}`;
}

export function fulfillmentLabel(type: string) {
  if (type === 'dine_in' || type === 'dinein') return 'Dine in';
  if (type === 'pickup') return 'Takeaway';
  if (type === 'delivery') return 'Delivery';
  return type;
}
