'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

/** Fast-food only gallery — no desi cuisine media. */
const MEDIA = [
  { src: '/hero/burger.jpg', alt: 'Ozzy Bites burger' },
  { src: '/hero/pizza.jpg', alt: 'Ozzy Bites pizza' },
  { src: '/hero/wings.jpg', alt: 'Ozzy Bites wings' },
  { src: '/menu-food/injected-broast-hq.jpg', alt: 'Ozzy Bites injected broast' },
  { src: '/hero/fries.jpg', alt: 'Ozzy Bites fries' },
] as const;

export default function HomeFoodCarouselSection() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setCurrent((i) => (i + 1) % MEDIA.length), 3500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="bg-white py-12 dark:bg-zinc-950 md:py-16">
      <div className="mx-auto max-w-[1100px] px-4 md:px-6">
        <div className="text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-your-orange">Gallery</p>
          <h2 className="mt-2 text-3xl font-extrabold text-your-black dark:text-white md:text-4xl">
            Straight from the kitchen
          </h2>
        </div>
        <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-2xl bg-zinc-900">
          {MEDIA.map((item, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={item.src}
              src={item.src}
              alt={item.alt}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                i === current ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ))}
        </div>
        <div className="mt-6 flex justify-center">
          <Link
            href="/menu"
            className="rounded-md bg-your-orange px-6 py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark"
          >
            Order now
          </Link>
        </div>
      </div>
    </section>
  );
} 
