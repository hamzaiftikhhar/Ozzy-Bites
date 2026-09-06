'use client';

export default function MenuHeader() {
  return (
    <section className="bg-white pt-24">
      <div className="mx-auto max-w-[1100px] px-4 py-10 md:px-6">
        <p className="font-display text-sm tracking-[0.25em] text-your-orange">COMPLETE MENU</p>
        <h1 className="mt-2 font-display text-5xl tracking-wide text-your-black md:text-6xl">
          EXPLORE OUR MENU
        </h1>
        <p className="mt-3 max-w-xl text-your-ink">
          Bold flavors, fresh bites — starters, burgers, platters, pizza and more.
        </p>
      </div>
    </section>
  );
}
