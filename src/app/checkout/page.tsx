'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useOrder, type PaymentMethod } from '@/context/OrderContext';

type Step = 'details' | 'payment' | 'review';

const PAYMENTS: { id: PaymentMethod; label: string; hint: string }[] = [
  { id: 'cash', label: 'Cash on delivery / counter', hint: 'Pay when you receive' },
  { id: 'jazzcash', label: 'JazzCash', hint: 'Demo only — no real charge' },
  { id: 'easypaisa', label: 'EasyPaisa', hint: 'Demo only — no real charge' },
  { id: 'card', label: 'Card', hint: 'Demo only — no real charge' },
];

export default function CheckoutPage() {
  const router = useRouter();
  const { items, subtotal, clearCart } = useCart();
  const {
    fulfillment,
    setFulfillment,
    customer,
    setCustomer,
    payment,
    setPayment,
    placeOrder,
  } = useOrder();
  const [step, setStep] = useState<Step>('details');
  const [error, setError] = useState('');

  const deliveryFee = fulfillment === 'delivery' ? (subtotal >= 1500 ? 0 : 99) : 0;
  const total = subtotal + deliveryFee;

  const steps = useMemo(
    () =>
      [
        { id: 'details' as const, label: 'Details' },
        { id: 'payment' as const, label: 'Payment' },
        { id: 'review' as const, label: 'Review' },
      ] as const,
    [],
  );

  if (items.length === 0) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 pt-20 text-center md:pt-24">
        <h1 className="text-2xl font-bold text-your-black">Your bucket is empty</h1>
        <p className="mt-2 text-your-ink">Add items from the menu to checkout.</p>
        <Link href="/menu" className="mt-6 rounded-md bg-your-orange px-6 py-3 text-sm font-bold uppercase text-white">
          Browse Menu
        </Link>
      </div>
    );
  }

  const validateDetails = () => {
    if (!customer.name.trim()) return 'Enter your name';
    if (!customer.phone.trim() || customer.phone.replace(/\D/g, '').length < 10) {
      return 'Enter a valid phone number';
    }
    if (fulfillment === 'delivery' && !customer.address.trim()) {
      return 'Enter your delivery address';
    }
    return '';
  };

  const next = () => {
    setError('');
    if (step === 'details') {
      const err = validateDetails();
      if (err) {
        setError(err);
        return;
      }
      setStep('payment');
      return;
    }
    if (step === 'payment') {
      setStep('review');
      return;
    }
  };

  const back = () => {
    setError('');
    if (step === 'payment') setStep('details');
    else if (step === 'review') setStep('payment');
    else router.push('/menu');
  };

  const confirm = () => {
    const order = placeOrder(items, subtotal);
    clearCart();
    router.push(`/order/${order.id}`);
  };

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6">
        <button
          type="button"
          onClick={back}
          className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-your-black hover:text-your-orange"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <h1 className="text-3xl font-bold text-your-black">Checkout</h1>
        <p className="mt-1 text-sm capitalize text-your-ink">
          {fulfillment === 'delivery' ? 'Delivery' : 'Dine In'} · demo flow (no backend)
        </p>

        <div className="mt-6 flex gap-2">
          {steps.map((s, i) => {
            const active = s.id === step;
            const done = steps.findIndex((x) => x.id === step) > i;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  const cur = steps.findIndex((x) => x.id === step);
                  if (i < cur) setStep(s.id);
                }}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2.5 text-xs font-bold uppercase ${
                  active
                    ? 'border-your-orange bg-your-orange/5 text-your-orange'
                    : done
                      ? 'border-gray-200 text-your-black'
                      : 'border-gray-100 text-gray-400'
                }`}
              >
                {done ? <Check size={14} className="text-your-orange" /> : null}
                {s.label}
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_280px]">
          <div>
            {step === 'details' && (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillment('delivery')}
                    className={`flex-1 rounded-lg border py-3 text-sm font-bold uppercase ${
                      fulfillment === 'delivery' ? 'border-your-orange text-your-orange' : 'border-gray-200'
                    }`}
                  >
                    Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment('dinein')}
                    className={`flex-1 rounded-lg border py-3 text-sm font-bold uppercase ${
                      fulfillment === 'dinein' ? 'border-your-orange text-your-orange' : 'border-gray-200'
                    }`}
                  >
                    Dine In
                  </button>
                </div>

                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Name</span>
                  <input
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
                    value={customer.name}
                    onChange={(e) => setCustomer({ name: e.target.value })}
                    placeholder="Your name"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Phone</span>
                  <input
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
                    value={customer.phone}
                    onChange={(e) => setCustomer({ phone: e.target.value })}
                    placeholder="03XX XXX XXXX"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Email (optional)</span>
                  <input
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
                    value={customer.email}
                    onChange={(e) => setCustomer({ email: e.target.value })}
                    placeholder="you@email.com"
                  />
                </label>
                {fulfillment === 'delivery' && (
                  <label className="block">
                    <span className="mb-1 block text-sm font-semibold">Delivery address</span>
                    <textarea
                      className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
                      rows={3}
                      value={customer.address}
                      onChange={(e) => setCustomer({ address: e.target.value })}
                      placeholder="House / street, area"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Order notes (optional)</span>
                  <textarea
                    className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
                    rows={2}
                    value={customer.notes}
                    onChange={(e) => setCustomer({ notes: e.target.value })}
                    placeholder="Extra sauce, no onions…"
                  />
                </label>
              </div>
            )}

            {step === 'payment' && (
              <div className="space-y-3">
                {PAYMENTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPayment(p.id)}
                    className={`flex w-full flex-col rounded-lg border px-4 py-4 text-left ${
                      payment === p.id ? 'border-your-orange bg-your-orange/5' : 'border-gray-200'
                    }`}
                  >
                    <span className="font-bold text-your-black">{p.label}</span>
                    <span className="text-sm text-your-ink">{p.hint}</span>
                  </button>
                ))}
              </div>
            )}

            {step === 'review' && (
              <div className="space-y-4 rounded-xl border border-gray-100 p-4">
                <div>
                  <p className="text-xs font-bold uppercase text-your-ink">Customer</p>
                  <p className="font-semibold text-your-black">{customer.name}</p>
                  <p className="text-sm text-your-ink">{customer.phone}</p>
                  {fulfillment === 'delivery' && (
                    <p className="mt-1 text-sm text-your-ink">{customer.address}</p>
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-your-ink">Payment</p>
                  <p className="font-semibold capitalize text-your-black">{payment}</p>
                </div>
                <ul className="divide-y divide-gray-100 border-t border-gray-100">
                  {items.map((i) => (
                    <li key={i.id} className="flex justify-between py-3 text-sm">
                      <span>
                        {i.quantity}× {i.name}
                      </span>
                      <span className="font-semibold">Rs. {(i.price * i.quantity).toFixed(0)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {error && <p className="mt-4 text-sm font-semibold text-your-orange">{error}</p>}

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={back}
                className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase"
              >
                Back
              </button>
              {step !== 'review' ? (
                <button
                  type="button"
                  onClick={next}
                  className="flex-1 rounded-md bg-your-orange py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  onClick={confirm}
                  className="flex-1 rounded-md bg-your-orange py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark"
                >
                  Place Order · Rs. {total.toFixed(0)}
                </button>
              )}
            </div>
          </div>

          <aside className="h-fit rounded-xl border border-gray-100 bg-[#FAFAFA] p-4">
            <h2 className="font-bold uppercase text-your-black">Order summary</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>Rs. {subtotal.toFixed(0)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery</span>
                <span>{deliveryFee === 0 ? 'FREE' : `Rs. ${deliveryFee}`}</span>
              </div>
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold">
                <span>Total</span>
                <span>Rs. {total.toFixed(0)}</span>
              </div>
            </div>
            <Link href="/menu" className="mt-4 block text-center text-xs font-bold uppercase text-your-orange">
              Add more items
            </Link>
          </aside>
        </div>
      </div>
    </div>
  );
}
