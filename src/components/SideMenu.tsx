'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { MapPin, PackageSearch, UserRound, X } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useOrder, STATUS_LABELS } from '@/context/OrderContext';
import { useAuth } from '@/context/AuthContext';

const LINKS = [
  { href: '/', label: 'Home' },
  { href: '/menu', label: 'Menu' },
  { href: '/track', label: 'My Orders' },
  { href: '/account', label: 'Account' },
  { href: '/contact', label: 'Contact' },
];

export default function SideMenu() {
  const { sideMenuOpen, closeSideMenu, orders } = useOrder();
  const { customer } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  if (!sideMenuOpen) return null;

  const go = (path: string) => {
    closeSideMenu();
    if (pathname === path) window.scrollTo({ top: 0, behavior: 'smooth' });
    else router.push(path);
  };

  return (
    <div className="fixed inset-0 z-[110]" role="dialog" aria-modal="true" aria-label="Main menu">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={closeSideMenu} />
      <aside className="absolute left-0 top-0 flex h-full w-[min(100%,100vw)] max-w-[340px] flex-col bg-white pt-[env(safe-area-inset-top)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/ozzy-bites-logo.png" alt={siteConfig.businessName} className="h-10 w-auto object-contain" />
          <button
            type="button"
            onClick={closeSideMenu}
            className="flex h-9 w-9 items-center justify-center rounded-md bg-your-orange text-white"
            aria-label="Close"
          >
            <X size={18} strokeWidth={2.5} />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {LINKS.map((l) => (
            <button
              key={l.href}
              type="button"
              onClick={() => go(l.href)}
              className={`flex w-full items-center gap-3 rounded-lg px-4 py-3.5 text-left text-base font-semibold uppercase tracking-wide ${
                pathname === l.href || (l.href !== '/' && pathname.startsWith(l.href))
                  ? 'bg-your-orange/10 text-your-orange'
                  : 'text-your-black hover:bg-gray-50'
              }`}
            >
              {l.href === '/track' ? <PackageSearch size={18} /> : null}
              {l.href === '/account' ? <UserRound size={18} /> : null}
              {l.href === '/account' && customer ? customer.name || 'My Account' : l.label}
            </button>
          ))}
        </nav>

        {orders[0] && (
          <div className="border-t border-gray-100 p-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-your-ink">Latest order</p>
            <button
              type="button"
              onClick={() => go(`/order/${orders[0].order_number}`)}
              className="w-full rounded-lg border border-gray-200 bg-white p-3 text-left hover:border-your-orange"
            >
              <p className="font-bold text-your-black">{orders[0].order_number}</p>
              <p className="mt-0.5 text-sm text-your-ink">{STATUS_LABELS[orders[0].status]}</p>
            </button>
          </div>
        )}

        <div className="border-t border-gray-100 p-4 text-sm text-your-ink">
          <p className="flex gap-2">
            <MapPin size={16} className="mt-0.5 shrink-0 text-your-orange" />
            {siteConfig.addressDisplay}
          </p>
          <Link
            href="/menu"
            onClick={(e) => {
              e.preventDefault();
              go('/menu');
            }}
            className="mt-3 flex w-full items-center justify-center rounded-md bg-your-orange py-3 text-sm font-bold uppercase text-white"
          >
            Start Order
          </Link>
        </div>
      </aside>
    </div>
  );
}
