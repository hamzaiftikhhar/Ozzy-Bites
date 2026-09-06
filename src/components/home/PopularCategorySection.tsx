'use client';

import { BurgerSketch, PizzaSketch } from '@/components/FoodSketches';

const FEATURES = [
  {
    title: 'Fresh Ingredients',
    desc: 'We use quality ingredients to prepare every meal fresh, flavorful, and full of taste you can enjoy in every bite.',
    icon: (
      <svg viewBox="0 0 64 64" className="h-14 w-14 text-your-orange" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <path d="M18 40c0-10 8-18 14-22 6 4 14 12 14 22" />
        <path d="M20 40h24v6H20z" />
        <path d="M24 28c4-2 8 2 12 0" />
        <circle cx="32" cy="18" r="3" />
      </svg>
    ),
  },
  {
    title: 'Fast Food Delivery',
    desc: 'From our kitchen to your doorstep, we make sure your order arrives fresh, hot, and ready to enjoy.',
    icon: (
      <svg viewBox="0 0 64 64" className="h-14 w-14 text-your-orange" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <circle cx="18" cy="44" r="6" />
        <circle cx="46" cy="44" r="6" />
        <path d="M24 44h16M12 44H8l4-16h22l6 10h8" />
        <path d="M34 28h10l6 10" />
        <circle cx="40" cy="20" r="5" />
        <path d="M37 20h6M40 17v6" />
      </svg>
    ),
  },
  {
    title: 'Great Value',
    desc: 'Enjoy generous portions, satisfying meals, and delicious variety at prices that make every order worth it.',
    icon: (
      <svg viewBox="0 0 64 64" className="h-14 w-14 text-your-orange" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <path d="M20 28c0-8 6-14 12-14s12 6 12 14v20H20V28z" />
        <path d="M24 48h16v6H24z" />
        <path d="M28 22h8M32 18v12" />
        <path d="M18 36h-6l4-10" />
      </svg>
    ),
  },
];

export default function PopularCategorySection() {
  return (
    <section className="relative overflow-hidden bg-white py-10 md:py-20">
      <BurgerSketch className="pointer-events-none absolute -left-8 top-8 h-32 w-32 text-black/[0.04] md:h-64 md:w-64" />
      <PizzaSketch className="pointer-events-none absolute -right-6 bottom-4 h-32 w-32 text-black/[0.04] md:h-64 md:w-64" />

      <div className="relative mx-auto max-w-[1100px] px-4 text-center md:px-6">
        <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-your-orange md:mb-3 md:text-base">
          POPULAR FOOD CATEGORY
        </p>
        <h2 className="mx-auto max-w-3xl text-2xl font-bold leading-tight tracking-tight text-your-black md:text-5xl md:leading-none">
          Fresh, flavorful food made to satisfy every craving
        </h2>

        <div className="mt-8 grid gap-4 md:mt-12 md:grid-cols-3 md:gap-6">
          {FEATURES.map((f) => (
            <article
              key={f.title}
              className="rounded-xl bg-white p-5 text-center shadow-[0_8px_30px_rgba(0,0,0,0.06)] md:p-8"
            >
              <div className="mb-3 flex justify-center md:mb-5">{f.icon}</div>
              <h3 className="text-lg font-bold tracking-wide text-your-black md:text-xl">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-your-ink md:mt-3">{f.desc}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
