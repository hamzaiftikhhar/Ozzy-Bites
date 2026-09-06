'use client';

import Link from 'next/link';
import { menuItems } from '@/data/menuData';
import MenuItemCard from '@/components/menu/MenuItemCard';

const featured = [24, 3, 110, 40, 101, 22]
  .map((id) => menuItems.find((i) => i.id === id))
  .filter(Boolean);

export default function BestsellersSection() {
  return (
    <section className="bg-white py-14 md:py-16">
      <div className="mx-auto max-w-[1100px] px-4 md:px-6">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="font-display text-sm tracking-[0.2em] text-your-orange">SAVE MORE ON EVERY BITE</p>
            <h2 className="mt-1 font-display text-4xl tracking-wide text-your-black md:text-5xl">
              COMPLETE MENU FAVORITES
            </h2>
          </div>
          <Link href="/menu" className="font-display text-base tracking-wide text-your-black hover:text-your-orange">
            VIEW ALL
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => item && <MenuItemCard key={item.id} item={item} />)}
        </div>
      </div>
    </section>
  );
}
