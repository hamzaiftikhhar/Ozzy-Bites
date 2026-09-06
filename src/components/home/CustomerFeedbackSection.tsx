'use client';

import { useEffect, useState } from 'react';
import { BurgerSketch, PizzaSketch } from '@/components/FoodSketches';

const REVIEWS = [
  {
    quote:
      'Pasta creamy tha, fries crispy thi aur sab kuch fresh laga. Usually har jagah se itna acha experience nahi milta.',
    name: 'Rabia Naz',
  },
  {
    quote:
      'Ozzy Bites ki sab se achi baat yeh hai ke taste consistent hai. Har dafa order karo food fresh aur flavorful milta hai.',
    name: 'Bilal',
  },
  {
    quote:
      'Ozzy Bites ka taste waqai bohat zabardast hai. Pizza fresh tha, cheese quantity bhi perfect thi aur delivery bhi time par aayi.',
    name: 'Ahsan',
  },
  {
    quote:
      'Burgers ka taste expected se kaafi better tha. Chicken fresh tha aur bun bhi soft tha. Price ke hisaab se value for money lagi.',
    name: 'Hamza',
  },
  {
    quote:
      'Inka crown crust pizza bohat unique laga. Toppings generous thi aur sauce ka flavor alag hi level ka tha. Recommended.',
    name: 'Usman Ghani',
  },
  {
    quote:
      'Customer service bhi achi thi aur food bhi. Order placement se le kar delivery tak sab smooth tha.',
    name: 'Zoya',
  },
];

export default function CustomerFeedbackSection() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % REVIEWS.length);
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const review = REVIEWS[index];

  return (
    <section className="relative overflow-hidden bg-your-orange py-16 text-white md:py-20">
      {/* grain / texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(0,0,0,0.35) 1px, transparent 0)',
          backgroundSize: '6px 6px',
        }}
      />
      <BurgerSketch className="pointer-events-none absolute left-4 top-6 h-36 w-36 text-black/25 md:left-10 md:h-48 md:w-48" />
      <PizzaSketch className="pointer-events-none absolute bottom-4 right-4 h-36 w-36 text-black/25 md:right-10 md:h-48 md:w-48" />

      <div className="relative mx-auto max-w-3xl px-6 text-center">
        <p className="mb-2 font-display text-sm tracking-[0.25em] text-white/90">
          CUSTOMER FEEDBACK
        </p>
        <h2 className="font-display text-3xl tracking-wide md:text-5xl">
          WHAT OUR CUSTOMER&apos;S SAY US
        </h2>

        <div className="mx-auto mt-6 flex h-12 w-12 items-center justify-center bg-white/20 font-display text-3xl text-white">
          &ldquo;
        </div>

        <p
          key={review.name}
          className="mt-6 animate-fade-in font-display text-lg leading-snug tracking-wide md:text-2xl"
        >
          {review.quote}
        </p>
        <p className="mt-6 font-display text-base tracking-[0.15em]">{review.name}</p>

        <div className="mt-8 flex items-center justify-center gap-2">
          {REVIEWS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Review ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-2 transition-all duration-200 ${
                i === index ? 'w-8 bg-white' : 'w-2 bg-white/50 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
