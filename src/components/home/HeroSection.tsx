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
  const orderHref =
    siteConfig.orderUrl && siteConfig.orderUrl !== '#'
      ? siteConfig.orderUrl
      : `https://wa.me/${siteConfig.whatsappDigits}`;

  return (
    <section className="relative w-full overflow-hidden bg-black pt-[118px] md:pt-[72px]">
      <div className="relative h-[70vh] min-h-[420px] w-full max-h-[720px] md:h-[78vh]">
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

        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-black/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30" />

        <div className="relative z-10 flex h-full w-full flex-col justify-end px-5 pb-10 pt-16 sm:px-8 md:justify-center md:px-12 lg:px-16">
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-your-orange">
            {siteConfig.businessName}
          </p>
          <h1
            key={slide.title}
            className="max-w-2xl text-4xl font-bold leading-tight text-white sm:text-5xl md:text-6xl lg:text-7xl"
          >
            {slide.title}
          </h1>
          <p className="mt-3 max-w-lg text-base text-white/85 md:text-lg">{slide.subtitle}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/menu"
              className="inline-flex rounded-md bg-your-orange px-7 py-3 text-sm font-semibold text-white transition hover:bg-your-red-dark"
            >
              View Menu
            </Link>
            <a
              href={orderHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex rounded-md border border-white/80 px-7 py-3 text-sm font-semibold text-white transition hover:bg-white hover:text-your-black"
            >
              Order Now
            </a>
          </div>

          <div className="mt-8 flex items-center gap-2" aria-label="Hero slides">
            {SLIDES.map((s, i) => (
              <button
                key={s.src}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show slide ${i + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-8 bg-your-orange' : 'w-2.5 bg-white/50 hover:bg-white/80'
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
