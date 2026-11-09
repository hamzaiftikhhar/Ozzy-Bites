'use client';

import { useMemo, useState } from 'react';
import { Heart } from 'lucide-react';
import { MenuItem, formatRs, getFromPrice } from '@/data/menuData';
import { useFavorites } from '@/context/FavoritesContext';
import AddToBucketSheet from '@/components/menu/AddToBucketSheet';

interface MenuItemCardProps {
  item: MenuItem;
}

export default function MenuItemCard({ item }: MenuItemCardProps) {
  const [imageLoading, setImageLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isFavorite, toggleFavorite } = useFavorites();
  const favorited = isFavorite(item.id);

  const imageUrl = item.menu_img || '/menu-food/burger.jpg';
  const hasVariants = Boolean(item.variants?.length);

  const cardPriceLabel = useMemo(() => {
    if (hasVariants) return `from ${formatRs(getFromPrice(item))}`;
    return item.priceLabel || formatRs(getFromPrice(item));
  }, [hasVariants, item]);

  const openModal = () => {
    if (item.sold_out) return;
    setIsModalOpen(true);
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

      <AddToBucketSheet item={item} open={isModalOpen} onClose={() => setIsModalOpen(false)} />
    </>
  );
}
