'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useCart } from '@/context/CartContext';
import { useOrder } from '@/context/OrderContext';

function NavIcon({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={`object-contain ${className || ''}`} draggable={false} />
  );
}

function BucketIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path
        d="M9 11h14l-1.4 14.2a2 2 0 0 1-2 1.8h-7.2a2 2 0 0 1-2-1.8L9 11Z"
        fill="#E4002B"
      />
      <path d="M8 11h16" stroke="#1C1C1C" strokeWidth="1.6" strokeLinecap="round" />
      <path
        d="M12 11V9.2a4 4 0 0 1 8 0V11"
        stroke="#1C1C1C"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M12.5 15.5h7M12.2 19.5h7.6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" opacity="0.9" />
    </svg>
  );
}

const Navbar = () => {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, openCart } = useCart();
  const { fulfillment, setFulfillment, sideMenuOpen, openSideMenu, closeSideMenu } = useOrder();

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
      className={`fixed left-0 right-0 top-0 z-50 bg-white pt-[env(safe-area-inset-top)] transition-shadow ${
        scrolled ? 'shadow-md' : 'border-b border-gray-100'
      }`}
    >
      {/* Single compact row — mobile first */}
      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center gap-2 px-3 md:h-[72px] md:gap-5 md:px-6">
        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-your-black active:bg-gray-100"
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

        {/* Delivery / Dine-in — compact on mobile, full pills on md+ */}
        <div className="ml-auto flex items-center gap-1.5 md:mx-auto md:ml-0 md:gap-2">
          <button
            type="button"
            onClick={() => setFulfillment('delivery')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide md:h-11 md:gap-2 md:px-4 md:text-sm ${
              fulfillment === 'delivery'
                ? 'border border-your-orange bg-white text-your-black shadow-sm'
                : 'border border-transparent bg-[#EEF1F5] text-your-black'
            }`}
          >
            <NavIcon src="/icons/delivery.png" alt="" className="h-5 w-5 md:h-8 md:w-8" />
            Delivery
          </button>
          <button
            type="button"
            onClick={() => setFulfillment('dinein')}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide md:h-11 md:gap-2 md:px-4 md:text-sm ${
              fulfillment === 'dinein'
                ? 'border border-your-orange bg-white text-your-black shadow-sm'
                : 'border border-transparent bg-[#EEF1F5] text-your-black'
            }`}
          >
            <NavIcon src="/icons/dinein.png" alt="" className="h-5 w-5 md:h-8 md:w-8" />
            Dine In
          </button>
        </div>

        <button
          type="button"
          onClick={openCart}
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-md active:bg-gray-100 md:h-11 md:w-11"
          aria-label={`Open cart, ${itemCount} items`}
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
