'use client';

import { useMemo, useState } from 'react';
import { Heart, Minus, Plus, X } from 'lucide-react';
import { MenuItem, formatRs, getFromPrice } from '@/data/menuData';
import { useCart } from '@/context/CartContext';
import { useFavorites } from '@/context/FavoritesContext';
import { useMenu } from '@/context/MenuContext';

interface MenuItemCardProps {
  item: MenuItem;
}

export default function MenuItemCard({ item }: MenuItemCardProps) {
  const [imageLoading, setImageLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [qty, setQty] = useState(1);
  const [variantIndex, setVariantIndex] = useState(0);
  const { addItem } = useCart();
  const { currencyScale } = useMenu();
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorited = isFavorite(item.id);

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
    setIsModalOpen(false);
    setQty(1);
  };

  return (
    <>
      <article className="relative flex overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)] dark:bg-zinc-900 dark:shadow-none dark:ring-1 dark:ring-zinc-800 md:h-full md:flex-col">
        <button
          type="button"
          className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-your-ink shadow-sm dark:bg-zinc-800 dark:text-zinc-300 md:right-3 md:top-3"
          aria-label={favorited ? 'Remove from favorites' : 'Save to favorites'}
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(item.id);
          }}
        >
          <Heart size={16} className={favorited ? 'fill-your-orange text-your-orange' : ''} />
        </button>

        <button
          type="button"
          className="relative h-24 w-24 shrink-0 overflow-hidden bg-gray-50 text-left sm:h-28 sm:w-28 md:aspect-[4/3] md:h-auto md:w-full"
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

        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 p-3 md:gap-3 md:p-4">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap gap-1">
              {item.isvegetarian ? (
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-700">
                  Veg
                </span>
              ) : null}
              {item.isspicy ? (
                <span className="rounded bg-your-orange/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-your-orange">
                  Spicy
                </span>
              ) : null}
            </div>
            <h3 className="pr-6 text-[15px] font-bold leading-tight text-your-black dark:text-white md:text-lg">
              {item.name}
            </h3>
            <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-your-ink dark:text-zinc-400 md:mt-1 md:text-sm">
              {item.description}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-bold text-your-black dark:text-white md:text-lg">{cardPriceLabel}</p>
              {hasVariants && (
                <p className="text-[10px] text-your-ink dark:text-zinc-400 md:text-xs">{item.variants!.length} sizes</p>
              )}
            </div>
            <button
              type="button"
              disabled={item.sold_out}
              onClick={openModal}
              className="min-h-[40px] shrink-0 rounded-md bg-your-orange px-3 py-2 text-[11px] font-bold uppercase tracking-wide text-white active:bg-your-red-dark disabled:bg-gray-300 md:px-3.5 md:text-xs"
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
            className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl dark:bg-zinc-950 dark:shadow-black/50 sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={item.name}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white"
              aria-label="Close"
            >
              <X size={18} strokeWidth={2.5} />
            </button>

            <div className="relative aspect-[16/10] w-full shrink-0 bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
            </div>

            <div className="flex flex-1 flex-col overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5">
              <h2 className="text-xl font-bold text-your-black md:text-2xl">{item.name}</h2>
              <p className="mt-2 text-sm leading-relaxed text-your-ink">{item.description}</p>

              {hasVariants && (
                <div className="mt-4">
                  <p className="mb-2 text-sm font-semibold text-your-black">Choose size</p>
                  <div className="grid grid-cols-2 gap-2">
                    {item.variants!.map((v, i) => {
                      const active = i === variantIndex;
                      return (
                        <button
                          key={v.label}
                          type="button"
                          onClick={() => setVariantIndex(i)}
                          className={`min-h-[52px] rounded-lg border px-3 py-2.5 text-left ${
                            active
                              ? 'border-your-orange bg-your-orange/5 ring-1 ring-your-orange'
                              : 'border-gray-200'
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

              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="inline-flex items-center overflow-hidden rounded-lg border border-gray-200">
                  <button
                    type="button"
                    className="px-4 py-3 active:bg-gray-50"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    <Minus size={16} />
                  </button>
                  <span className="min-w-[2.5rem] text-center text-base font-bold">{qty}</span>
                  <button
                    type="button"
                    className="px-4 py-3 active:bg-gray-50"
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
                className="mt-4 flex min-h-[52px] w-full items-center justify-between gap-3 rounded-full bg-your-orange px-5 py-3.5 text-white active:bg-your-red-dark"
              >
                <span className="text-base font-bold">{formatRs(lineTotal)}</span>
                <span className="text-sm font-bold uppercase tracking-wide">Add to Bucket</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
