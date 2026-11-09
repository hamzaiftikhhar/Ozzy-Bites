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
      <button type="button" className="absolute inset-0 bg-black/55" aria-label="Close menu" onClick={closeSideMenu} />
      <aside className="absolute left-0 top-0 flex h-full w-[min(100%,100vw)] max-w-[340px] flex-col bg-white pt-[env(safe-area-inset-top)] shadow-2xl dark:bg-zinc-950 dark:shadow-black/60">
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-4 dark:border-zinc-800">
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

        <nav className="flex-1 overflow-y-auto px-3 py-3">
          {LINKS.map((l) => {
            const active = pathname === l.href || (l.href !== '/' && pathname.startsWith(l.href));
            return (
              <button
                key={l.href}
                type="button"
                onClick={() => go(l.href)}
                className={`flex w-full items-center gap-3 rounded-lg px-4 py-3.5 text-left text-sm font-bold uppercase tracking-wide transition-colors ${
                  active
                    ? 'bg-your-orange text-white'
                    : 'text-zinc-800 hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-white/10'
                }`}
              >
                {l.href === '/track' ? <PackageSearch size={18} className="shrink-0 opacity-80" /> : null}
                {l.href === '/account' ? <UserRound size={18} className="shrink-0 opacity-80" /> : null}
                {l.href === '/account' && customer ? customer.name || 'My Account' : l.label}
              </button>
            );
          })}
        </nav>

        {orders[0] && (
          <div className="border-t border-zinc-100 p-4 dark:border-zinc-800">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Latest order
            </p>
            <button
              type="button"
              onClick={() => go(`/order/${orders[0].order_number}`)}
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 p-3 text-left transition hover:border-your-orange dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-your-orange"
            >
              <p className="font-bold text-zinc-900 dark:text-white">{orders[0].order_number}</p>
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                {STATUS_LABELS[orders[0].status]}
              </p>
            </button>
          </div>
        )}

        <div className="border-t border-zinc-100 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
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
            className="mt-3 flex w-full items-center justify-center rounded-md bg-your-orange py-3 text-sm font-bold uppercase tracking-wide text-white hover:bg-your-red-dark"
          >
            Start Order
          </Link>
        </div>
      </aside>
    </div>
  );
}
