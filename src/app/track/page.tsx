'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PackageSearch, RotateCcw } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useMenu } from '@/context/MenuContext';
import { useOrder, STATUS_LABELS } from '@/context/OrderContext';
import { formatMoney, type ApiOrder } from '@/lib/api';
import PhoneLogin from '@/components/auth/PhoneLogin';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

const FULFILLMENT_LABEL = { delivery: 'Delivery', pickup: 'Takeaway', dine_in: 'Dine in' } as const;

export default function TrackOrderPage() {
  const router = useRouter();
  const { status: authStatus } = useAuth();
  const { orders, ordersStatus, refreshOrders } = useOrder();
  const { replaceCart } = useCart();
  const { findItem, currencyScale } = useMenu();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = query.trim().toUpperCase();
    if (!id) {
      setError('Enter an order ID (e.g. OZ-7K3M9Q)');
      return;
    }
    setError('');
    router.push(`/order/${encodeURIComponent(id)}`);
  };

  const reorder = (o: ApiOrder) => {
    replaceCart(
      o.items.map((i) => ({
        id: i.options[0] ? `${i.menu_item_id}-${i.options[0].name}` : String(i.menu_item_id),
        name: i.name,
        price: i.unit_price_minor / 10 ** currencyScale,
        unitPriceMinor: i.unit_price_minor,
        image: findItem(i.menu_item_id)?.menu_img,
        quantity: i.quantity,
        menuItemId: i.menu_item_id,
        optionIds: i.options.map((x) => x.id),
      })),
      true,
    );
    router.push('/menu');
  };

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-10 md:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-your-orange/10 text-your-orange">
            <PackageSearch size={24} />
          </span>
          <div>
            <h1 className="text-3xl font-bold text-your-black">My Orders</h1>
            <p className="text-sm text-your-ink">Track an order or reorder a favourite</p>
          </div>
        </div>

        {authStatus === 'loading' && <LoadingSpinner />}
        {authStatus === 'anonymous' && (
          <div className="mt-8">
            <PhoneLogin subtitle="Sign in with the number you ordered with to see your orders." />
          </div>
        )}

        {authStatus === 'authenticated' && (
          <>
            <form onSubmit={submit} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="OZ-7K3M9Q"
                className="flex-1 rounded-lg border border-gray-200 px-4 py-3 font-semibold uppercase outline-none focus:border-your-orange"
              />
              <button type="submit" className="rounded-md bg-your-orange px-6 py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark">
                Track
              </button>
            </form>
            {error && <p className="mt-2 text-sm font-semibold text-your-orange">{error}</p>}

            <div className="mt-10">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold uppercase text-your-black">Recent orders</h2>
                <button type="button" onClick={() => void refreshOrders()} className="text-xs font-bold uppercase text-your-orange">
                  Refresh
                </button>
              </div>
              {ordersStatus === 'loading' && orders.length === 0 ? (
                <LoadingSpinner />
              ) : ordersStatus === 'error' ? (
                <p className="mt-4 text-sm text-your-orange">Could not load your orders. Please try again.</p>
              ) : orders.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-gray-200 p-8 text-center">
                  <p className="text-your-ink">No orders yet.</p>
                  <Link href="/menu" className="mt-4 inline-flex rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white">
                    Start ordering
                  </Link>
                </div>
              ) : (
                <ul className="mt-4 space-y-3" data-testid="order-history">
                  {orders.map((o) => (
                    <li
                      key={o.id}
                      className="flex flex-col gap-3 rounded-xl border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Link href={`/order/${o.order_number}`} className="min-w-0 flex-1 hover:opacity-80">
                        <p className="font-bold text-your-black">{o.order_number}</p>
                        <p className="text-sm text-your-ink">
                          {FULFILLMENT_LABEL[o.fulfillment_type]} · {STATUS_LABELS[o.status]} ·{' '}
                          {formatMoney(o.total_minor, currencyScale)}
                        </p>
                        <p className="mt-0.5 text-xs text-your-ink">{new Date(o.created_at).toLocaleString()}</p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => reorder(o)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-md border border-gray-200 px-3 py-2 text-xs font-bold uppercase hover:border-your-orange"
                      >
                        <RotateCcw size={14} />
                        Reorder
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
