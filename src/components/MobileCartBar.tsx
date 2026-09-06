'use client';

import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useOrder } from '@/context/OrderContext';

/** Sticky mobile cart CTA — KFC-style bottom bar */
export default function MobileCartBar() {
  const router = useRouter();
  const { itemCount, subtotal, openCart, isOpen } = useCart();
  const { fulfillment } = useOrder();

  if (itemCount === 0 || isOpen) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[80] border-t border-gray-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_20px_rgba(0,0,0,0.08)] md:hidden">
      <button
        type="button"
        onClick={() => {
          openCart();
        }}
        className="flex w-full items-center justify-between gap-3 rounded-full bg-your-orange px-5 py-3.5 text-white active:bg-your-red-dark"
      >
        <span className="flex items-center gap-2">
          <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-white/20 text-sm font-bold">
            {itemCount}
          </span>
          <span className="text-sm font-bold uppercase tracking-wide">View Bucket</span>
        </span>
        <span className="text-sm font-bold">Rs. {subtotal.toFixed(0)}</span>
      </button>
      <p className="mt-1 text-center text-[10px] font-semibold uppercase tracking-wide text-your-ink">
        {fulfillment === 'delivery' ? 'Delivery' : 'Dine In'} · tap to review
      </p>
    </div>
  );
}
