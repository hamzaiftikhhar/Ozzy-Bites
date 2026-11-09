'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

/**
 * Photography-first reasons to order — editorial strip, no numbered list.
 * Fast-food imagery only (burgers / wings / pizza). Never desi cuisine stock.
 */
const REASONS = [
  {
    title: 'Made fresh',
    desc: 'Burgers, broast, and pizza cooked when you order — not sitting under a lamp.',
    image: '/menu-food/burger.jpg',
    href: '/menu?category=Burgers',
  },
  {
    title: 'Delivered hot',
    desc: 'KRK delivery with clear fees. Track your order after checkout.',
    image: '/menu-food/injected-broast-hq.jpg',
    href: '/menu?category=Broast',
  },
  {
    title: 'Better deals',
    desc: 'Bundles built to share — more food, fair prices.',
    image: '/hero/pizza.jpg',
    href: '/menu?category=Deals',
  },
] as const;

export default function PopularCategorySection() {
  return (
    <section className="border-b border-gray-100 bg-[#FAFAFA] py-14 dark:border-zinc-800 dark:bg-zinc-950 md:py-24">
      <div className="mx-auto max-w-[1280px] px-4 md:px-6">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:items-end lg:gap-16">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-your-orange">
              Why Ozzy Bites
            </p>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-your-black dark:text-white md:text-5xl md:leading-[1.05]">
              Order with
              <br className="hidden md:block" /> confidence
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-your-ink dark:text-zinc-400 md:text-base">
              Fresh kitchen energy in Kot Radha Kishan — stacked burgers, crispy broast, and
              signature pizza for delivery or dine-in.
            </p>
            <Link
              href="/menu"
              className="mt-8 inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-your-orange transition hover:text-your-red-dark"
            >
              Browse menu <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
            {REASONS.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group relative block overflow-hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-your-orange"
              >
                <div className="relative aspect-[3/4] overflow-hidden bg-zinc-900">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image}
                    alt=""
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-4 md:p-5">
                    <h3 className="text-base font-extrabold uppercase tracking-wide text-white md:text-lg">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/80 md:text-sm">
                      {item.desc}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
