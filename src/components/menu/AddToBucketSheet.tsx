'use client';

import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { MenuItem, formatRs, getFromPrice } from '@/data/menuData';
import { useCart } from '@/context/CartContext';
import { useMenu } from '@/context/MenuContext';

type Props = {
  item: MenuItem;
  open: boolean;
  onClose: () => void;
};

/**
 * Shared product detail sheet — qty, size, price, add to bucket.
 * Used from menu cards and homepage rails (no menu redirect).
 */
export default function AddToBucketSheet({ item, open, onClose }: Props) {
  const [qty, setQty] = useState(1);
  const [variantIndex, setVariantIndex] = useState(0);
  const { addItem, openCart } = useCart();
  const { currencyScale } = useMenu();

  const imageUrl = item.menu_img || '/menu-food/burger.jpg';
  const hasVariants = Boolean(item.variants?.length);
  const selectedVariant = hasVariants ? item.variants![variantIndex] : null;
  const unitPrice = selectedVariant?.price ?? getFromPrice(item);
  const lineTotal = unitPrice * qty;

  useEffect(() => {
    if (!open) return;
    setQty(1);
    setVariantIndex(0);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, item.id]);

  if (!open || item.sold_out) return null;

  const handleAdd = () => {
    const variantLabel = selectedVariant?.label;
    const cartId = variantLabel ? `${item.id}-${variantLabel}` : String(item.id);
    const displayName = variantLabel ? `${item.name} (${variantLabel})` : item.name;
    addItem(
      {
        id: cartId,
        name: displayName,
        price: unitPrice,
        image: imageUrl,
        menuItemId: item.id,
        optionIds: selectedVariant?.optionId ? [selectedVariant.optionId] : [],
        unitPriceMinor: Math.round(unitPrice * 10 ** currencyScale),
      },
      qty,
    );
    onClose();
    openCart();
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-zinc-950 dark:shadow-black/50 sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white"
          aria-label="Close"
        >
          <X size={18} strokeWidth={2.5} />
        </button>

        <div className="relative aspect-[16/10] w-full shrink-0 bg-zinc-100 dark:bg-zinc-900">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
        </div>

        <div className="flex flex-1 flex-col overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5">
          <h2 className="text-xl font-bold text-your-black dark:text-white md:text-2xl">{item.name}</h2>
          <p className="mt-2 text-sm leading-relaxed text-your-ink dark:text-zinc-400">{item.description}</p>

          {hasVariants && (
            <div className="mt-4">
              <p className="mb-2 text-sm font-semibold text-your-black dark:text-white">Choose size</p>
              <div className="grid grid-cols-2 gap-2">
                {item.variants!.map((v, i) => {
                  const active = i === variantIndex;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setVariantIndex(i)}
                      className={`min-h-[52px] rounded-lg border px-3 py-2.5 text-left dark:border-zinc-700 ${
                        active
                          ? 'border-your-orange bg-your-orange/5 ring-1 ring-your-orange'
                          : 'border-gray-200'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-your-black dark:text-white">{v.label}</span>
                      <span className="mt-0.5 block text-sm font-bold text-your-orange">{formatRs(v.price)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="inline-flex items-center overflow-hidden rounded-lg border border-gray-200 dark:border-zinc-700">
              <button
                type="button"
                className="px-4 py-3 hover:bg-zinc-100 dark:hover:bg-white/10"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
              >
                <Minus size={16} />
              </button>
              <span className="min-w-[2.5rem] text-center text-base font-bold dark:text-white">{qty}</span>
              <button
                type="button"
                className="px-4 py-3 hover:bg-zinc-100 dark:hover:bg-white/10"
                onClick={() => setQty((q) => q + 1)}
                aria-label="Increase quantity"
              >
                <Plus size={16} />
              </button>
            </div>
            {!hasVariants && (
              <p className="text-lg font-bold text-your-black dark:text-white">{formatRs(unitPrice)}</p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className="mt-4 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-full bg-your-orange px-5 py-3.5 text-white hover:bg-your-red-dark"
          >
            <span className="text-base font-bold">{formatRs(lineTotal)}</span>
            <span className="text-sm font-bold uppercase tracking-wide">Add to Bucket</span>
          </button>
        </div>
      </div>
    </div>
  );
}
