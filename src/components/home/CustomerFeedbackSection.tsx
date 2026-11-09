'use client';

import { useEffect, useState } from 'react';
import { Quote } from 'lucide-react';

const REVIEWS = [
  {
    quote:
      'Taste is consistent every time — fresh, flavorful, and worth ordering again.',
    name: 'Bilal',
    place: 'Kot Radha Kishan',
  },
  {
    quote: 'Pizza arrived hot, cheese was right, and delivery was on time.',
    name: 'Ahsan',
    place: 'Regular guest',
  },
  {
    quote: 'Burgers beat expectations — crispy chicken, soft bun, fair price.',
    name: 'Hamza',
    place: 'KRK',
  },
  {
    quote: 'From order to door, everything was smooth. Food and service both solid.',
    name: 'Zoya',
    place: 'Delivery order',
  },
  {
    quote: 'Broast stays juicy, fries stay crisp — this kitchen does the basics right.',
    name: 'Rabia',
    place: 'Dine-in',
  },
  {
    quote: 'Deals are actually worth it. Ordered for family and everyone was happy.',
    name: 'Usman',
    place: 'Family order',
  },
] as const;

export default function CustomerFeedbackSection() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setIndex((i) => (i + 1) % REVIEWS.length), 5500);
    return () => clearInterval(id);
  }, []);

  const review = REVIEWS[index];

  return (
    <section className="relative overflow-hidden border-t border-zinc-200 bg-zinc-950 py-14 text-white dark:border-zinc-800 md:py-20">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 20%, #E4002B 0%, transparent 42%), radial-gradient(circle at 80% 80%, #E4002B 0%, transparent 40%)',
        }}
      />
      <div className="relative mx-auto max-w-[900px] px-4 text-center md:px-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-your-orange">
          Customer feedback
        </p>
        <h2 className="mt-3 text-3xl font-extrabold tracking-tight md:text-4xl">
          What our guests say
        </h2>

        <div className="mx-auto mt-8 flex max-w-2xl flex-col items-center">
          <Quote className="mb-4 h-8 w-8 text-your-orange/80" aria-hidden />
          <p
            key={review.name + index}
            className="text-lg leading-relaxed text-zinc-200 md:text-xl md:leading-relaxed"
          >
            {review.quote}
          </p>
          <div className="mt-6">
            <p className="text-sm font-extrabold uppercase tracking-wide text-white">{review.name}</p>
            <p className="mt-1 text-xs text-zinc-500">{review.place}</p>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-2">
          {REVIEWS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Review ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? 'w-7 bg-your-orange' : 'w-1.5 bg-zinc-600 hover:bg-zinc-400'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
