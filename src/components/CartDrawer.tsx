'use client';

import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useOrder, FULFILLMENT_LABELS } from '@/context/OrderContext';
import { useMenu } from '@/context/MenuContext';
import { formatMoney } from '@/lib/api';
import KfcStripes from '@/components/KfcStripes';
import { PreparingFoodSketch } from '@/components/FoodSketches';

export default function CartDrawer() {
  const router = useRouter();
  const { items, isOpen, closeCart, updateQuantity, removeItem, subtotal, itemCount, clearCart } =
    useCart();
  const { fulfillment } = useOrder();
  const { store, currencyScale } = useMenu();
  const freeOver = store?.delivery.free_delivery_threshold_minor ?? null;

  if (!isOpen) return null;

  const goCheckout = () => {
    closeCart();
    router.push('/checkout');
  };

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Your bucket">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close cart" onClick={closeCart} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-[0_20px_70px_rgba(17,24,39,0.18)] dark:bg-zinc-950 dark:shadow-black/50 md:rounded-l-[28px]">
        <div className="relative border-b border-gray-100 bg-[radial-gradient(circle_at_top,_rgba(228,0,43,0.08),_transparent_60%)] px-5 pb-4 pt-5 dark:border-zinc-800">
          <KfcStripes className="mb-3" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-extrabold uppercase tracking-[-0.04em] text-your-black dark:text-white">
                Your Bucket <span className="text-your-orange">({itemCount})</span>
              </h2>
              <p className="mt-1 text-sm capitalize text-your-ink dark:text-zinc-400">
                {FULFILLMENT_LABELS[fulfillment]}
                {itemCount > 0 ? ` · ${itemCount} ${itemCount === 1 ? 'item' : 'items'} total` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={closeCart}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-your-orange text-white shadow-lg shadow-your-orange/20"
              aria-label="Close"
            >
              <X size={18} strokeWidth={3} />
            </button>
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#F4E8DC] bg-white px-3 py-2 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
            <PreparingFoodSketch className="h-16 w-16" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-your-orange">
                Fresh & hot
              </p>
              <p className="mt-1 text-sm font-semibold text-your-black">
                {itemCount > 0 ? 'Kitchen is firing up your order' : 'Add a few favorites to get started'}
              </p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <ShoppingBag size={48} className="text-gray-300 dark:text-zinc-600" />
              <p className="text-xl font-bold uppercase text-your-black dark:text-white">Your bucket is empty</p>
              <Link
                href="/menu"
                onClick={closeCart}
                className="rounded-md bg-your-orange px-6 py-3 text-sm font-bold uppercase text-white"
              >
                Explore Menu
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 border-b border-gray-100 pb-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-white">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-bold uppercase leading-tight text-your-black">{item.name}</h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-gray-400 hover:text-your-orange"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <p className="mt-1 text-sm text-your-ink dark:text-zinc-400">
                      Rs. {item.price.toFixed(0)} each
                      {item.quantity > 1 ? ` · ×${item.quantity}` : ''}
                    </p>
                    <p className="font-bold text-your-orange">
                      Rs. {(item.price * item.quantity).toFixed(0)}
                    </p>
                    <div className="mt-2 inline-flex items-center overflow-hidden rounded-md border border-[#DADCE0] dark:border-zinc-700">
                      <button
                        type="button"
                        className="px-2.5 py-1.5 hover:bg-zinc-100 dark:hover:bg-white/10"
                        aria-label={`Decrease ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-[2rem] text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        className="px-2.5 py-1.5 hover:bg-zinc-100 dark:hover:bg-white/10"
                        aria-label={`Increase ${item.name}`}
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-gray-100 bg-white px-5 py-5 dark:border-zinc-800 dark:bg-zinc-950">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold uppercase text-[#5F6368] dark:text-zinc-400">Subtotal</span>
              <span className="text-2xl font-extrabold text-your-black dark:text-white">Rs. {subtotal.toFixed(0)}</span>
            </div>
            {fulfillment === 'delivery' && (
              <p className="mb-3 text-xs text-your-ink">
                Delivery fee calculated at checkout
                {freeOver !== null ? ` (free over ${formatMoney(freeOver, currencyScale)})` : ''}
              </p>
            )}
            <button
              type="button"
              onClick={goCheckout}
              className="mb-2 flex w-full items-center justify-center rounded-full bg-your-orange py-3.5 text-base font-bold uppercase tracking-wide text-white hover:bg-your-red-dark"
            >
              Checkout
            </button>
            <button
              type="button"
              onClick={clearCart}
              className="w-full py-2 text-center text-xs font-bold uppercase tracking-wide text-[#5F6368] hover:text-your-orange"
            >
              Clear bucket
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
