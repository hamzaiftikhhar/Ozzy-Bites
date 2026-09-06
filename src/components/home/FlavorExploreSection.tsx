'use client';

import Link from 'next/link';
import { useState } from 'react';

const CATEGORIES = [
  {
    id: 'Deals',
    label: 'DEALS',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M18 34l14-20 14 20H18z" />
        <path d="M22 34v14h20V34" />
        <path d="M28 48v-8h8v8" />
      </svg>
    ),
  },
  {
    id: 'Broast',
    label: 'BROAST',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <ellipse cx="32" cy="38" rx="16" ry="12" />
        <path d="M20 34c4-10 20-10 24 0" />
        <path d="M28 28c2-6 6-8 8-8" />
      </svg>
    ),
  },
  {
    id: 'Starters',
    label: 'STARTERS',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M16 40c0-10 7-18 16-22 9 4 16 12 16 22" />
        <path d="M18 40h28v6H18z" />
      </svg>
    ),
  },
  {
    id: 'Burgers',
    label: 'BURGERS',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M16 30c0-10 8-16 16-16s16 6 16 16H16z" />
        <path d="M14 34h36v6H14z" />
        <path d="M16 44h32c1 6-8 10-16 10s-17-4-16-10z" />
      </svg>
    ),
  },
  {
    id: 'Signature Pizza',
    label: 'PIZZA',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M32 12l22 40H10L32 12z" />
        <circle cx="28" cy="34" r="3" />
        <circle cx="36" cy="40" r="2.5" />
      </svg>
    ),
  },
  {
    id: 'Soft Drinks',
    label: 'DRINKS',
    icon: (
      <svg viewBox="0 0 64 64" className="h-12 w-12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M22 20h20l-3 32H25L22 20z" />
        <path d="M24 20c0-4 4-8 8-8s8 4 8 8" />
      </svg>
    ),
  },
];

export default function FlavorExploreSection() {
  const [active, setActive] = useState('Deals');

  return (
    <section className="bg-white py-14 md:py-16">
      <div className="mx-auto max-w-[1100px] px-4 md:px-6">
        <h2 className="text-center font-display text-3xl tracking-wide text-your-black md:text-5xl">
          EXPLORE THE FLAVORS OF OZZY BITES
        </h2>

        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORIES.map((cat) => {
            const isActive = active === cat.id;
            return (
              <Link
                key={cat.id}
                href={`/menu?category=${encodeURIComponent(cat.id)}`}
                onMouseEnter={() => setActive(cat.id)}
                onFocus={() => setActive(cat.id)}
                className={`flex flex-col items-center gap-3 rounded-kfc border bg-white px-3 py-6 text-center transition duration-150 ${
                  isActive
                    ? 'border-your-orange text-your-orange'
                    : 'border-gray-200 text-your-orange hover:border-your-orange'
                }`}
              >
                {cat.icon}
                <span className="font-display text-sm tracking-wide text-your-black md:text-base">
                  {cat.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
