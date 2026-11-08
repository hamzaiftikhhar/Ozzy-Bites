'use client';

import Link from 'next/link';
import MenuItemCard from '@/components/menu/MenuItemCard';
import { useMenu } from '@/context/MenuContext';

const FEATURED_IDS = [24, 3, 110, 40, 101, 22];

export default function BestsellersSection() {
  const { findItem, status } = useMenu();
  const featured = FEATURED_IDS.map((id) => findItem(id)).filter(Boolean);
  if (status !== 'ready' || featured.length === 0) return null;

  return (
    <section className="bg-white py-10 dark:bg-zinc-950 md:py-16">
      <div className="mx-auto max-w-[1100px] px-4 md:px-6">
        <div className="mb-5 flex items-end justify-between gap-3 md:mb-8">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-your-orange md:text-sm">FAVORITES</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-your-black dark:text-white md:text-5xl">
              Menu favorites
            </h2>
          </div>
          <Link href="/menu" className="shrink-0 text-sm font-bold text-your-orange md:text-base">
            View all
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
          {featured.map((item) => item && <MenuItemCard key={item.id} item={item} />)}
        </div>
      </div>
    </section>
  );
}
