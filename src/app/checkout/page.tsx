'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, BadgeCheck, Check, MessageCircle } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useMenu } from '@/context/MenuContext';
import { FULFILLMENT_LABELS, toApiFulfillment, useOrder, type Fulfillment } from '@/context/OrderContext';
import { estimateDeliveryFeeMinor, estimateOrderTotalMinor, estimateTaxMinor, paymentOptionsFor } from '@/config/ordering';
import { getOrderWhatsAppUrl } from '@/lib/orderWhatsApp';
import { applyCartIssues, toOrderLines } from '@/lib/cart';
import {
  ApiError,
  customerApi,
  formatMoney,
  newIdempotencyKey,
  orderApi,
  type ApiAddress,
  type CartIssue,
  type CreateOrderInput,
} from '@/lib/api';
import { siteConfig } from '@/config/site';
import PhoneLogin from '@/components/auth/PhoneLogin';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

type Step = 'details' | 'payment' | 'review';
const NEW_ADDRESS = '__new__';
const inputCls = 'w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange';

export default function CheckoutPage() {
  const router = useRouter();
  const { items, clearCart, replaceCart } = useCart();
  const { status: authStatus, customer, updateProfile } = useAuth();
  const { store, findItem, currencyScale, status: menuStatus, reload: reloadMenu } = useMenu();
  const { fulfillment, setFulfillment, payment, setPayment, rememberOrder } = useOrder();

  const [step, setStep] = useState<Step>('details');
  const [error, setError] = useState('');
  const [issues, setIssues] = useState<CartIssue[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [allergies, setAllergies] = useState('');
  const [notes, setNotes] = useState('');
  const [addresses, setAddresses] = useState<ApiAddress[]>([]);
  const [addressId, setAddressId] = useState<string>(NEW_ADDRESS);
  const [area, setArea] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [instructions, setInstructions] = useState('');

  const attempt = useRef<{ body: string; key: string } | null>(null);
  const lineMap = useRef<string[]>([]);

  // Prefill from the verified profile and saved addresses.
  useEffect(() => {
    if (authStatus !== 'authenticated' || !customer) return;
    setName((n) => n || customer.name || '');
    setEmail((e) => e || customer.email || '');
    customerApi
      .addresses()
      .then(({ addresses: list }) => {
        setAddresses(list);
        const def = list.find((a) => a.is_default) ?? list[0];
        if (def) setAddressId(def.id);
      })
      .catch(() => {});
  }, [authStatus, customer]);

  // Only offer fulfilment types / payment methods the store currently allows.
  const fulfillmentOptions = useMemo(() => {
    const f = store?.fulfillment;
    const all: Fulfillment[] = ['delivery', 'pickup', 'dinein'];
    if (!f) return all.filter((x) => x !== 'pickup');
    return all.filter((x) => (x === 'delivery' ? f.delivery : x === 'pickup' ? f.pickup : f.dine_in));
  }, [store]);
  useEffect(() => {
    if (fulfillmentOptions.length && !fulfillmentOptions.includes(fulfillment)) setFulfillment(fulfillmentOptions[0]);
  }, [fulfillmentOptions, fulfillment, setFulfillment]);

  const paymentOptions = useMemo(() => paymentOptionsFor(store), [store]);
  useEffect(() => {
    if (paymentOptions.length && !paymentOptions.some((p) => p.id === payment)) setPayment(paymentOptions[0].id);
  }, [paymentOptions, payment, setPayment]);

  const isDelivery = fulfillment === 'delivery';
  const subtotalMinor = items.reduce(
    (sum, i) => sum + (i.unitPriceMinor ?? Math.round(i.price * 10 ** currencyScale)) * i.quantity,
    0,
  );
  const deliveryFeeMinor = estimateDeliveryFeeMinor(subtotalMinor, store, isDelivery);
  const taxMinor = estimateTaxMinor(subtotalMinor, store);
  const totalMinor = estimateOrderTotalMinor(subtotalMinor, deliveryFeeMinor, store);
  const minDelivery = store?.delivery.minimum_order_minor ?? 0;
  const freeOver = store?.delivery.free_delivery_threshold_minor ?? null;
  const belowMin = isDelivery && subtotalMinor > 0 && subtotalMinor < minDelivery;
  const money = (m: number) => formatMoney(m, currencyScale);

  const steps = [
    { id: 'details' as const, label: 'Details' },
    { id: 'payment' as const, label: 'Payment' },
    { id: 'review' as const, label: 'Review' },
  ];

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

  const selectedAddress = addresses.find((a) => a.id === addressId) ?? null;

  const validateDetails = () => {
    if (authStatus !== 'authenticated') return 'Verify your mobile number to continue';
    if (!name.trim()) return 'Enter your name';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email or leave it empty';
    if (isDelivery) {
      if (addressId === NEW_ADDRESS) {
        if (store?.delivery.areas.length && !area) return 'Select your delivery area';
        if (addressLine.trim().length < 8) return 'Enter a full delivery address (house / street)';
      }
      if (subtotalMinor < minDelivery) return `Minimum delivery order is ${money(minDelivery)}`;
    }
    return '';
  };

  /** Persist profile changes / a new address, then move on. */
  const saveDetails = async () => {
    const err = validateDetails();
    if (err) {
      setError(err);
      return false;
    }
    setSaving(true);
    try {
      const nextEmail = email.trim() || null;
      if (customer && (name.trim() !== (customer.name ?? '') || nextEmail !== (customer.email ?? null))) {
        await updateProfile({ name: name.trim(), email: nextEmail ?? '' });
      }
      if (isDelivery && addressId === NEW_ADDRESS) {
        const { address } = await customerApi.createAddress({
          label: 'Home',
          address_line_1: addressLine.trim(),
          area: area || null,
          city: siteConfig.areaServedCity,
          delivery_instructions: instructions.trim() || null,
          is_default: addresses.length === 0,
        });
        setAddresses((prev) => [address, ...prev]);
        setAddressId(address.id);
      }
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save your details.');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const next = async () => {
    setError('');
    if (step === 'details') {
      if (await saveDetails()) setStep('payment');
      return;
    }
    if (step === 'payment') setStep('review');
  };

  const back = () => {
    setError('');
    if (step === 'payment') setStep('details');
    else if (step === 'review') setStep('payment');
    else router.push('/menu');
  };

  const buildBody = (): CreateOrderInput | null => {
    const { lines, lineToCartId, unresolved } = toOrderLines(items, findItem, currencyScale);
    if (unresolved.length) {
      setError(`Please remove from your bucket: ${unresolved.map((u) => u.name).join(', ')} (no longer on the menu).`);
      return null;
    }
    lineMap.current = lineToCartId;
    return {
      items: lines,
      fulfillment_type: toApiFulfillment(fulfillment),
      address_id: isDelivery ? addressId : null,
      payment_method: payment,
      notes: notes.trim() || undefined,
      allergy_notes: allergies.trim() || undefined,
      customer_name: name.trim() || undefined,
    };
  };

  const finish = async (viaWhatsApp: boolean) => {
    setError('');
    setIssues([]);
    const detailsError = validateDetails();
    if (detailsError || addressId === NEW_ADDRESS && isDelivery) {
      setError(detailsError || 'Choose a delivery address');
      setStep('details');
      return;
    }
    if (menuStatus !== 'ready') await reloadMenu();
    const body = buildBody();
    if (!body) return;

    // Same body → same Idempotency-Key, so a retry after a network error can't double-order.
    const serialized = JSON.stringify(body);
    if (!attempt.current || attempt.current.body !== serialized) {
      attempt.current = { body: serialized, key: newIdempotencyKey() };
    }
    // Open the WhatsApp tab synchronously (popup blockers), fill it once the order exists.
    const popup = viaWhatsApp ? window.open('about:blank', '_blank') : null;
    setSubmitting(true);
    try {
      const { order } = await orderApi.create(body, attempt.current.key);
      attempt.current = null;
      rememberOrder(order);
      clearCart();
      if (popup) {
        popup.opener = null;
        popup.location.href = getOrderWhatsAppUrl(order);
      }
      router.push(`/order/${order.order_number}`);
    } catch (e) {
      popup?.close();
      if (e instanceof ApiError) {
        const details = e.details as { issues?: CartIssue[] } | undefined;
        if (e.code === 'cart_changed' || e.code === 'invalid_cart') setIssues(details?.issues ?? []);
        if (e.status === 401) setStep('details');
        setError(e.status === 401 ? 'Your session expired. Please verify your number again.' : e.message);
      } else {
        setError('Could not place the order. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fixBucket = async () => {
    replaceCart(applyCartIssues(items, issues, lineMap.current, currencyScale), false);
    setIssues([]);
    setError('Your bucket was updated with the latest menu. Please review and place the order again.');
    attempt.current = null;
    await reloadMenu();
  };

  const issueText = (i: CartIssue) => {
    const label = items.find((x) => x.id === lineMap.current[i.index])?.name ?? i.name ?? 'An item';
    if (i.type === 'unavailable') return `${label} is no longer available`;
    if (i.type === 'price_changed') {
      return `${label} now costs ${money(i.current_unit_price_minor ?? 0)} (was ${money(i.expected_unit_price_minor ?? 0)})`;
    }
    return `${label}: ${i.message ?? 'needs attention'}`;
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
        <p className="mt-1 text-sm text-your-ink">
          {FULFILLMENT_LABELS[fulfillment]} · Pay when you receive your order
        </p>

        {store && !store.is_open && (
          <p className="mt-4 rounded-lg bg-your-orange/10 px-3 py-2 text-sm font-semibold text-your-orange">
            {store.closed_message || 'We are not taking online orders right now.'}
          </p>
        )}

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
                  {fulfillmentOptions.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFulfillment(f)}
                      className={`flex-1 rounded-lg border py-3 text-sm font-bold uppercase ${
                        fulfillment === f ? 'border-your-orange text-your-orange' : 'border-gray-200'
                      }`}
                    >
                      {FULFILLMENT_LABELS[f]}
                    </button>
                  ))}
                </div>

                {isDelivery && store && (
                  <p className="rounded-lg bg-[#FAFAFA] px-3 py-2 text-xs text-your-ink">
                    Delivery {money(store.delivery.fee_minor)}
                    {freeOver !== null ? ` · Free over ${money(freeOver)}` : ''} · Min order {money(minDelivery)}. We
                    deliver in {siteConfig.areaServedCity} & nearby.
                  </p>
                )}

                {authStatus === 'loading' && <LoadingSpinner />}
                {authStatus === 'anonymous' && <PhoneLogin />}

                {authStatus === 'authenticated' && customer && (
                  <>
                    <div className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-3">
                      <div>
                        <span className="block text-sm font-semibold">Phone</span>
                        <span className="text-sm text-your-ink" data-testid="verified-phone">{customer.phone_number}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-emerald-700">
                        <BadgeCheck size={16} /> Verified
                      </span>
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Name</span>
                      <input
                        className={inputCls}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Your name"
                        autoComplete="name"
                        name="name"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Email (optional)</span>
                      <input
                        className={inputCls}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@email.com"
                        type="email"
                        autoComplete="email"
                      />
                    </label>

                    {isDelivery && (
                      <div className="space-y-3">
                        <span className="block text-sm font-semibold">Delivery address</span>
                        {addresses.map((a) => (
                          <label
                            key={a.id}
                            className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-3 ${
                              addressId === a.id ? 'border-your-orange bg-your-orange/5' : 'border-gray-200'
                            }`}
                          >
                            <input
                              type="radio"
                              name="address"
                              className="mt-1 accent-[#E4002B]"
                              checked={addressId === a.id}
                              onChange={() => setAddressId(a.id)}
                            />
                            <span className="text-sm">
                              <span className="block font-semibold text-your-black">{a.label || 'Address'}</span>
                              <span className="text-your-ink">
                                {a.area ? `${a.area} · ` : ''}
                                {a.address_line_1}
                              </span>
                            </span>
                          </label>
                        ))}
                        {addresses.length > 0 && (
                          <label
                            className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-3 text-sm font-semibold ${
                              addressId === NEW_ADDRESS ? 'border-your-orange bg-your-orange/5' : 'border-gray-200'
                            }`}
                          >
                            <input
                              type="radio"
                              name="address"
                              className="accent-[#E4002B]"
                              checked={addressId === NEW_ADDRESS}
                              onChange={() => setAddressId(NEW_ADDRESS)}
                            />
                            Add a new address
                          </label>
                        )}
                        {addressId === NEW_ADDRESS && (
                          <>
                            {store?.delivery.areas.length ? (
                              <label className="block">
                                <span className="mb-1 block text-sm font-semibold">Delivery area</span>
                                <select
                                  className={`${inputCls} bg-white`}
                                  value={area}
                                  onChange={(e) => setArea(e.target.value)}
                                  name="area"
                                >
                                  <option value="">Select area</option>
                                  {store.delivery.areas.map((a) => (
                                    <option key={a} value={a}>
                                      {a}
                                    </option>
                                  ))}
                                </select>
                              </label>
                            ) : null}
                            <label className="block">
                              <span className="mb-1 block text-sm font-semibold">Full address</span>
                              <textarea
                                className={inputCls}
                                rows={3}
                                value={addressLine}
                                onChange={(e) => setAddressLine(e.target.value)}
                                placeholder="House no., street, landmark"
                                autoComplete="street-address"
                                name="address_line_1"
                              />
                            </label>
                            <label className="block">
                              <span className="mb-1 block text-sm font-semibold">Rider instructions (optional)</span>
                              <input
                                className={inputCls}
                                value={instructions}
                                onChange={(e) => setInstructions(e.target.value)}
                                placeholder="Call on arrival, gate colour…"
                              />
                            </label>
                          </>
                        )}
                      </div>
                    )}

                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Allergies (optional)</span>
                      <input
                        className={inputCls}
                        value={allergies}
                        onChange={(e) => setAllergies(e.target.value)}
                        placeholder="Nuts, dairy, gluten…"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-sm font-semibold">Order notes (optional)</span>
                      <textarea
                        className={inputCls}
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Extra sauce, no onions…"
                      />
                    </label>
                  </>
                )}
              </div>
            )}

            {step === 'payment' && (
              <div className="space-y-3">
                <p className="text-sm text-your-ink">
                  No online card charge. Choose how you want to pay when the order arrives (or at the counter).
                </p>
                {paymentOptions.map((p) => (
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
                  <p className="font-semibold text-your-black">{name}</p>
                  <p className="text-sm text-your-ink">{customer?.phone_number}</p>
                  {isDelivery && selectedAddress && (
                    <p className="mt-1 text-sm text-your-ink">
                      {selectedAddress.area ? `${selectedAddress.area} · ` : ''}
                      {selectedAddress.address_line_1}
                    </p>
                  )}
                  {allergies ? <p className="mt-1 text-sm text-your-orange">Allergies: {allergies}</p> : null}
                  {notes ? <p className="mt-1 text-sm text-your-ink">Notes: {notes}</p> : null}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-your-ink">Payment</p>
                  <p className="font-semibold capitalize text-your-black">
                    {paymentOptions.find((p) => p.id === payment)?.label || payment}
                  </p>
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
                <p className="rounded-lg bg-your-orange/5 px-3 py-2 text-xs text-your-ink">
                  Prices are confirmed by our system when you place the order. Tap{' '}
                  <strong>Place & send on WhatsApp</strong> to also message the kitchen directly.
                </p>
              </div>
            )}

            {error && (
              <p className="mt-4 text-sm font-semibold text-your-orange" role="alert" data-testid="checkout-error">
                {error}
              </p>
            )}
            {issues.length > 0 && (
              <div className="mt-3 rounded-lg border border-your-orange/30 bg-your-orange/5 p-3 text-sm" data-testid="cart-issues">
                <ul className="list-disc space-y-1 pl-5 text-your-black">
                  {issues.map((i) => (
                    <li key={`${i.index}-${i.type}`}>{issueText(i)}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => void fixBucket()}
                  className="mt-3 rounded-md bg-your-orange px-4 py-2 text-xs font-bold uppercase text-white"
                >
                  Update my bucket
                </button>
              </div>
            )}
            {belowMin && step === 'details' && (
              <p className="mt-4 text-sm font-semibold text-your-orange">
                Add {money(minDelivery - subtotalMinor)} more for delivery (min {money(minDelivery)}).
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={back} className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
                Back
              </button>
              {step !== 'review' ? (
                <button
                  type="button"
                  onClick={() => void next()}
                  disabled={(belowMin && step === 'details') || saving || authStatus !== 'authenticated'}
                  className="flex-1 rounded-md bg-your-orange py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark disabled:bg-gray-300"
                >
                  {saving ? 'Saving…' : 'Continue'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting || (store ? !store.is_open : false)}
                    onClick={() => void finish(true)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#25D366] py-3 text-sm font-bold uppercase text-white hover:brightness-95 disabled:opacity-60"
                  >
                    <MessageCircle size={18} />
                    Place & send on WhatsApp · {money(totalMinor)}
                  </button>
                  <button
                    type="button"
                    disabled={submitting || (store ? !store.is_open : false)}
                    onClick={() => void finish(false)}
                    className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase disabled:opacity-60"
                  >
                    {submitting ? 'Placing…' : 'Place order'}
                  </button>
                </>
              )}
            </div>
          </div>

          <aside className="h-fit rounded-xl border border-gray-100 bg-[#FAFAFA] p-4">
            <h2 className="font-bold uppercase text-your-black">Order summary</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{money(subtotalMinor)}</span>
              </div>
              {isDelivery && (
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{deliveryFeeMinor === 0 ? 'FREE' : money(deliveryFeeMinor)}</span>
                </div>
              )}
              {taxMinor > 0 && (
                <div className="flex justify-between">
                  <span>{store?.tax.prices_include_tax ? 'Tax (included)' : 'Tax'}</span>
                  <span>{money(taxMinor)}</span>
                </div>
              )}
              {isDelivery && freeOver !== null && subtotalMinor < freeOver && (
                <p className="text-xs text-your-ink">Add {money(freeOver - subtotalMinor)} for free delivery</p>
              )}
              <div className="flex justify-between border-t border-gray-200 pt-2 text-base font-bold">
                <span>Total</span>
                <span data-testid="checkout-total">{money(totalMinor)}</span>
              </div>
              <p className="text-[11px] text-your-ink">Estimate — final amount is confirmed when the order is placed.</p>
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
