'use client';

const ITEMS = ['Burger', 'Broast', 'Wings', 'Deals', 'Fries', 'Pizza'] as const;

export default function FoodMarquee() {
  const row = (
    <>
      {ITEMS.map((word) => (
        <span key={word} className="inline-flex items-center whitespace-nowrap px-5 md:px-8">
          <span className="text-sm font-bold uppercase tracking-[0.28em] text-zinc-500 dark:text-zinc-400 md:text-base">
            {word}
          </span>
          <span
            className="ml-5 inline-block h-1 w-1 rounded-full bg-your-orange md:ml-8"
            aria-hidden
          />
        </span>
      ))}
    </>
  );

  return (
    <div
      className="overflow-hidden border-y border-zinc-200/80 bg-zinc-50 py-4 dark:border-zinc-800 dark:bg-zinc-900/80 md:py-5"
      aria-hidden
    >
      <div className="flex w-max animate-marquee will-change-transform">
        <div className="flex items-center">{row}</div>
        <div className="flex items-center">{row}</div>
      </div>
    </div>
  );
}
