'use client';

import { useEffect, use } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import { useOrder, STATUS_LABELS, type OrderStatus } from '@/context/OrderContext';

function timelineFor(fulfillment: 'delivery' | 'dinein'): OrderStatus[] {
  if (fulfillment === 'dinein') {
    return ['placed', 'confirmed', 'preparing', 'ready', 'completed'];
  }
  return ['placed', 'confirmed', 'preparing', 'ready', 'on_the_way', 'delivered'];
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { getOrder, advanceOrderDemo } = useOrder();
  const order = getOrder(id);

  // Demo: auto-advance status every few seconds while viewing
  useEffect(() => {
    if (!order) return;
    if (order.status === 'delivered' || order.status === 'completed') return;
    const t = window.setInterval(() => advanceOrderDemo(order.id), 4000);
    return () => window.clearInterval(t);
  }, [order, advanceOrderDemo]);

  if (!order) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 pt-20 text-center md:pt-24">
        <h1 className="text-2xl font-bold">Order not found</h1>
        <p className="mt-2 text-your-ink">Check the ID or track from the menu.</p>
        <div className="mt-6 flex gap-3">
          <Link href="/track" className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white">
            Track Order
          </Link>
          <Link href="/menu" className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
            Menu
          </Link>
        </div>
      </div>
    );
  }

  const steps = timelineFor(order.fulfillment);
  const currentIdx = steps.indexOf(order.status === 'completed' && order.fulfillment === 'delivery' ? 'delivered' : order.status);

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-8 md:px-6">
        <Link href="/track" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold hover:text-your-orange">
          <ArrowLeft size={16} /> Track orders
        </Link>

        <div className="rounded-xl border border-gray-100 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-your-orange">Order placed</p>
          <h1 className="mt-1 text-3xl font-bold text-your-black">{order.id}</h1>
          <p className="mt-1 text-sm capitalize text-your-ink">
            {order.fulfillment === 'delivery' ? 'Delivery' : 'Dine In'} · {STATUS_LABELS[order.status]}
          </p>
        </div>

        <div className="mt-8">
          <h2 className="mb-4 text-lg font-bold uppercase">Status</h2>
          <ol className="space-y-0">
            {steps.map((s, i) => {
              const done = i <= currentIdx || order.status === 'completed';
              const active = i === currentIdx;
              return (
                <li key={s} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        done ? 'bg-your-orange text-white' : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {done ? <Check size={16} /> : i + 1}
                    </span>
                    {i < steps.length - 1 && (
                      <span className={`w-0.5 flex-1 min-h-[28px] ${done ? 'bg-your-orange' : 'bg-gray-200'}`} />
                    )}
                  </div>
                  <div className={`pb-6 ${active ? 'font-bold text-your-black' : 'text-your-ink'}`}>
                    <p className="pt-1.5">{STATUS_LABELS[s]}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            onClick={() => advanceOrderDemo(order.id)}
            className="mt-2 text-xs font-bold uppercase text-your-orange"
          >
            Advance status (demo)
          </button>
        </div>

        <div className="mt-8 rounded-xl border border-gray-100 p-5">
          <h2 className="font-bold uppercase">Items</h2>
          <ul className="mt-3 divide-y divide-gray-100">
            {order.items.map((i) => (
              <li key={i.id} className="flex justify-between py-2 text-sm">
                <span>
                  {i.quantity}× {i.name}
                </span>
                <span className="font-semibold">Rs. {(i.price * i.quantity).toFixed(0)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex justify-between border-t border-gray-100 pt-3 font-bold">
            <span>Total</span>
            <span>Rs. {order.total.toFixed(0)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/menu" className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white">
            Order again
          </Link>
          <Link href="/" className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
