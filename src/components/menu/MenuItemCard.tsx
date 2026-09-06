'use client';

import { useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { MenuItem, formatRs, getFromPrice } from '@/data/menuData';
import { useCart } from '@/context/CartContext';

interface MenuItemCardProps {
  item: MenuItem;
}

export default function MenuItemCard({ item }: MenuItemCardProps) {
  const [imageLoading, setImageLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [variantIndex, setVariantIndex] = useState(0);
  const { addItem } = useCart();

  const imageUrl = item.menu_img || '/menu-food/burger.jpg';
  const hasVariants = Boolean(item.variants?.length);
  const selectedVariant = hasVariants ? item.variants![variantIndex] : null;
  const unitPrice = selectedVariant?.price ?? getFromPrice(item);
  const lineTotal = unitPrice * qty;

  const cardPriceLabel = useMemo(() => {
    if (hasVariants) return `from ${formatRs(getFromPrice(item))}`;
    return item.priceLabel || formatRs(getFromPrice(item));
  }, [hasVariants, item]);

  const openModal = () => {
    if (item.sold_out) return;
    setVariantIndex(0);
    setQty(1);
    setIsModalOpen(true);
  };

  const handleAddToBucket = () => {
    if (item.sold_out) return;
    const variantLabel = selectedVariant?.label;
    const cartId = variantLabel ? `${item.id}-${variantLabel}` : String(item.id);
    const displayName = variantLabel ? `${item.name} (${variantLabel})` : item.name;
    addItem({ id: cartId, name: displayName, price: unitPrice, image: imageUrl }, qty);
    setIsModalOpen(false);
    setQty(1);
  };

  return (
    <>
      <article className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] transition hover:shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        <button
          type="button"
          className="relative aspect-[4/3] w-full overflow-hidden bg-white text-left"
          onClick={openModal}
        >
          {imageLoading && <div className="absolute inset-0 animate-pulse bg-gray-100" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageUrl}
            alt={item.name}
            className={`h-full w-full object-cover ${imageLoading ? 'opacity-0' : 'opacity-100'}`}
            onLoad={() => setImageLoading(false)}
            onError={() => setImageLoading(false)}
            loading="lazy"
          />
        </button>

        <div className="flex flex-1 flex-col gap-3 p-4">
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold leading-tight text-your-black">{item.name}</h3>
            <p className="mt-1 line-clamp-2 text-sm leading-snug text-your-ink">{item.description}</p>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="text-lg font-bold text-your-black">{cardPriceLabel}</p>
              {hasVariants && (
                <p className="mt-0.5 text-xs text-your-ink">
                  {item.variants!.length} sizes available
                </p>
              )}
            </div>
            <button
              type="button"
              disabled={item.sold_out}
              onClick={openModal}
              className="shrink-0 rounded-md bg-your-orange px-3.5 py-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark disabled:bg-gray-300"
            >
              {item.sold_out ? 'Sold out' : hasVariants ? 'Select' : '+ Add'}
            </button>
          </div>
        </div>
      </article>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/55 p-0 sm:items-center sm:p-6"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white"
              aria-label="Close"
            >
              <X size={18} strokeWidth={2.5} />
            </button>

            <div className="relative aspect-[16/10] w-full bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
            </div>

            <div className="flex flex-1 flex-col overflow-y-auto p-5">
              <h2 className="text-2xl font-bold text-your-black">{item.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-your-ink">{item.description}</p>

              {hasVariants && (
                <div className="mt-5">
                  <p className="mb-2 text-sm font-semibold text-your-black">Choose size</p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {item.variants!.map((v, i) => {
                      const active = i === variantIndex;
                      return (
                        <button
                          key={v.label}
                          type="button"
                          onClick={() => setVariantIndex(i)}
                          className={`rounded-lg border px-3 py-3 text-left transition ${
                            active
                              ? 'border-your-orange bg-your-orange/5 ring-1 ring-your-orange'
                              : 'border-gray-200 hover:border-gray-300'
                          }`}
                        >
                          <span className="block text-sm font-semibold text-your-black">{v.label}</span>
                          <span className="mt-0.5 block text-sm font-bold text-your-orange">
                            {formatRs(v.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-4">
                <div className="inline-flex items-center overflow-hidden rounded-lg border border-gray-200">
                  <button
                    type="button"
                    className="px-3 py-2.5 hover:bg-gray-50"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="min-w-[2.5rem] text-center text-base font-bold">{qty}</span>
                  <button
                    type="button"
                    className="px-3 py-2.5 hover:bg-gray-50"
                    onClick={() => setQty((q) => q + 1)}
                    aria-label="Increase quantity"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                {!hasVariants && (
                  <p className="text-lg font-bold text-your-black">{formatRs(unitPrice)}</p>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddToBucket}
                className="mt-5 flex w-full items-center justify-between gap-3 rounded-full bg-your-orange px-5 py-3.5 text-white transition hover:bg-your-red-dark"
              >
                <span className="text-base font-bold">{formatRs(lineTotal)}</span>
                <span className="text-base font-bold uppercase tracking-wide">Add to Bucket</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
