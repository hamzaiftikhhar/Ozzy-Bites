'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatRs, getFromPrice, type MenuItem } from '@/data/menuData';
import { useMenu } from '@/context/MenuContext';
import AddToBucketSheet from '@/components/menu/AddToBucketSheet';

type Tone = 'default' | 'muted' | 'dark';

type Props = {
  title: string;
  subtitle?: string;
  itemIds: number[];
  viewAllHref?: string;
  tone?: Tone;
};

const TONE: Record<Tone, string> = {
  default: 'bg-white dark:bg-zinc-950',
  muted: 'bg-zinc-50 dark:bg-zinc-900',
  dark: 'bg-zinc-950 text-white',
};

/**
 * Horizontal product rail — opens add sheet in place (no menu redirect).
 */
export default function ProductRailSection({
  title,
  subtitle,
  itemIds,
  viewAllHref = '/menu',
  tone = 'default',
}: Props) {
  const { findItem, status } = useMenu();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<MenuItem | null>(null);
  const items = itemIds.map((id) => findItem(id)).filter(Boolean);

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(360, el.clientWidth * 0.75), behavior: 'smooth' });
  };

  if (status !== 'ready' || items.length === 0) return null;

  const isDark = tone === 'dark';

  return (
    <section className={`${TONE[tone]} py-10 md:py-14`}>
      <div className="mx-auto max-w-[1280px] px-4 md:px-6">
        <div className="mb-5 flex items-end justify-between gap-3 md:mb-7">
          <div>
            <h2
              className={`text-2xl font-extrabold tracking-tight md:text-4xl ${
                isDark ? 'text-white' : 'text-your-black dark:text-white'
              }`}
            >
              {title}
            </h2>
            {subtitle ? (
              <p
                className={`mt-1 text-sm ${
                  isDark ? 'text-zinc-400' : 'text-your-ink dark:text-zinc-400'
                }`}
              >
                {subtitle}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label={`Scroll ${title} left`}
                className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                  isDark
                    ? 'border-zinc-700 text-white hover:border-your-orange'
                    : 'border-zinc-200 bg-white text-your-black hover:border-your-orange dark:border-zinc-700 dark:bg-zinc-950 dark:text-white'
                }`}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label={`Scroll ${title} right`}
                className={`flex h-9 w-9 items-center justify-center rounded-full border ${
                  isDark
                    ? 'border-zinc-700 text-white hover:border-your-orange'
                    : 'border-zinc-200 bg-white text-your-black hover:border-your-orange dark:border-zinc-700 dark:bg-zinc-950 dark:text-white'
                }`}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <Link
              href={viewAllHref}
              className="text-sm font-bold uppercase tracking-wide text-your-orange hover:text-your-red-dark"
            >
              View All
            </Link>
          </div>
        </div>

        <div
          ref={scrollerRef}
          className="flex gap-3 overflow-x-auto pb-2 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] snap-x snap-mandatory md:gap-4 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            if (!item) return null;
            const imageUrl = item.menu_img || '/menu-food/burger.jpg';
            const hasVariants = Boolean(item.variants?.length);
            const price = getFromPrice(item);

            return (
              <article
                key={`${title}-${item.id}`}
                className={`flex w-[240px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl sm:w-[260px] ${
                  isDark
                    ? 'bg-zinc-900 ring-1 ring-zinc-800'
                    : 'bg-white shadow-[0_8px_28px_rgba(0,0,0,0.06)] dark:bg-zinc-950 dark:shadow-none dark:ring-1 dark:ring-zinc-800'
                }`}
              >
                <button
                  type="button"
                  disabled={item.sold_out}
                  onClick={() => setActive(item)}
                  className="relative aspect-[4/3] overflow-hidden bg-zinc-100 text-left dark:bg-zinc-900"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
                  {item.isspicy ? (
                    <span className="absolute left-2 top-2 rounded bg-your-orange px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                      Spicy
                    </span>
                  ) : null}
                </button>
                <div className="flex flex-1 flex-col p-4">
                  <p className="text-lg font-extrabold text-your-orange">{formatRs(price)}</p>
                  <h3
                    className={`mt-1 text-base font-extrabold leading-snug ${
                      isDark ? 'text-white' : 'text-your-black dark:text-white'
                    }`}
                  >
                    {item.name}
                  </h3>
                  <p
                    className={`mt-1 line-clamp-2 flex-1 text-xs leading-relaxed ${
                      isDark ? 'text-zinc-400' : 'text-your-ink dark:text-zinc-400'
                    }`}
                  >
                    {item.description}
                  </p>
                  <button
                    type="button"
                    disabled={item.sold_out}
                    onClick={() => setActive(item)}
                    className="mt-4 w-full rounded-md bg-your-orange py-2.5 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-your-red-dark disabled:bg-gray-300"
                  >
                    {item.sold_out ? 'Sold out' : hasVariants ? 'Select size' : 'Add to bucket'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {active ? (
        <AddToBucketSheet item={active} open={Boolean(active)} onClose={() => setActive(null)} />
      ) : null}
    </section>
  );
}
