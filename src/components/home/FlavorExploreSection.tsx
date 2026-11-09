'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

/**
 * Photo-led category rail — pattern used by Chipotle / Shake Shack menus:
 * real food imagery, short labels, hover zoom, no clip-art icons.
 */
const CATEGORIES = [
  {
    id: 'Deals',
    label: 'Deals',
    tagline: 'Bundles that hit',
    image: '/hero/burger.jpg',
  },
  {
    id: 'Broast',
    label: 'Broast',
    tagline: 'Crispy & juicy',
    image: '/menu-food/injected-broast-hq.jpg',
  },
  {
    id: 'Starters',
    label: 'Starters',
    tagline: 'Shareables first',
    image: '/menu-food/wings.jpg',
  },
  {
    id: 'Burgers',
    label: 'Burgers',
    tagline: 'Stacked & bold',
    image: '/menu-food/burger.jpg',
  },
  {
    id: 'Signature Pizza',
    label: 'Pizza',
    tagline: 'Wood-fired vibes',
    image: '/hero/pizza.jpg',
  },
  {
    id: 'Soft Drinks',
    label: 'Drinks',
    tagline: 'Ice-cold finish',
    image: '/menu-food/soft-drinks-lineup.jpg',
  },
] as const;

export default function FlavorExploreSection() {
  const [active, setActive] = useState<string>(CATEGORIES[0].id);

  return (
    <section className="bg-[#0B0B0B] py-14 text-white md:py-24">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-your-orange">
              The menu
            </p>
            <h2 className="mt-3 max-w-xl text-3xl font-extrabold tracking-tight md:text-5xl">
              Explore by craving
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/65 md:text-base">
              Burgers, broast, pizza, deals — pick a lane and jump straight into the menu.
            </p>
          </div>
          <Link
            href="/menu"
            className="inline-flex items-center gap-2 self-start rounded-full border border-white/20 px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:border-your-orange hover:bg-your-orange"
          >
            Full menu <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-3 md:mt-14 md:grid-cols-3 md:gap-5 lg:grid-cols-6">
          {CATEGORIES.map((cat) => {
            const isActive = active === cat.id;
            return (
              <Link
                key={cat.id}
                href={`/menu?category=${encodeURIComponent(cat.id)}`}
                onMouseEnter={() => setActive(cat.id)}
                onFocus={() => setActive(cat.id)}
                className={`group relative aspect-[3/4] overflow-hidden rounded-2xl md:aspect-[4/5] ${
                  isActive ? 'ring-2 ring-your-orange ring-offset-2 ring-offset-[#0B0B0B]' : ''
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cat.image}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-3 md:p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/70">
                    {cat.tagline}
                  </p>
                  <p className="mt-1 text-lg font-extrabold uppercase tracking-wide md:text-xl">
                    {cat.label}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
