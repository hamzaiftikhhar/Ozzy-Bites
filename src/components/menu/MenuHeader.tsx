'use client';

export default function MenuHeader() {
  return (
    <section className="bg-white pt-14 dark:bg-zinc-950 md:pt-24">
      <div className="mx-auto max-w-[1100px] px-4 py-6 md:px-6 md:py-10">
        <p className="text-xs font-semibold tracking-[0.2em] text-your-orange md:text-sm">COMPLETE MENU</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-your-black dark:text-white md:mt-2 md:text-6xl">
          Explore our menu
        </h1>
        <p className="mt-2 max-w-xl text-sm text-your-ink dark:text-zinc-400 md:mt-3 md:text-base">
          Bold flavors, fresh bites — starters, burgers, platters, pizza and more.
        </p>
      </div>
    </section>
  );
}
