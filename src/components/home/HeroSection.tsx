'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

const SLIDES = [
  {
    src: '/hero/burger.jpg',
    title: 'Burgers worth craving',
    subtitle: 'Juicy, stacked, and made fresh to order.',
  },
  {
    src: '/hero/pizza.jpg',
    title: 'Pizza done right',
    subtitle: 'Signature crusts, bold toppings, real cheese pull.',
  },
  {
    src: '/hero/wings.jpg',
    title: 'Hot & crispy wings',
    subtitle: 'Tossed in our signature sauces — mild to flaming.',
  },
  {
    src: '/hero/fries.jpg',
    title: 'Loaded sides',
    subtitle: 'Crispy fries, cheese, and flavors you come back for.',
  },
];

const INTERVAL_MS = 2800;

const HeroSection = () => {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % SLIDES.length);
    }, INTERVAL_MS);
    return () => window.clearInterval(id);
  }, []);

  const slide = SLIDES[index];

  return (
    <section className="relative w-full overflow-hidden bg-black pt-14 md:pt-[72px]">
      <div className="relative h-[58vh] min-h-[340px] max-h-[520px] w-full md:h-[78vh] md:min-h-[420px] md:max-h-[720px]">
        {SLIDES.map((s, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.src}
            src={s.src}
            alt=""
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-out ${
              i === index ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ))}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/25 md:bg-gradient-to-r md:from-black/80 md:via-black/45 md:to-black/20" />

        <div className="relative z-10 flex h-full w-full flex-col justify-end px-4 pb-8 pt-10 md:justify-center md:px-12 lg:px-16">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-your-orange md:mb-2 md:text-sm">
            {siteConfig.businessName}
          </p>
          <h1
            key={slide.title}
            className="max-w-2xl text-[1.75rem] font-bold leading-tight text-white sm:text-4xl md:text-6xl lg:text-7xl"
          >
            {slide.title}
          </h1>
          <p className="mt-2 max-w-lg text-sm text-white/85 md:mt-3 md:text-lg">{slide.subtitle}</p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap md:mt-6 md:gap-3">
            <Link
              href="/menu"
              className="inline-flex min-h-[48px] items-center justify-center rounded-md bg-your-orange px-6 py-3 text-sm font-bold text-white active:bg-your-red-dark"
            >
              View Menu
            </Link>
            <Link
              href="/menu"
              className="inline-flex min-h-[48px] items-center justify-center rounded-md border border-white/80 px-6 py-3 text-sm font-bold text-white active:bg-white active:text-your-black"
            >
              Start Order
            </Link>
          </div>

          <div className="mt-5 flex items-center gap-2 md:mt-8" aria-label="Hero slides">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-7 bg-your-orange' : 'w-2 bg-white/50'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
