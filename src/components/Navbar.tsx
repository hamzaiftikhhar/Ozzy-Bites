'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useCart } from '@/context/CartContext';
import { useOrder } from '@/context/OrderContext';
import { useTheme } from '@/context/ThemeContext';

function NavIcon({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={`object-contain ${className || ''}`} draggable={false} />
  );
}

/** Fried-chicken bucket (handle + wide rim) — not a cup/drink. */
function BucketIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden fill="none">
      {/* handle */}
      <path
        d="M12 14c0-5.5 4-9 8-9s8 3.5 8 9"
        stroke="#1C1C1C"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="dark:stroke-white"
      />
      {/* rim */}
      <ellipse cx="20" cy="15" rx="12" ry="3.2" fill="#E4002B" stroke="#1C1C1C" strokeWidth="1.4" className="dark:stroke-white" />
      {/* body */}
      <path
        d="M9.5 15.5 11.8 32.2A3.2 3.2 0 0 0 15 35h10a3.2 3.2 0 0 0 3.2-2.8L30.5 15.5"
        fill="#E4002B"
        stroke="#1C1C1C"
        strokeWidth="1.4"
        strokeLinejoin="round"
        className="dark:stroke-white"
      />
      {/* chicken pieces peeking */}
      <path d="M15 13.5c1.2-2.4 3-3.6 5-3.6 1.4 0 2.6.6 3.6 1.6" fill="#F4A261" stroke="#1C1C1C" strokeWidth="1" className="dark:stroke-white" />
      <path d="M21.5 12.2c1.1-1.8 2.6-2.6 4.2-2.2" fill="#E76F51" stroke="#1C1C1C" strokeWidth="1" className="dark:stroke-white" />
      {/* brand stripe */}
      <path d="M13.2 22h13.6M12.8 26.5h14.4" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity="0.95" />
    </svg>
  );
}

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, openCart } = useCart();
  const { fulfillment, setFulfillment, sideMenuOpen, openSideMenu, closeSideMenu } = useOrder();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (path: string) => {
    if (pathname === path) window.scrollTo({ top: 0, behavior: 'smooth' });
    else router.push(path);
  };

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 bg-white pt-[env(safe-area-inset-top)] transition-shadow dark:border-b dark:border-zinc-800 dark:bg-zinc-950 ${
        scrolled ? 'shadow-md dark:shadow-black/40' : 'border-b border-gray-100'
      }`}
    >
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-2 px-3 md:h-[72px] md:gap-5 md:px-6">
        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-your-black active:bg-gray-100 dark:text-white dark:active:bg-zinc-800"
          onClick={() => (sideMenuOpen ? closeSideMenu() : openSideMenu())}
          aria-label="Open menu"
        >
          {sideMenuOpen ? <X size={24} strokeWidth={2.5} /> : <Menu size={24} strokeWidth={2.5} />}
        </button>

        <Link
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="flex shrink-0 items-center"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/ozzy-bites-logo.png"
            alt={siteConfig.businessName}
            className="h-9 w-auto object-contain md:h-12"
          />
        </Link>

        <div className="ml-auto flex max-w-[min(100%,420px)] items-center gap-1 overflow-x-auto md:mx-auto md:ml-0 md:max-w-none md:gap-2">
          <button
            type="button"
            onClick={() => setFulfillment('delivery')}
            title="We deliver to your address"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide md:h-11 md:gap-2 md:px-3 md:text-sm ${
              fulfillment === 'delivery'
                ? 'border border-your-orange bg-white text-your-black shadow-sm dark:bg-zinc-900 dark:text-white'
                : 'border border-transparent bg-[#EEF1F5] text-your-black dark:bg-zinc-800 dark:text-zinc-200'
            }`}
          >
            <NavIcon src="/icons/delivery.png" alt="" className="h-5 w-5 md:h-7 md:w-7" />
            Delivery
          </button>
          <button
            type="button"
            onClick={() => setFulfillment('dinein')}
            title="Eat at the restaurant"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide md:h-11 md:gap-2 md:px-3 md:text-sm ${
              fulfillment === 'dinein'
                ? 'border border-your-orange bg-white text-your-black shadow-sm dark:bg-zinc-900 dark:text-white'
                : 'border border-transparent bg-[#EEF1F5] text-your-black dark:bg-zinc-800 dark:text-zinc-200'
            }`}
          >
            <NavIcon src="/icons/dinein.png" alt="" className="h-5 w-5 md:h-7 md:w-7" />
            Dine in
          </button>
          <button
            type="button"
            onClick={() => setFulfillment('pickup')}
            title="Collect from the counter"
            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide md:h-11 md:gap-2 md:px-3 md:text-sm ${
              fulfillment === 'pickup'
                ? 'border border-your-orange bg-white text-your-black shadow-sm dark:bg-zinc-900 dark:text-white'
                : 'border border-transparent bg-[#EEF1F5] text-your-black dark:bg-zinc-800 dark:text-zinc-200'
            }`}
          >
            <NavIcon src="/icons/bucket.png" alt="" className="h-5 w-5 md:h-7 md:w-7" />
            Takeaway
          </button>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-your-black active:bg-gray-100 dark:text-white dark:active:bg-zinc-800 md:h-11 md:w-11"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <button
          type="button"
          onClick={openCart}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md active:bg-gray-100 dark:active:bg-zinc-800 md:h-11 md:w-11"
          aria-label={`Open bucket, ${itemCount} ${itemCount === 1 ? 'item' : 'items'} total`}
          title="Your bucket — badge shows total quantity"
        >
          <BucketIcon className="h-8 w-8 md:h-9 md:w-9" />
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-your-orange px-1 text-[11px] font-bold text-white">
            {itemCount > 99 ? '99+' : itemCount}
          </span>
        </button>

        <Link
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            go('/menu');
          }}
          className="hidden rounded-md bg-your-orange px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark md:inline-flex"
        >
          Order Now
        </Link>
      </div>
    </header>
  );
};

export default Navbar;
