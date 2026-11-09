'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Explore Menu category rail — Ozzy categories only (no promo/value filler).
 */
const CATEGORIES = [
  {
    label: 'Deals',
    subtitle: 'Bundles that hit',
    href: '/menu?category=Deals',
    image: '/hero/burger.jpg',
  },
  {
    label: 'Broast',
    subtitle: 'Injected & juicy',
    href: '/menu?category=Broast',
    image: '/menu-food/injected-broast-hq.jpg',
  },
  {
    label: 'Burgers',
    subtitle: 'Stacked & bold',
    href: '/menu?category=Burgers',
    image: '/menu-food/burger.jpg',
  },
  {
    label: 'Starters',
    subtitle: 'Crispy bites',
    href: '/menu?category=Starters',
    image: '/Menu_Images/chicken-wings.jpg',
  },
  {
    label: 'Platters',
    subtitle: 'Built to share',
    href: '/menu?category=Platters',
    image: '/menu-food/wings.jpg',
  },
  {
    label: 'Pizza',
    subtitle: 'Signature crusts',
    href: '/menu?category=Pizza',
    image: '/menu-food/pizza.jpg',
  },
  {
    label: 'Cheesy & Crispy',
    subtitle: 'Strips & fries',
    href: '/menu?category=Cheesy%20%26%20Crispy',
    image: '/menu-food/fries.jpg',
  },
  {
    label: 'Drinks',
    subtitle: 'Ice-cold finish',
    href: '/menu?category=Drinks',
    image: '/menu-food/soft-drinks-lineup.jpg',
  },
] as const;

export default function ExploreMenuSection() {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const scrollBy = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.min(320, el.clientWidth * 0.7), behavior: 'smooth' });
  };

  return (
    <section className="border-b border-zinc-100 bg-white py-10 dark:border-zinc-800 dark:bg-zinc-950 md:py-14">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6">
        <div className="mb-5 flex items-end justify-between gap-3 md:mb-7">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-your-black dark:text-white md:text-4xl">
              Explore Menu
            </h2>
            <p className="mt-1 text-sm text-your-ink dark:text-zinc-400">
              Jump straight into deals, broast, burgers, pizza, and more.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => scrollBy(-1)}
                aria-label="Scroll categories left"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-your-black hover:border-your-orange dark:border-zinc-700 dark:text-white"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollBy(1)}
                aria-label="Scroll categories right"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-your-black hover:border-your-orange dark:border-zinc-700 dark:text-white"
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <Link
              href="/menu"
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
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.label}
              href={cat.href}
              className="group w-[148px] shrink-0 snap-start sm:w-[168px] md:w-[180px]"
            >
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-zinc-100 ring-1 ring-black/5 dark:bg-zinc-900 dark:ring-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cat.image}
                  alt=""
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
              </div>
              <p className="mt-2.5 text-center text-sm font-extrabold uppercase leading-tight tracking-wide text-your-black dark:text-white">
                {cat.label}
              </p>
              <p className="mt-0.5 text-center text-[11px] text-your-ink dark:text-zinc-400">{cat.subtitle}</p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
