'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatRs, getFromPrice, type MenuItem } from '@/data/menuData';
import { useMenu } from '@/context/MenuContext';
import AddToBucketSheet from '@/components/menu/AddToBucketSheet';

/** Top deals rail — opens add sheet in place. */
const DEAL_IDS = [101, 102, 103, 104, 105, 106];

export default function TopDealsSection() {
  const { findItem, status } = useMenu();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<MenuItem | null>(null);
  const deals = DEAL_IDS.map((id) => findItem(id)).filter(Boolean);

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(420, el.clientWidth * 0.8), behavior: 'smooth' });
  };

  if (status !== 'ready' || deals.length === 0) return null;

  return (
    <section className="bg-white py-10 dark:bg-zinc-950 md:py-14">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6">
        <div className="mb-5 flex items-end justify-between gap-3 md:mb-7">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-your-black dark:text-white md:text-4xl">
              Top Deals
            </h2>
            <p className="mt-1 text-sm text-your-ink dark:text-zinc-400">
              Bundles built for sharing — more food, fair prices.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label="Scroll deals left"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-your-black hover:border-your-orange dark:border-zinc-700 dark:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label="Scroll deals right"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 text-your-black hover:border-your-orange dark:border-zinc-700 dark:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <Link
              href="/menu?category=Deals"
              className="text-sm font-bold uppercase tracking-wide text-your-orange"
            >
              View All
            </Link>
          </div>
        </div>

        <div
          ref={scrollerRef}
          className="flex gap-4 overflow-x-auto pb-2 scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
        >
          {deals.map((deal) => {
            if (!deal) return null;
            const imageUrl = deal.menu_img || '/hero/burger.jpg';
            const price = getFromPrice(deal);
            return (
              <article
                key={deal.id}
                className="flex w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white dark:border-zinc-800 dark:bg-zinc-900 sm:w-[340px] md:w-[380px] md:flex-row"
              >
                <button
                  type="button"
                  onClick={() => setActive(deal)}
                  className="relative aspect-[16/11] w-full shrink-0 overflow-hidden bg-zinc-100 text-left dark:bg-zinc-800 md:aspect-auto md:h-auto md:w-[46%]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl} alt="" className="h-full w-full object-cover md:absolute md:inset-0" />
                </button>
                <div className="flex flex-1 flex-col justify-between p-4 md:p-5">
                  <div>
                    <h3 className="text-lg font-extrabold text-your-black dark:text-white">{deal.name}</h3>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-your-ink dark:text-zinc-400 md:text-sm">
                      {deal.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <p className="text-lg font-extrabold text-your-orange">{formatRs(price)}</p>
                    <button
                      type="button"
                      onClick={() => setActive(deal)}
                      className="rounded-md bg-your-orange px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-white hover:bg-your-red-dark"
                    >
                      Add
                    </button>
                  </div>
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
