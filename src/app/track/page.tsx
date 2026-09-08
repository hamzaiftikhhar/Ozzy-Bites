'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PackageSearch, RotateCcw } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useOrder, STATUS_LABELS } from '@/context/OrderContext';

export default function TrackOrderPage() {
  const router = useRouter();
  const { orders, getOrder } = useOrder();
  const { replaceCart } = useCart();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = query.trim().toUpperCase();
    if (!id) {
      setError('Enter an order ID (e.g. OZ-1234)');
      return;
    }
    const found = getOrder(id);
    if (!found) {
      setError('No order found with that ID on this device');
      return;
    }
    setError('');
    router.push(`/order/${found.id}`);
  };

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-10 md:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-your-orange/10 text-your-orange">
            <PackageSearch size={24} />
          </span>
          <div>
            <h1 className="text-3xl font-bold text-your-black">Track Order</h1>
            <p className="text-sm text-your-ink">Enter your order ID or pick a recent order</p>
          </div>
        </div>

        <form onSubmit={submit} className="mt-8 flex flex-col gap-3 sm:flex-row">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="OZ-1234"
            className="flex-1 rounded-lg border border-gray-200 px-4 py-3 font-semibold uppercase outline-none focus:border-your-orange"
          />
          <button
            type="submit"
            className="rounded-md bg-your-orange px-6 py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark"
          >
            Track
          </button>
        </form>
        {error && <p className="mt-2 text-sm font-semibold text-your-orange">{error}</p>}

        <div className="mt-10">
          <h2 className="text-lg font-bold uppercase text-your-black">Recent orders</h2>
          {orders.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-gray-200 p-8 text-center">
              <p className="text-your-ink">No orders yet on this device.</p>
              <Link
                href="/menu"
                className="mt-4 inline-flex rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white"
              >
                Start ordering
              </Link>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {orders.map((o) => (
                <li
                  key={o.id}
                  className="flex flex-col gap-3 rounded-xl border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <Link href={`/order/${o.id}`} className="min-w-0 flex-1 hover:opacity-80">
                    <p className="font-bold text-your-black">{o.id}</p>
                    <p className="text-sm capitalize text-your-ink">
                      {o.fulfillment} · {STATUS_LABELS[o.status]} · Rs. {o.total.toFixed(0)}
                    </p>
                    <p className="mt-0.5 text-xs text-your-ink">
                      {new Date(o.createdAt).toLocaleString()}
                    </p>
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      replaceCart(
                        o.items.map((i) => ({ ...i })),
                        true,
                      );
                      router.push('/menu');
                    }}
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
      </div>
    </div>
  );
}
