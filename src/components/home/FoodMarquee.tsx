'use client';

const ITEMS = [
  { word: 'PIZZA', emoji: 'tomato' },
  { word: 'BURGER', emoji: 'burger' },
  { word: 'PLATTER', emoji: 'platter' },
  { word: 'FRIED CHICKEN', emoji: 'chicken' },
];

function FoodIcon({ type }: { type: string }) {
  if (type === 'burger') {
    return (
      <span className="relative mx-2 inline-flex h-12 w-12 items-center justify-center md:h-16 md:w-16">
        <span className="absolute inset-0 rounded-full bg-your-orange/20 blur-md" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/Food/foodtable.webp" alt="" className="relative h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span className="mx-3 inline-block h-3 w-3 rotate-45 bg-your-orange md:mx-4 md:h-4 md:w-4" aria-hidden />
  );
}

export default function FoodMarquee() {
  const row = (
    <>
      {ITEMS.map((item) => (
        <span key={item.word} className="inline-flex items-center whitespace-nowrap px-4 md:px-8">
          <span className="font-display text-5xl tracking-wide text-[#C8C8C8] md:text-7xl lg:text-8xl">
            {item.word}
          </span>
          <FoodIcon type={item.emoji} />
        </span>
      ))}
    </>
  );

  return (
    <div className="overflow-hidden border-y border-gray-100 bg-white py-6 md:py-8">
      <div className="flex w-max animate-marquee will-change-transform">
        <div className="flex items-center">{row}</div>
        <div className="flex items-center" aria-hidden>
          {row}
        </div>
      </div>
    </div>
  );
}
