'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  BellOff,
  CheckCircle2,
  Eye,
  EyeOff,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShoppingBag,
  Trash2,
  Users,
  BarChart3,
  X,
} from 'lucide-react';
import {
  AdminApiError,
  adminApi,
  fulfillmentLabel,
  moneyPkr,
  type AdminCategory,
  type AdminCustomer,
  type AdminItem,
  type AdminOrder,
  type AdminStats,
  type AdminUser,
} from '@/lib/adminApi';
import { MenuPhotoField } from '@/components/admin/MenuPhotoField';
import { SalesReportPanel } from '@/components/admin/SalesReportPanel';
import { useAdminOrderAlerts } from '@/hooks/useAdminOrderAlerts';

type Tab = 'dashboard' | 'items' | 'orders' | 'users' | 'admins' | 'reports';
type SortDir = 'asc' | 'desc';

const ORDER_STATUSES = [
  'placed',
  'accepted',
  'preparing',
  'ready',
  'out_for_delivery',
  'completed',
  'cancelled',
] as const;

const STATUS_LABEL: Record<string, string> = {
  placed: 'Placed',
  accepted: 'Accepted',
  preparing: 'Preparing',
  ready: 'Ready',
  out_for_delivery: 'Out for delivery',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_TONE: Record<string, string> = {
  placed: 'bg-amber-100 text-amber-950 ring-amber-300',
  accepted: 'bg-blue-100 text-blue-950 ring-blue-300',
  preparing: 'bg-violet-100 text-violet-950 ring-violet-300',
  ready: 'bg-cyan-100 text-cyan-950 ring-cyan-300',
  out_for_delivery: 'bg-indigo-100 text-indigo-950 ring-indigo-300',
  completed: 'bg-emerald-100 text-emerald-950 ring-emerald-300',
  cancelled: 'bg-rose-100 text-rose-950 ring-rose-300',
};

const STATUS_SELECT_TONE: Record<string, string> = {
  placed: 'border-amber-300 bg-amber-50 text-amber-950',
  accepted: 'border-blue-300 bg-blue-50 text-blue-950',
  preparing: 'border-violet-300 bg-violet-50 text-violet-950',
  ready: 'border-cyan-300 bg-cyan-50 text-cyan-950',
  out_for_delivery: 'border-indigo-300 bg-indigo-50 text-indigo-950',
  completed: 'border-emerald-300 bg-emerald-50 text-emerald-950',
  cancelled: 'border-rose-300 bg-rose-50 text-rose-950',
};

const NAV: { id: Tab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'items', label: 'Menu', icon: Package },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'users', label: 'Customers', icon: Users },
  { id: 'admins', label: 'Admins', icon: Shield },
];

