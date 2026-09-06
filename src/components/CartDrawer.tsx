'use client';

import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import KfcStripes from '@/components/KfcStripes';

export default function CartDrawer() {
  const { items, isOpen, closeCart, updateQuantity, removeItem, subtotal, itemCount, clearCart } =
    useCart();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Your bucket">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close cart" onClick={closeCart} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="relative border-b border-gray-100 px-5 pb-4 pt-5">
          <KfcStripes className="mb-3" />
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase text-your-black">
              <ShoppingBag size={22} className="text-your-orange" />
              Your Bucket ({itemCount})
            </h2>
            <button
              type="button"
              onClick={closeCart}
              className="flex h-9 w-9 items-center justify-center rounded-btn bg-your-orange text-white"
              aria-label="Close"
            >
              <X size={18} strokeWidth={3} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
              <ShoppingBag size={48} className="text-gray-300" />
              <p className="font-display text-xl font-bold uppercase text-your-black">Your bucket is empty</p>
              <Link
                href="/menu"
                onClick={closeCart}
                className="rounded-btn bg-your-orange px-6 py-3 font-display text-sm font-bold uppercase text-white"
              >
                Explore Menu
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {items.map((item) => (
                <li key={item.id} className="flex gap-3 border-b border-gray-100 pb-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-btn bg-white">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt="" className="h-full w-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold uppercase leading-tight text-your-black">
                        {item.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        className="text-gray-400 hover:text-your-orange"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <p className="mt-1 font-bold text-your-orange">
                      Rs. {(item.price * item.quantity).toFixed(0)}
                    </p>
                    <div className="mt-2 inline-flex items-center overflow-hidden rounded-btn border border-[#DADCE0]">
                      <button
                        type="button"
                        className="px-2.5 py-1.5 hover:bg-gray-50"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="min-w-[2rem] text-center text-sm font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        className="px-2.5 py-1.5 hover:bg-gray-50"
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
          <div className="border-t border-gray-100 bg-white px-5 py-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="font-display text-sm font-bold uppercase text-[#5F6368]">Subtotal</span>
              <span className="font-display text-2xl font-extrabold text-your-black">
                Rs. {subtotal.toFixed(0)}
              </span>
            </div>
            <a
              href={`https://wa.me/923008805556?text=${encodeURIComponent('Hi Ozzy Bites! I want to place an order.')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mb-2 flex w-full items-center justify-center rounded-pill bg-your-orange py-3.5 font-display text-base font-bold uppercase tracking-wide text-white hover:bg-your-red-dark"
              onClick={closeCart}
            >
              Order on WhatsApp
            </a>
            <button
              type="button"
              onClick={clearCart}
              className="w-full py-2 text-center font-display text-xs font-bold uppercase tracking-wide text-[#5F6368] hover:text-your-orange"
            >
              Clear bucket
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
