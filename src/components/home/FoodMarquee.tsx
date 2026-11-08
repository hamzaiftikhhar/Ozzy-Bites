'use client';

const ITEMS = ['PIZZA', 'BURGER', 'BROAST', 'WINGS', 'DEALS', 'FRIES'] as const;

export default function FoodMarquee() {
  const row = (
    <>
      {ITEMS.map((word) => (
        <span key={word} className="inline-flex items-center whitespace-nowrap px-4 md:px-8">
          <span className="font-display text-5xl tracking-wide text-[#C8C8C8] dark:text-zinc-700 md:text-7xl lg:text-8xl">
            {word}
          </span>
          <span
            className="mx-3 inline-block h-3 w-3 rotate-45 bg-your-orange md:mx-4 md:h-4 md:w-4"
            aria-hidden
          />
        </span>
      ))}
    </>
  );

  return (
    <div className="overflow-hidden border-y border-gray-100 bg-white py-6 dark:border-zinc-800 dark:bg-zinc-950 md:py-8">
      <div className="flex w-max animate-marquee will-change-transform">
        <div className="flex items-center">{row}</div>
        <div className="flex items-center" aria-hidden>
          {row}
        </div>
      </div>
    </div>
  );
}