function matchesQuery(haystack: string, query: string) {
  if (!query.trim()) return true;
  return haystack.toLowerCase().includes(query.trim().toLowerCase());
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function compareText(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
}

function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
        STATUS_TONE[status] || 'bg-stone-100 text-stone-800 ring-stone-300'
      }`}
    >
      {STATUS_LABEL[status] || status}
    </span>
  );
}

function SortHeader({
  label,
  active,
  dir,
  onClick,
  align = 'left',
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
  align?: 'left' | 'right';
}) {
  const Icon = !active ? ArrowUpDown : dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th className={`px-4 py-3 ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase transition ${
          active ? 'text-[#E4002B]' : 'text-stone-500 hover:text-stone-800'
        } ${align === 'right' ? 'ml-auto' : ''}`}
      >
        {label}
        <Icon size={13} strokeWidth={2.5} className={active ? 'text-[#E4002B]' : 'text-stone-400'} />
      </button>
    </th>
  );
}

const fieldCls =
  'w-full rounded-lg border border-stone-300 bg-[#FFFFFF] px-3 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-[#E4002B] focus:ring-2 focus:ring-[#E4002B]/15';

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState<Tab>('dashboard');
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [items, setItems] = useState<AdminItem[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [me, setMe] = useState<AdminUser | null>(null);
  const [adminForm, setAdminForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'hidden'>('all');
  const [showAddItem, setShowAddItem] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [sortKey, setSortKey] = useState('name');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoTargetId, setPhotoTargetId] = useState<number | null>(null);

  const [itemForm, setItemForm] = useState({
    name: '',
    category_id: '',
    price_pkr: '',
    description: '',
    image_url: '',
  });

  const {
    muted: alertsMuted,
    setMuted: setAlertsMuted,
    pending: orderAlerts,
    dismiss: dismissOrderAlert,
    enableBrowserNotifications,
  } = useAdminOrderAlerts(authed === true);

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'created_at' || key === 'total_minor' || key === 'price_minor' ? 'desc' : 'asc');
    }
  };

  const refresh = useCallback(async (which: Tab) => {
    setBusy(true);
    try {
      if (which === 'dashboard') setStats(await adminApi.stats());
      if (which === 'items') {
        const [i, c] = await Promise.all([adminApi.items(), adminApi.categories()]);
        setItems(i.items);
        setCategories(c.categories);
        setItemForm((f) => ({
          ...f,
          category_id: f.category_id || c.categories[0]?.id || '',
        }));
      }
      if (which === 'orders') setOrders((await adminApi.orders()).orders);
      if (which === 'users') setCustomers((await adminApi.customers()).customers);
      if (which === 'admins') setAdmins((await adminApi.listAdmins()).admins);
      // reports tab loads via SalesReportPanel
    } catch (e) {
      if (e instanceof AdminApiError && e.status === 401) setAuthed(false);
      else setMsg({ type: 'err', text: e instanceof Error ? e.message : 'Failed to load' });
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    adminApi
      .me()
      .then((r) => {
        setMe(r.admin);
        setAuthed(true);
      })
      .catch(() => setAuthed(false));
  }, []);

  useEffect(() => {
    if (authed) void refresh(tab);
  }, [authed, tab, refresh]);

  useEffect(() => {
    setQuery('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setAvailabilityFilter('all');
    setShowAddItem(false);
    setMsg(null);
    if (tab === 'orders') {
      setSortKey('created_at');
      setSortDir('desc');
    } else if (tab === 'users') {
      setSortKey('created_at');
      setSortDir('desc');
    } else {
      setSortKey('name');
      setSortDir('asc');
    }
  }, [tab]);

  const filteredItems = useMemo(() => {
    const list = items.filter((item) => {
      if (!item.is_active) return false;
      if (categoryFilter !== 'all' && item.category_id !== categoryFilter) return false;
      if (availabilityFilter === 'available' && !item.is_available) return false;
      if (availabilityFilter === 'hidden' && item.is_available) return false;
      return matchesQuery(
        `${item.name} ${item.category_name || ''} ${item.category_id} ${item.description || ''}`,
        query,
      );
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'price_minor') return (a.price_minor - b.price_minor) * dir;
      if (sortKey === 'category') return compareText(a.category_name || a.category_id, b.category_name || b.category_id) * dir;
      if (sortKey === 'available') return (Number(a.is_available) - Number(b.is_available)) * dir;
      return compareText(a.name, b.name) * dir;
    });
  }, [items, query, categoryFilter, availabilityFilter, sortKey, sortDir]);

  const filteredOrders = useMemo(() => {
    const list = orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      return matchesQuery(
        `${o.order_number} ${o.status} ${o.fulfillment_type} ${o.payment_method} ${o.customer?.name || ''} ${o.customer?.phone_number || ''} ${(o.items || []).map((i) => i.name).join(' ')}`,
        query,
      );
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'total_minor') return (a.total_minor - b.total_minor) * dir;
      if (sortKey === 'status') return compareText(a.status, b.status) * dir;
      if (sortKey === 'customer') {
        return compareText(a.customer?.name || a.customer?.phone_number || '', b.customer?.name || b.customer?.phone_number || '') * dir;
      }
      return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir;
    });
  }, [orders, query, statusFilter, sortKey, sortDir]);

  const filteredCustomers = useMemo(() => {
    const list = customers.filter((c) =>
      matchesQuery(`${c.name || ''} ${c.phone_number} ${c.email || ''}`, query),
    );
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'phone_number') return compareText(a.phone_number, b.phone_number) * dir;
      if (sortKey === 'email') return compareText(a.email || '', b.email || '') * dir;
      if (sortKey === 'created_at') return (new Date(a.created_at).getTime() - new Date(b.created_at).getTime()) * dir;
      return compareText(a.name || '', b.name || '') * dir;
    });
  }, [customers, query, sortKey, sortDir]);

  const onLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setBusy(true);
    try {
      const r = await adminApi.login(email, password);
      setMe(r.admin || null);
      setAuthed(true);
      setPassword('');
    } catch (err) {
      setLoginError(err instanceof AdminApiError ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  const addAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.createAdmin(adminForm);
      setAdminForm({ name: '', email: '', password: '' });
      setMsg({ type: 'ok', text: 'Admin account created' });
      await refresh('admins');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not add admin' });
    } finally {
      setBusy(false);
    }
  };

  const toggleAdminActive = async (admin: AdminUser) => {
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.updateAdmin(admin.id, { is_active: !admin.is_active });
      setMsg({
        type: 'ok',
        text: admin.is_active ? `Deactivated ${admin.email}` : `Reactivated ${admin.email}`,
      });
      await refresh('admins');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Update failed' });
    } finally {
      setBusy(false);
    }
  };

  const onLogout = async () => {
    await adminApi.logout().catch(() => undefined);
    setAuthed(false);
  };

  const addItem = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const price_minor = Math.round(Number.parseFloat(itemForm.price_pkr) * 100);
      if (!Number.isFinite(price_minor) || price_minor < 0) {
        setMsg({ type: 'err', text: 'Enter a valid price in PKR' });
        return;
      }
      await adminApi.createItem({
        name: itemForm.name,
        category_id: itemForm.category_id,
        price_minor,
        description: itemForm.description,
        image_url: itemForm.image_url || null,
      });
      setItemForm((f) => ({ ...f, name: '', price_pkr: '', description: '', image_url: '' }));
      setShowAddItem(false);
      setMsg({ type: 'ok', text: 'Menu item added' });
      await refresh('items');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not add item' });
    } finally {
      setBusy(false);
    }
  };

  const toggleAvailable = async (item: AdminItem) => {
    setBusy(true);
    setMsg(null);
    try {
      const next = !item.is_available;
      await adminApi.updateItem(item.id, { is_available: next });
      setMsg({
        type: 'ok',
        text: next ? `“${item.name}” is now visible on the menu` : `“${item.name}” is hidden from customers`,
      });
      await refresh('items');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Update failed' });
    } finally {
      setBusy(false);
    }
  };

  const removeItem = async (item: AdminItem) => {
    if (!window.confirm(`Remove “${item.name}” from the live menu?`)) return;
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.deleteItem(item.id);
      setMsg({ type: 'ok', text: `Removed ${item.name}` });
      await refresh('items');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not remove item' });
    } finally {
      setBusy(false);
    }
  };

  const startChangePhoto = (item: AdminItem) => {
    setPhotoTargetId(item.id);
    photoInputRef.current?.click();
  };

  const onChangeItemPhoto = async (file: File | null) => {
    const id = photoTargetId;
    setPhotoTargetId(null);
    if (!file || id == null) return;
    setBusy(true);
    setMsg(null);
    try {
      const { url } = await adminApi.uploadPhoto(file);
      await adminApi.updateItem(id, { image_url: url });
      setMsg({ type: 'ok', text: 'Menu photo updated' });
      await refresh('items');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Photo update failed' });
    } finally {
      setBusy(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  const setStatus = async (order: AdminOrder, status: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await adminApi.setOrderStatus(order.id, status);
      setMsg({ type: 'ok', text: `${order.order_number} → ${STATUS_LABEL[status] || status}` });
      await refresh(tab === 'dashboard' ? 'dashboard' : 'orders');
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not update status' });
    } finally {
      setBusy(false);
    }
  };

  if (authed === null) {
    return <div className="grid h-full place-items-center text-sm text-stone-500">Checking session…</div>;
  }

  if (!authed) {
    return (
      <div className="relative flex h-full items-center justify-center px-4">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 50% -10%, rgba(228,0,43,0.10), transparent), linear-gradient(180deg, #F5F5F4 0%, #E7E5E4 100%)',
          }}
        />
        <div className="relative w-full max-w-[400px]">
          <div className="mb-8 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ozzy-bites-logo.png" alt="Ozzy Bites" className="mx-auto h-12 w-auto object-contain" />
            <h1 className="mt-5 text-2xl font-bold tracking-tight text-stone-900">Operations</h1>
            <p className="mt-1.5 text-sm text-stone-500">Sign in to manage menu, orders, and customers.</p>
          </div>
          <form
            onSubmit={onLogin}
            className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6 shadow-[0_20px_50px_-28px_rgba(23,23,23,0.35)]"
          >
            <label className="block text-sm">
              <span className="mb-1.5 block font-semibold text-stone-700">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={fieldCls}
                autoComplete="username"
                autoFocus
                required
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-semibold text-stone-700">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={fieldCls}
                autoComplete="current-password"
                required
              />
            </label>
            {loginError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800" role="alert">
                {loginError}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#E4002B] py-3 text-sm font-bold text-white transition hover:bg-[#c20024] disabled:opacity-60"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
          <Link href="/" className="mt-6 block text-center text-sm text-stone-500 hover:text-[#E4002B]">
            Back to storefront
          </Link>
        </div>
      </div>
    );
  }

  const searchPlaceholder =
    tab === 'items'
      ? 'Search menu by name or category…'
      : tab === 'orders'
        ? 'Search order #, phone, or customer…'
        : tab === 'users'
          ? 'Search name, phone, or email…'
          : tab === 'admins'
            ? 'Search admin email or name…'
            : tab === 'reports'
              ? ''
              : '';

  const activeItemCount = items.filter((i) => i.is_active).length;

  const SidebarNav = ({ onNavigate }: { onNavigate?: () => void }) => (
    <>
      <div className="border-b border-white/10 px-5 py-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/ozzy-bites-logo.png" alt="Ozzy Bites" className="h-10 w-auto object-contain brightness-110" />
        <p className="mt-4 text-[10px] font-bold tracking-[0.22em] text-white/40 uppercase">Kitchen ops</p>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5 p-3">
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                onNavigate?.();
              }}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition ${
                active
                  ? 'bg-[#E4002B] text-white shadow-[0_8px_20px_-10px_rgba(228,0,43,0.9)]'
                  : 'text-white/65 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Icon size={16} strokeWidth={2.25} />
              {item.label}
            </button>
          );
        })}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <Link
          href="/menu"
          className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-white/55 transition hover:bg-white/8 hover:text-white"
          onClick={onNavigate}
        >
          View site
          <ArrowUpRight size={14} />
        </Link>
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            void onLogout();
          }}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-white/55 transition hover:bg-white/8 hover:text-white"
        >
          <LogOut size={14} />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-full w-full min-h-0">
      <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-stone-800 bg-[#111111] text-white lg:flex">
        <SidebarNav />
      </aside>

      {mobileNav && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close menu"
            onClick={() => setMobileNav(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(100%,288px)] flex-col bg-[#111111] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <p className="text-sm font-bold text-white">Menu</p>
              <button
                type="button"
                onClick={() => setMobileNav(false)}
                className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <SidebarNav onNavigate={() => setMobileNav(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#FAFAF9]">
        <header className="z-20 shrink-0 border-b border-stone-200 bg-[#FFFFFF] px-4 py-3.5 sm:px-6 xl:px-8">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNav(true)}
                className="inline-flex rounded-lg border border-stone-300 bg-[#FFFFFF] p-2 text-stone-800 lg:hidden"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-stone-900 sm:text-xl">
                  {NAV.find((n) => n.id === tab)?.label}
                </h1>
                <p className="truncate text-xs text-stone-500 sm:text-sm">
                  {tab === 'dashboard' && 'Live snapshot of the store'}
                  {tab === 'items' && 'Search, sort, hide, or add menu items'}
                  {tab === 'orders' && 'Search, sort, and update kitchen status'}
                  {tab === 'reports' && 'Day and week totals by fulfillment type'}
                  {tab === 'users' && 'Search and sort verified customers'}
                  {tab === 'admins' && 'Invite staff who can manage the kitchen panel'}
                </p>
                {me?.email && <p className="mt-0.5 truncate text-[11px] text-stone-400">Signed in as {me.email}</p>}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !alertsMuted;
                  setAlertsMuted(next);
                  if (!next) void enableBrowserNotifications();
                }}
                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-semibold transition sm:px-3 ${
                  alertsMuted
                    ? 'border-stone-300 bg-white text-stone-500 hover:bg-stone-50'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                }`}
                title={alertsMuted ? 'Unmute new-order alerts' : 'Mute new-order alerts'}
              >
                {alertsMuted ? <BellOff size={14} /> : <Bell size={14} />}
                <span className="hidden sm:inline">{alertsMuted ? 'Muted' : 'Alerts on'}</span>
              </button>
              <button
                type="button"
                onClick={() => void refresh(tab)}
                disabled={busy || tab === 'reports'}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-[#FFFFFF] px-2.5 py-2 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50 sm:px-3"
              >
                <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              {tab === 'items' && (
                <button
                  type="button"
                  onClick={() => setShowAddItem((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#E4002B] px-2.5 py-2 text-xs font-bold text-white hover:bg-[#c20024] sm:px-3"
                >
                  {showAddItem ? <X size={14} /> : <Plus size={14} />}
                  <span className="hidden sm:inline">{showAddItem ? 'Close' : 'Add item'}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6 xl:px-8">
          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => void onChangeItemPhoto(e.target.files?.[0] || null)}
          />

          {orderAlerts.length > 0 && (
            <div className="mb-4 overflow-hidden rounded-xl border border-[#E4002B]/25 bg-[#FFF5F6] shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-[#E4002B]/15 px-4 py-2.5">
                <p className="text-xs font-bold uppercase tracking-wide text-[#E4002B]">
                  {orderAlerts.length} new order{orderAlerts.length === 1 ? '' : 's'}
                </p>
                <button
                  type="button"
                  onClick={() => dismissOrderAlert()}
                  className="text-xs font-semibold text-stone-500 hover:text-stone-800"
                >
                  Dismiss all
                </button>
              </div>
              <ul className="divide-y divide-[#E4002B]/10">
                {orderAlerts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-stone-900">
                        {a.order_number}
                        <span className="ml-2 font-medium text-stone-500">
                          {fulfillmentLabel(a.fulfillment_type)} · {moneyPkr(a.total_minor)}
                        </span>
                      </p>
                      <p className="truncate text-xs text-stone-500">{a.customer_name || 'Customer'}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          dismissOrderAlert(a.id);
                          setTab('orders');
                        }}
                        className="rounded-lg bg-[#E4002B] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#c20024]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        onClick={() => dismissOrderAlert(a.id)}
                        className="rounded-lg border border-stone-300 px-2 py-1.5 text-xs font-semibold text-stone-600"
                        aria-label="Dismiss"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {msg && (
            <div
              className={`mb-4 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                msg.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              <span className="inline-flex items-center gap-2 font-medium">
                <CheckCircle2 size={16} className={msg.type === 'err' ? 'hidden' : ''} />
                {msg.text}
              </span>
              <button type="button" onClick={() => setMsg(null)} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
                <X size={16} />
              </button>
            </div>
          )}

          {tab === 'dashboard' && (
            <section className="space-y-5">
              {!stats && busy ? (
                <p className="text-sm text-stone-500">Loading overview…</p>
              ) : stats ? (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                    {[
                      { label: 'Menu items', value: String(stats.items), hint: 'Active on menu', bar: 'bg-[#E4002B]' },
                      { label: 'Customers', value: String(stats.customers), hint: 'Verified phones', bar: 'bg-sky-500' },
                      { label: 'Orders', value: String(stats.orders), hint: 'All time', bar: 'bg-amber-500' },
                      { label: 'Revenue', value: moneyPkr(stats.revenue_minor), hint: 'Excl. cancelled', bar: 'bg-emerald-500' },
                    ].map((card) => (
                      <div
                        key={card.label}
                        className="overflow-hidden rounded-xl border border-stone-200 bg-[#FFFFFF] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                      >
                        <div className={`h-1 w-full ${card.bar}`} />
                        <div className="p-4 sm:p-5">
                          <p className="text-[11px] font-bold tracking-wide text-stone-500 uppercase">{card.label}</p>
                          <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">{card.value}</p>
                          <p className="mt-1 text-xs text-stone-400">{card.hint}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-hidden rounded-xl border border-stone-200 bg-[#FFFFFF] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                    <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3.5 sm:px-5">
                      <div>
                        <h2 className="text-sm font-bold text-stone-900">Recent orders</h2>
                        <p className="text-xs text-stone-500">Latest activity across the kitchen</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-bold text-[#E4002B] hover:bg-stone-50"
                      >
                        View all
                      </button>
                    </div>
                    <div className="hidden md:block">
                      <table className="min-w-full text-left text-sm">
                        <thead className="border-b border-stone-100 bg-stone-50 text-[11px] font-bold tracking-wide text-stone-500 uppercase">
                          <tr>
                            <th className="px-5 py-2.5">Order</th>
                            <th className="px-5 py-2.5">Customer</th>
                            <th className="px-5 py-2.5">When</th>
                            <th className="px-5 py-2.5">Status</th>
                            <th className="px-5 py-2.5 text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {stats.recent_orders.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-5 py-10 text-center text-stone-500">
                                No orders yet.
                              </td>
                            </tr>
                          )}
                          {stats.recent_orders.map((o) => (
                            <tr key={o.id} className="hover:bg-stone-50/80">
                              <td className="px-5 py-3.5 font-semibold text-stone-900">{o.order_number}</td>
                              <td className="px-5 py-3.5 text-stone-700">
                                {o.customer?.name || o.customer?.phone_number || 'Guest'}
                              </td>
                              <td className="px-5 py-3.5 text-stone-500">{formatWhen(o.created_at)}</td>
                              <td className="px-5 py-3.5">
                                <StatusPill status={o.status} />
                              </td>
                              <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-stone-900">
                                {moneyPkr(o.total_minor)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <ul className="divide-y divide-stone-100 md:hidden">
                      {stats.recent_orders.length === 0 && (
                        <li className="px-4 py-10 text-center text-sm text-stone-500">No orders yet.</li>
                      )}
                      {stats.recent_orders.map((o) => (
                        <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm">
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900">{o.order_number}</p>
                            <p className="truncate text-xs text-stone-500">
                              {o.customer?.name || o.customer?.phone_number || 'Guest'} · {formatWhen(o.created_at)}
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <StatusPill status={o.status} />
                            <span className="font-semibold tabular-nums text-stone-900">{moneyPkr(o.total_minor)}</span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : null}
            </section>
          )}

          {tab !== 'dashboard' && tab !== 'reports' && (
            <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative max-w-xl flex-1">
                <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-stone-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  className={`${fieldCls} pl-10`}
                  aria-label="Search"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-800"
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              <p className="text-xs font-semibold text-stone-500">
                {tab === 'items' && `Showing ${filteredItems.length} of ${activeItemCount}`}
                {tab === 'orders' && `Showing ${filteredOrders.length} of ${orders.length}`}
                {tab === 'users' && `Showing ${filteredCustomers.length} of ${customers.length}`}
                {tab === 'admins' && `Showing ${admins.length} admin accounts`}
                {tab !== 'admins' && (
                  <>
                    {' · '}
                    Sorted by {sortKey.replaceAll('_', ' ')} ({sortDir === 'asc' ? 'A→Z' : 'Z→A'})
                  </>
                )}
              </p>
            </div>
          )}

          {tab === 'reports' && <SalesReportPanel />}

          {tab === 'items' && (
            <section className="space-y-4">
              {showAddItem && (
                <form
                  onSubmit={addItem}
                  className="grid gap-3 rounded-2xl border border-stone-200 bg-[#FFFFFF] p-5 shadow-sm md:grid-cols-2"
                >
                  <h2 className="md:col-span-2 text-sm font-bold text-stone-900">New menu item</h2>
                  <input
                    required
                    placeholder="Item name"
                    value={itemForm.name}
                    onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                    className={fieldCls}
                  />
                  <select
                    required
                    value={itemForm.category_id}
                    onChange={(e) => setItemForm({ ...itemForm, category_id: e.target.value })}
                    className={fieldCls}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    placeholder="Price (PKR)"
                    value={itemForm.price_pkr}
                    onChange={(e) => setItemForm({ ...itemForm, price_pkr: e.target.value })}
                    className={fieldCls}
                  />
                  <div className="hidden md:block" aria-hidden />
                  <MenuPhotoField
                    value={itemForm.image_url}
                    onChange={(url) => setItemForm({ ...itemForm, image_url: url })}
                    disabled={busy}
                  />
                  <textarea
                    placeholder="Short description"
                    value={itemForm.description}
                    onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                    className={`${fieldCls} md:col-span-2`}
                    rows={2}
                  />
                  <div className="md:col-span-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddItem(false)}
                      className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-[#E4002B] px-4 py-2 text-xs font-bold text-white hover:bg-[#c20024] disabled:opacity-60"
                    >
                      Save item
                    </button>
                  </div>
                </form>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 outline-none focus:border-[#E4002B]"
                >
                  <option value="all">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {(
                  [
                    { id: 'all' as const, label: 'All', tone: 'bg-stone-900 text-white ring-stone-900' },
                    {
                      id: 'available' as const,
                      label: 'Available',
                      tone: 'bg-emerald-600 text-white ring-emerald-600',
                    },
                    { id: 'hidden' as const, label: 'Hidden', tone: 'bg-amber-500 text-white ring-amber-500' },
                  ]
                ).map((opt) => {
                  const active = availabilityFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAvailabilityFilter(opt.id)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
                        active ? opt.tone : 'bg-white text-stone-600 ring-stone-300 hover:ring-stone-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3 md:hidden">
                {filteredItems.length === 0 && (
                  <p className="rounded-2xl border border-stone-200 bg-[#FFFFFF] px-4 py-10 text-center text-sm text-stone-500">
                    {query || categoryFilter !== 'all' || availabilityFilter !== 'all'
                      ? 'No items match your search or filters.'
                      : 'No menu items yet.'}
                  </p>
                )}
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className={`rounded-2xl border border-stone-200 bg-[#FFFFFF] p-4 shadow-sm ${
                      !item.is_available ? 'border-amber-200 bg-amber-50' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                          {item.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.image_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <div className="grid h-full place-items-center text-stone-300">
                              <ImagePlus size={16} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-stone-900">{item.name}</p>
                          <p className="mt-0.5 text-xs text-stone-500">
                            {item.category_name || item.category_id} · {moneyPkr(item.price_minor)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                          item.is_available
                            ? 'bg-emerald-100 text-emerald-950 ring-emerald-300'
                            : 'bg-amber-100 text-amber-950 ring-amber-300'
                        }`}
                      >
                        {item.is_available ? <Eye size={12} /> : <EyeOff size={12} />}
                        {item.is_available ? 'Visible' : 'Hidden'}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startChangePhoto(item)}
                        disabled={busy}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-stone-800"
                      >
                        <ImagePlus size={12} /> Photo
                      </button>
                      {item.is_available ? (
                        <button
                          type="button"
                          onClick={() => void toggleAvailable(item)}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950"
                        >
                          <EyeOff size={12} /> Hide
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void toggleAvailable(item)}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-950"
                        >
                          <Eye size={12} /> Show
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void removeItem(item)}
                        disabled={busy}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800"
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-[#FFFFFF] shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50">
                      <tr>
                        <SortHeader label="Item" active={sortKey === 'name'} dir={sortDir} onClick={() => toggleSort('name')} />
                        <SortHeader
                          label="Category"
                          active={sortKey === 'category'}
                          dir={sortDir}
                          onClick={() => toggleSort('category')}
                        />
                        <SortHeader
                          label="Price"
                          active={sortKey === 'price_minor'}
                          dir={sortDir}
                          onClick={() => toggleSort('price_minor')}
                        />
                        <SortHeader
                          label="Availability"
                          active={sortKey === 'available'}
                          dir={sortDir}
                          onClick={() => toggleSort('available')}
                        />
                        <th className="px-4 py-3 text-right text-[11px] font-bold tracking-wide text-stone-500 uppercase">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 bg-[#FFFFFF]">
                      {filteredItems.length === 0 && (
                        <tr>
                          <td colSpan={5} className="bg-[#FFFFFF] px-4 py-12 text-center text-stone-500">
                            {query || categoryFilter !== 'all' || availabilityFilter !== 'all'
                              ? 'No items match your search or filters.'
                              : 'No menu items yet.'}
                          </td>
                        </tr>
                      )}
                      {filteredItems.map((item) => (
                        <tr
                          key={item.id}
                          className={`bg-[#FFFFFF] text-stone-900 hover:bg-stone-50 ${!item.is_available ? 'bg-amber-50' : ''}`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                                {item.image_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={item.image_url} alt="" className="h-full w-full object-cover" />
                                ) : (
                                  <div className="grid h-full place-items-center text-stone-300">
                                    <ImagePlus size={14} />
                                  </div>
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-stone-900">{item.name}</p>
                                {item.description ? (
                                  <p className="mt-0.5 line-clamp-1 text-xs text-stone-500">{item.description}</p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-stone-600">{item.category_name || item.category_id}</td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-stone-900">{moneyPkr(item.price_minor)}</td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                                item.is_available
                                  ? 'bg-emerald-100 text-emerald-950 ring-emerald-300'
                                  : 'bg-amber-100 text-amber-950 ring-amber-300'
                              }`}
                            >
                              {item.is_available ? <Eye size={12} /> : <EyeOff size={12} />}
                              {item.is_available ? 'Visible' : 'Hidden'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => startChangePhoto(item)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
                                title="Upload or replace photo"
                              >
                                <ImagePlus size={12} />
                                Photo
                              </button>
                              {item.is_available ? (
                                <button
                                  type="button"
                                  onClick={() => void toggleAvailable(item)}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-50"
                                  title="Hide from customer menu"
                                >
                                  <EyeOff size={12} />
                                  Hide
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void toggleAvailable(item)}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-950 hover:bg-emerald-100 disabled:opacity-50"
                                  title="Show on customer menu"
                                >
                                  <Eye size={12} />
                                  Show
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void removeItem(item)}
                                disabled={busy}
                                className="inline-flex items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-800 hover:bg-rose-100 disabled:opacity-50"
                                title="Remove from menu"
                              >
                                <Trash2 size={12} />
                                Remove
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {tab === 'orders' && (
            <section className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                    statusFilter === 'all' ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 ring-1 ring-stone-300'
                  }`}
                >
                  All
                </button>
                {ORDER_STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset transition ${
                      statusFilter === s ? STATUS_TONE[s] : 'bg-white text-stone-600 ring-stone-300 hover:bg-stone-50'
                    }`}
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>

              <div className="space-y-3 md:hidden">
                {filteredOrders.length === 0 && (
                  <p className="rounded-2xl border border-stone-200 bg-[#FFFFFF] px-4 py-10 text-center text-sm text-stone-500">
                    {query || statusFilter !== 'all' ? 'No orders match your search or filter.' : 'No orders yet.'}
                  </p>
                )}
                {filteredOrders.map((o) => (
                  <article key={o.id} className="rounded-2xl border border-stone-200 bg-[#FFFFFF] p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-stone-900">{o.order_number}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{formatWhen(o.created_at)}</p>
                      </div>
                      <p className="font-bold tabular-nums text-stone-900">{moneyPkr(o.total_minor)}</p>
                    </div>
                    <p className="mt-2 text-sm text-stone-800">
                      {o.customer?.name || '—'} · {o.customer?.phone_number}
                    </p>
                    <p className="mt-1 text-xs text-stone-500">
                      {(o.items || [])
                        .slice(0, 2)
                        .map((i) => `${i.quantity}× ${i.name}`)
                        .join(', ')}
                      {(o.items || []).length > 2 ? ` +${(o.items || []).length - 2}` : ''}
                    </p>
                    <select
                      value={o.status}
                      onChange={(e) => void setStatus(o, e.target.value)}
                      disabled={busy}
                      className={`mt-3 w-full rounded-lg border px-3 py-2.5 text-xs font-bold outline-none disabled:opacity-50 ${
                        STATUS_SELECT_TONE[o.status] || 'border-stone-300 bg-[#FFFFFF]'
                      }`}
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-[#FFFFFF] shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50">
                      <tr>
                        <SortHeader
                          label="Order / time"
                          active={sortKey === 'created_at'}
                          dir={sortDir}
                          onClick={() => toggleSort('created_at')}
                        />
                        <SortHeader
                          label="Customer"
                          active={sortKey === 'customer'}
                          dir={sortDir}
                          onClick={() => toggleSort('customer')}
                        />
                        <th className="px-4 py-3 text-[11px] font-bold tracking-wide text-stone-500 uppercase">Items</th>
                        <SortHeader
                          label="Total"
                          active={sortKey === 'total_minor'}
                          dir={sortDir}
                          onClick={() => toggleSort('total_minor')}
                        />
                        <SortHeader
                          label="Status"
                          active={sortKey === 'status'}
                          dir={sortDir}
                          onClick={() => toggleSort('status')}
                        />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 bg-[#FFFFFF]">
                      {filteredOrders.length === 0 && (
                        <tr>
                          <td colSpan={5} className="bg-[#FFFFFF] px-4 py-12 text-center text-stone-500">
                            {query || statusFilter !== 'all' ? 'No orders match your search or filter.' : 'No orders yet.'}
                          </td>
                        </tr>
                      )}
                      {filteredOrders.map((o) => (
                        <tr key={o.id} className="bg-[#FFFFFF] text-stone-900 hover:bg-stone-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-stone-900">{o.order_number}</p>
                            <p className="text-xs text-stone-500">
                              {fulfillmentLabel(o.fulfillment_type)} · {o.payment_method} · {formatWhen(o.created_at)}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-stone-900">{o.customer?.name || '—'}</p>
                            <p className="text-xs text-stone-500">{o.customer?.phone_number}</p>
                          </td>
                          <td className="max-w-[220px] px-4 py-3 text-xs text-stone-600">
                            {(o.items || [])
                              .slice(0, 3)
                              .map((i) => `${i.quantity}× ${i.name}`)
                              .join(', ')}
                            {(o.items || []).length > 3 ? ` +${(o.items || []).length - 3}` : ''}
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-stone-900">{moneyPkr(o.total_minor)}</td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1.5">
                              <StatusPill status={o.status} />
                              <select
                                value={o.status}
                                onChange={(e) => void setStatus(o, e.target.value)}
                                disabled={busy}
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#E4002B]/20 disabled:opacity-50 ${
                                  STATUS_SELECT_TONE[o.status] || 'border-stone-300 bg-[#FFFFFF]'
                                }`}
                              >
                                {ORDER_STATUSES.map((s) => (
                                  <option key={s} value={s}>
                                    {STATUS_LABEL[s]}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {tab === 'users' && (
            <section className="space-y-3">
              <div className="space-y-3 md:hidden">
                {filteredCustomers.length === 0 && (
                  <p className="rounded-2xl border border-stone-200 bg-[#FFFFFF] px-4 py-10 text-center text-sm text-stone-500">
                    {query ? 'No customers match your search.' : 'No customers yet.'}
                  </p>
                )}
                {filteredCustomers.map((c) => (
                  <article key={c.id} className="rounded-2xl border border-stone-200 bg-[#FFFFFF] p-4 shadow-sm">
                    <p className="font-semibold text-stone-900">{c.name || '—'}</p>
                    <p className="mt-1 text-sm tabular-nums text-stone-800">{c.phone_number}</p>
                    <p className="mt-1 text-xs text-stone-500">{c.email || 'No email'} · Joined {formatWhen(c.created_at)}</p>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-[#FFFFFF] shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50">
                      <tr>
                        <SortHeader label="Name" active={sortKey === 'name'} dir={sortDir} onClick={() => toggleSort('name')} />
                        <SortHeader
                          label="Phone"
                          active={sortKey === 'phone_number'}
                          dir={sortDir}
                          onClick={() => toggleSort('phone_number')}
                        />
                        <SortHeader label="Email" active={sortKey === 'email'} dir={sortDir} onClick={() => toggleSort('email')} />
                        <SortHeader
                          label="Joined"
                          active={sortKey === 'created_at'}
                          dir={sortDir}
                          onClick={() => toggleSort('created_at')}
                        />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 bg-[#FFFFFF]">
                      {filteredCustomers.length === 0 && (
                        <tr>
                          <td colSpan={4} className="bg-[#FFFFFF] px-4 py-12 text-center text-stone-500">
                            {query ? 'No customers match your search.' : 'No customers yet.'}
                          </td>
                        </tr>
                      )}
                      {filteredCustomers.map((c) => (
                        <tr key={c.id} className="bg-[#FFFFFF] text-stone-900 hover:bg-stone-50">
                          <td className="px-4 py-3 font-semibold text-stone-900">{c.name || '—'}</td>
                          <td className="px-4 py-3 tabular-nums text-stone-800">{c.phone_number}</td>
                          <td className="px-4 py-3 text-stone-600">{c.email || '—'}</td>
                          <td className="px-4 py-3 text-stone-500">{formatWhen(c.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {tab === 'admins' && (
            <section className="space-y-4">
              <form
                onSubmit={addAdmin}
                className="grid gap-3 rounded-xl border border-stone-200 bg-[#FFFFFF] p-5 shadow-sm md:grid-cols-2"
              >
                <h2 className="md:col-span-2 text-sm font-bold text-stone-900">Add admin</h2>
                <input
                  required
                  placeholder="Name"
                  value={adminForm.name}
                  onChange={(e) => setAdminForm({ ...adminForm, name: e.target.value })}
                  className={fieldCls}
                />
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={adminForm.email}
                  onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })}
                  className={fieldCls}
                />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Temporary password (min 8 chars)"
                  value={adminForm.password}
                  onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })}
                  className={`${fieldCls} md:col-span-2`}
                />
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-lg bg-[#E4002B] px-4 py-2 text-xs font-bold text-white hover:bg-[#c20024] disabled:opacity-60"
                  >
                    Create admin
                  </button>
                </div>
              </form>

              <div className="overflow-hidden rounded-xl border border-stone-200 bg-[#FFFFFF] shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold tracking-wide text-stone-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {admins
                        .filter((a) => matchesQuery(`${a.name || ''} ${a.email}`, query))
                        .map((a) => (
                          <tr key={a.id} className="bg-[#FFFFFF]">
                            <td className="px-4 py-3 font-semibold text-stone-900">{a.name || '—'}</td>
                            <td className="px-4 py-3 text-stone-700">{a.email}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-inset ${
                                  a.is_active
                                    ? 'bg-emerald-100 text-emerald-950 ring-emerald-300'
                                    : 'bg-stone-100 text-stone-600 ring-stone-300'
                                }`}
                              >
                                {a.is_active ? 'Active' : 'Disabled'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                disabled={busy || a.email === me?.email}
                                onClick={() => void toggleAdminActive(a)}
                                className="rounded-md border border-stone-300 px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-40"
                              >
                                {a.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
