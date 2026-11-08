'use client';

import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useOrder, FULFILLMENT_LABELS } from '@/context/OrderContext';

/** Sticky mobile cart CTA — premium floating bar */
export default function MobileCartBar() {
  const router = useRouter();
  const { itemCount, subtotal, openCart, isOpen } = useCart();
  const { fulfillment } = useOrder();

  if (itemCount === 0 || isOpen) return null;

  return (
    <div className="fixed inset-x-0 bottom-3 z-[80] px-3 md:hidden">
      <button
        type="button"
        onClick={() => {
          openCart();
        }}
        className="mobile-cart-pill flex w-full items-center justify-between gap-3 rounded-[22px] bg-your-orange px-3 py-2.5 text-white shadow-[0_20px_40px_rgba(228,0,43,0.28)] active:scale-[0.99]"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/20">
            <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/20 text-[11px] font-bold">
              {itemCount}
            </span>
          </span>
          <span className="min-w-0 text-left leading-none">
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-white/80">
              {FULFILLMENT_LABELS[fulfillment]}
            </span>
            <span className="mt-1 block text-sm font-bold uppercase tracking-wide">Your Bucket</span>
          </span>
        </span>

        <span className="flex items-center gap-2">
          <span className="text-sm font-extrabold">Rs. {subtotal.toFixed(0)}</span>
          <span className="rounded-full bg-white/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wide">
            View
          </span>
        </span>
      </button>
    </div>
  );
}
