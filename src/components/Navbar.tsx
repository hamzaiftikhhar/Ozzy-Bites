'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useCart } from '@/context/CartContext';

type Fulfillment = 'delivery' | 'dinein';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/menu', label: 'Menu' },
  { href: '/about', label: 'About' },
  { href: '/catering', label: 'Catering' },
];

function NavIcon({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={`object-contain ${className || ''}`} draggable={false} />
  );
}

const Navbar = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [fulfillment, setFulfillment] = useState<Fulfillment>('delivery');
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { itemCount, openCart } = useCart();

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const go = (path: string) => {
    setIsMobileMenuOpen(false);
    if (pathname === path) window.scrollTo({ top: 0, behavior: 'smooth' });
    else router.push(path);
  };

  const pill = (active: boolean) =>
    `inline-flex h-11 items-center gap-2.5 rounded-lg px-4 text-sm font-bold uppercase tracking-wide transition ${
      active
        ? 'border border-your-orange bg-white text-your-black shadow-sm'
        : 'border border-transparent bg-[#EEF1F5] text-your-black hover:bg-[#E4E8ED]'
    }`;

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 bg-white transition-shadow ${
        scrolled ? 'shadow-md' : 'border-b border-gray-100'
      }`}
    >
      <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center gap-3 px-4 md:gap-5 md:px-6">
        <button
          type="button"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-your-black hover:bg-gray-50 md:hidden"
          onClick={() => setIsMobileMenuOpen((o) => !o)}
          aria-label="Toggle menu"
        >
          {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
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
            className="h-11 w-auto object-contain md:h-12"
          />
        </Link>

        <div className="mx-auto hidden items-center gap-2 md:flex">
          <button
            type="button"
            onClick={() => setFulfillment('delivery')}
            className={pill(fulfillment === 'delivery')}
          >
            <NavIcon src="/icons/delivery.png" alt="" className="h-8 w-8" />
            Delivery
          </button>
          <button
            type="button"
            onClick={() => setFulfillment('dinein')}
            className={pill(fulfillment === 'dinein')}
          >
            <NavIcon src="/icons/dinein.png" alt="" className="h-8 w-8" />
            Dine In
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={openCart}
            className="relative flex h-11 w-11 items-center justify-center rounded-md transition hover:bg-gray-50"
            aria-label={`Open cart, ${itemCount} items`}
          >
            <NavIcon src="/icons/bucket.png" alt="" className="h-9 w-9" />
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
            className="hidden rounded-md bg-your-orange px-5 py-2.5 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark sm:inline-flex"
          >
            Order Now
          </Link>
        </div>
      </div>

      <div className="flex gap-2 border-t border-gray-100 px-4 py-2 md:hidden">
        <button
          type="button"
          onClick={() => setFulfillment('delivery')}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold uppercase ${
            fulfillment === 'delivery'
              ? 'border border-your-orange bg-white text-your-black'
              : 'border border-transparent bg-[#EEF1F5] text-your-black'
          }`}
        >
          <NavIcon src="/icons/delivery.png" alt="" className="h-7 w-7" />
          Delivery
        </button>
        <button
          type="button"
          onClick={() => setFulfillment('dinein')}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-bold uppercase ${
            fulfillment === 'dinein'
              ? 'border border-your-orange bg-white text-your-black'
              : 'border border-transparent bg-[#EEF1F5] text-your-black'
          }`}
        >
          <NavIcon src="/icons/dinein.png" alt="" className="h-7 w-7" />
          Dine In
        </button>
      </div>

      {isMobileMenuOpen && (
        <nav className="border-t border-gray-100 bg-white px-4 py-3 shadow-md md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={(e) => {
                e.preventDefault();
                go(l.href);
              }}
              className={`block border-b border-gray-50 py-3.5 text-base font-medium ${
                pathname === l.href ? 'text-your-orange' : 'text-your-black'
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
};

export default Navbar;
