'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check, Copy, MessageCircle, Phone, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useMenu } from '@/context/MenuContext';
import { STATUS_LABELS, posStatusNote, type OrderStatus } from '@/context/OrderContext';
import { openOrderWhatsApp } from '@/lib/orderWhatsApp';
import { ApiError, formatMoney, orderApi, type ApiOrder } from '@/lib/api';
import { PAYMENT_LABELS } from '@/config/ordering';
import { siteConfig } from '@/config/site';
import PhoneLogin from '@/components/auth/PhoneLogin';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

const FULFILLMENT_LABEL = { delivery: 'Delivery', pickup: 'Pickup', dine_in: 'Dine In' } as const;
const TERMINAL: OrderStatus[] = ['completed', 'cancelled'];

function timelineFor(f: ApiOrder['fulfillment_type']): OrderStatus[] {
  return f === 'delivery'
    ? ['placed', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'completed']
    : ['placed', 'accepted', 'preparing', 'ready', 'completed'];
}

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { status: authStatus } = useAuth();
  const { replaceCart } = useCart();
  const { findItem, currencyScale } = useMenu();
  const [order, setOrder] = useState<ApiOrder | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'not_found' | 'error'>('loading');
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    try {
      const { order: o } = await orderApi.get(id);
      setOrder(o);
      setState('ready');
    } catch (err) {
      setState(err instanceof ApiError && err.status === 404 ? 'not_found' : 'error');
    }
  }, [id]);

  useEffect(() => {
    if (authStatus === 'authenticated') void load();
  }, [authStatus, load]);

  // Light polling for status changes while the order is active and the tab is visible.
  useEffect(() => {
    if (!order || TERMINAL.includes(order.status)) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 20_000);
    return () => window.clearInterval(t);
  }, [order, load]);

  const money = (m: number) => formatMoney(m, currencyScale);

  if (authStatus === 'loading' || (authStatus === 'authenticated' && state === 'loading')) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center pt-20">
        <LoadingSpinner />
      </div>
    );
  }

  if (authStatus === 'anonymous') {
    return (
      <div className="mx-auto max-w-lg px-4 pb-10 pt-24">
        <h1 className="mb-4 text-2xl font-bold">Sign in to see your order</h1>
        <PhoneLogin subtitle="Use the number you ordered with. We’ll send a code on WhatsApp." />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-4 pt-20 text-center md:pt-24">
        <h1 className="text-2xl font-bold">{state === 'error' ? 'Could not load order' : 'Order not found'}</h1>
        <p className="mt-2 text-your-ink">
          {state === 'error' ? 'Please check your connection and try again.' : 'Check the order ID — you can only see orders placed with your number.'}
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/track" className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white">
            My Orders
          </Link>
          <Link href="/menu" className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
            Menu
          </Link>
        </div>
      </div>
    );
  }

  const steps = timelineFor(order.fulfillment_type);
  const currentIdx = steps.indexOf(order.status);
  const cancelled = order.status === 'cancelled';
  const note = posStatusNote(order);

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  };

  const reorder = () => {
    replaceCart(
      order.items.map((i) => {
        const opt = i.options[0];
        const menuItem = findItem(i.menu_item_id);
        return {
          id: opt ? `${i.menu_item_id}-${opt.name}` : String(i.menu_item_id),
          name: i.name,
          price: i.unit_price_minor / 10 ** currencyScale,
          unitPriceMinor: i.unit_price_minor, // re-validated by the server at checkout
          image: menuItem?.menu_img,
          quantity: i.quantity,
          menuItemId: i.menu_item_id,
          optionIds: i.options.map((o) => o.id),
        };
      }),
      true,
    );
    router.push('/menu');
  };

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-8 md:px-6">
        <Link href="/track" className="mb-4 inline-flex items-center gap-2 text-sm font-semibold hover:text-your-orange">
          <ArrowLeft size={16} /> My orders
        </Link>

        <div className="rounded-xl border border-gray-100 p-5" data-testid="order-confirmation">
          <p className="text-xs font-bold uppercase tracking-wide text-your-orange">
            {cancelled ? 'Order cancelled' : 'Order received'}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-bold text-your-black" data-testid="order-number">
              {order.order_number}
            </h1>
            <button
              type="button"
              onClick={copyId}
              className="inline-flex items-center gap-1 rounded-md border border-gray-200 px-2 py-1 text-xs font-bold uppercase text-your-ink hover:border-your-orange"
            >
              <Copy size={12} />
              {copied ? 'Copied' : 'Copy ID'}
            </button>
          </div>
          <p className="mt-1 text-sm text-your-ink" data-testid="order-status">
            {FULFILLMENT_LABEL[order.fulfillment_type]} · {STATUS_LABELS[order.status]} ·{' '}
            {PAYMENT_LABELS[order.payment_method] ?? order.payment_method} ({order.payment_status === 'paid' ? 'paid' : 'pay on receipt'})
          </p>
          {note && <p className="mt-3 text-sm text-your-ink">{note}</p>}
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
          {cancelled ? (
            <p className="flex items-center gap-2 font-semibold text-your-orange">
              <X size={18} /> This order was cancelled. Please call us if you have questions.
            </p>
          ) : (
            <ol className="space-y-0">
              {steps.map((s, i) => {
                const done = i <= currentIdx;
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
                        <span className={`min-h-[28px] w-0.5 flex-1 ${done ? 'bg-your-orange' : 'bg-gray-200'}`} />
                      )}
                    </div>
                    <div className={`pb-6 ${active ? 'font-bold text-your-black' : 'text-your-ink'}`}>
                      <p className="pt-1.5">
                        {s === 'completed' && order.fulfillment_type === 'delivery' ? 'Delivered' : STATUS_LABELS[s]}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="mt-8 rounded-xl border border-gray-100 p-5">
          <h2 className="font-bold uppercase">Items</h2>
          <ul className="mt-3 divide-y divide-gray-100">
            {order.items.map((i, idx) => (
              <li key={`${i.menu_item_id}-${idx}`} className="flex justify-between py-2 text-sm">
                <span>
                  {i.quantity}× {i.name}
                </span>
                <span className="font-semibold">{money(i.line_total_minor)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{money(order.subtotal_minor)}</span>
            </div>
            {order.fulfillment_type === 'delivery' && (
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>{order.delivery_fee_minor === 0 ? 'FREE' : money(order.delivery_fee_minor)}</span>
              </div>
            )}
            {order.tax_minor > 0 && (
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{money(order.tax_minor)}</span>
              </div>
            )}
            <div className="flex justify-between font-bold">
              <span>Total</span>
              <span data-testid="order-total">{money(order.total_minor)}</span>
            </div>
          </div>
          {(order.allergy_notes || order.notes) && (
            <div className="mt-3 border-t border-gray-100 pt-3 text-sm text-your-ink">
              {order.allergy_notes ? <p>Allergies: {order.allergy_notes}</p> : null}
              {order.notes ? <p>Notes: {order.notes}</p> : null}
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
