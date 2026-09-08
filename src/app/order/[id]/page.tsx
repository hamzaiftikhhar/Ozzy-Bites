'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, MessageCircle, Phone, ShoppingBag } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useOrder, STATUS_LABELS, type OrderStatus } from '@/context/OrderContext';
import { openOrderWhatsApp } from '@/lib/orderWhatsApp';
import { siteConfig } from '@/config/site';

function timelineFor(fulfillment: 'delivery' | 'dinein'): OrderStatus[] {
  if (fulfillment === 'dinein') {
    return ['placed', 'confirmed', 'preparing', 'ready', 'completed'];
  }
  return ['placed', 'confirmed', 'preparing', 'ready', 'on_the_way', 'delivered'];
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { getOrder, updateOrderStatus } = useOrder();
  const { replaceCart } = useCart();
  const order = getOrder(id);
  const [copied, setCopied] = useState(false);

  if (!order) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 pt-20 text-center md:pt-24">
        <h1 className="text-2xl font-bold">Order not found</h1>
        <p className="mt-2 text-your-ink">
          Orders are saved on this device. Check the ID or place a new order.
        </p>
        <div className="mt-6 flex gap-3">
          <Link
            href="/track"
            className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white"
          >
            Track Order
          </Link>
          <Link
            href="/menu"
            className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase"
          >
            Menu
          </Link>
        </div>
      </div>
    );
  }

  const steps = timelineFor(order.fulfillment);
  const currentIdx = steps.indexOf(
    order.status === 'completed' && order.fulfillment === 'delivery' ? 'delivered' : order.status,
  );

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(order.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const reorder = () => {
    replaceCart(order.items.map((i) => ({ ...i })), true);
    router.push('/menu');
  };

  const markReceived = () => {
    updateOrderStatus(
      order.id,
      order.fulfillment === 'delivery' ? 'delivered' : 'completed',
    );
  };

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-8 md:px-6">
        <Link
          href="/track"
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold hover:text-your-orange"
        >
          <ArrowLeft size={16} /> Track orders
        </Link>

        <div className="rounded-xl border border-gray-100 p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-your-orange">
            {order.sentViaWhatsApp ? 'Sent to WhatsApp' : 'Order saved'}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold text-your-black">{order.id}</h1>
            <button
              type="button"
              onClick={copyId}
              className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-xs font-bold uppercase text-your-ink hover:border-your-orange"
            >
              <Copy size={12} />
              {copied ? 'Copied' : 'Copy ID'}
            </button>
          </div>
          <p className="mt-1 text-sm capitalize text-your-ink">
            {order.fulfillment === 'delivery' ? 'Delivery' : 'Dine In'} ·{' '}
            {STATUS_LABELS[order.status]}
          </p>
          <p className="mt-3 text-sm text-your-ink">
            {order.sentViaWhatsApp
              ? 'Message opened for the kitchen. If WhatsApp did not open, tap the button below.'
              : 'Order is saved on this phone. Send it on WhatsApp so we can prepare it.'}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openOrderWhatsApp(order)}
            className="inline-flex items-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-bold uppercase text-white"
          >
            <MessageCircle size={16} />
            WhatsApp kitchen
          </button>
          <a
            href={`tel:${siteConfig.phoneE164}`}
            className="inline-flex items-center gap-2 rounded-md border border-gray-200 px-4 py-2.5 text-sm font-bold uppercase"
          >
            <Phone size={16} />
            Call {siteConfig.phoneDisplay}
          </a>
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
                      <span
                        className={`min-h-[28px] w-0.5 flex-1 ${done ? 'bg-your-orange' : 'bg-gray-200'}`}
                      />
                    )}
                  </div>
                  <div className={`pb-6 ${active ? 'font-bold text-your-black' : 'text-your-ink'}`}>
                    <p className="pt-1.5">{STATUS_LABELS[s]}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {order.status !== 'delivered' && order.status !== 'completed' && (
            <button
              type="button"
              onClick={markReceived}
              className="mt-2 text-xs font-bold uppercase text-your-orange"
            >
              Mark as received
            </button>
          )}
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
          <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>Rs. {order.subtotal.toFixed(0)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery</span>
              <span>{order.deliveryFee === 0 ? 'FREE' : `Rs. ${order.deliveryFee}`}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Total</span>
              <span>Rs. {order.total.toFixed(0)}</span>
            </div>
          </div>
          {(order.customer.allergies || order.customer.notes) && (
            <div className="mt-3 border-t border-gray-100 pt-3 text-sm text-your-ink">
              {order.customer.allergies ? <p>Allergies: {order.customer.allergies}</p> : null}
              {order.customer.notes ? <p>Notes: {order.customer.notes}</p> : null}
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reorder}
            className="inline-flex items-center gap-2 rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white"
          >
            <ShoppingBag size={16} />
            Order again
          </button>
          <Link href="/" className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
