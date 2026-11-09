'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import MenuItemCard from '@/components/menu/MenuItemCard';
import { Search, ChevronDown, RefreshCw } from 'lucide-react';
import { getFromPrice } from '@/data/menuData';
import { useFavorites } from '@/context/FavoritesContext';
import { useMenu } from '@/context/MenuContext';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { categorySectionId, matchMenuCategory } from '@/lib/menuCategory';

export default function MenuClient() {
  const searchParams = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set());
  const [dealsOnly, setDealsOnly] = useState(false);
  const [spicyOnly, setSpicyOnly] = useState(false);
  const [under500Only, setUnder500Only] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [activeChip, setActiveChip] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const scrolledToCategory = useRef<string | null>(null);
  const { ids: favoriteIds } = useFavorites();
  const { items: menuItems, categories, status, error, reload, store } = useMenu();

  const filteredMenuItems = useMemo(() => {
    let filtered = menuItems;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (item) =>
          item.name.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term) ||
          item.category.toLowerCase().includes(term),
      );
    }

    if (dealsOnly) filtered = filtered.filter((item) => item.category === 'Deals');
    if (spicyOnly) filtered = filtered.filter((item) => item.isspicy);
    if (under500Only) filtered = filtered.filter((item) => getFromPrice(item) < 500);
    if (favoritesOnly) filtered = filtered.filter((item) => favoriteIds.includes(item.id));

    return filtered;
  }, [menuItems, searchTerm, dealsOnly, spicyOnly, under500Only, favoritesOnly, favoriteIds]);

  useEffect(() => {
    if (categories.length > 0 && openCategories.size === 0) {
      setOpenCategories(new Set(categories));
    }
  }, [categories, openCategories.size]);

  const jumpToCategory = useCallback((category: string, behavior: ScrollBehavior = 'smooth') => {
    setActiveChip(category);
    setOpenCategories((prev) => new Set(prev).add(category));
    const el = document.getElementById(categorySectionId(category));
    el?.scrollIntoView({ behavior, block: 'start' });
  }, []);

  // Deep-link from homepage Explore Menu: /menu?category=Starters
  useEffect(() => {
    if (status !== 'ready' || categories.length === 0) return;
    const requested = searchParams.get('category');
    if (!requested) return;
    if (scrolledToCategory.current === requested) return;

    const matched = matchMenuCategory(requested, categories);
    if (!matched) return;

    setOpenCategories(new Set(categories));
    setActiveChip(matched);
    scrolledToCategory.current = requested;

    let tries = 0;
    const tryScroll = () => {
      const el = document.getElementById(categorySectionId(matched));
      if (el) {
        el.scrollIntoView({ behavior: tries <= 1 ? 'auto' : 'smooth', block: 'start' });
        return;
      }
      if (tries++ < 24) window.setTimeout(tryScroll, 40);
    };
    requestAnimationFrame(() => window.setTimeout(tryScroll, 40));
  }, [status, categories, searchParams]);

  const toggleCategory = useCallback((category: string) => {
    setOpenCategories((prev) => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }, []);

  if (status === 'loading') {
    return (
      <div className="py-16" data-testid="menu-loading">
        <LoadingSpinner />
        <p className="mt-3 text-center text-sm text-your-ink">Loading menu…</p>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="py-16 text-center" data-testid="menu-error">
        <p className="font-semibold text-your-black">We couldn&apos;t load the menu.</p>
        <p className="mt-1 text-sm text-your-ink">{error}</p>
        <button
          type="button"
          onClick={() => void reload()}
          className="mt-4 inline-flex items-center gap-2 rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white"
        >
          <RefreshCw size={16} /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-x-hidden bg-white pb-28 dark:bg-zinc-950 md:pb-8">
      <div className="mx-auto w-full max-w-[1200px]">
        {store && !store.is_open && (
          <p className="mb-4 rounded-lg bg-your-orange/10 px-4 py-3 text-sm font-semibold text-your-orange">
            {store.closed_message || 'We are not taking online orders right now.'} You can still browse the menu.
          </p>
        )}
        {/* Sticky search + category chips on mobile */}
        <div className="sticky top-14 z-30 -mx-4 mb-4 border-b border-gray-100 bg-white/95 px-4 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 md:static md:mx-0 md:mb-8 md:border-0 md:bg-transparent md:px-0 md:py-0 md:backdrop-blur-none">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400" />
            <input
              ref={searchInputRef}
              type="search"
              placeholder="Search menu…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-base text-your-black outline-none focus:border-your-orange dark:border-zinc-700 dark:bg-zinc-900 dark:text-white dark:placeholder:text-zinc-500"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {categories.map((cat) => {
              const count = filteredMenuItems.filter((i) => i.category === cat).length;
              if (!count) return null;
              const active = activeChip === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => jumpToCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold uppercase tracking-wide ${
                    active
                      ? 'bg-your-orange text-white'
                      : 'bg-[#F3F4F6] text-your-black dark:bg-zinc-800 dark:text-zinc-100'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap">
            {[
              { key: 'deals', label: 'Deals', on: dealsOnly, toggle: () => setDealsOnly((p) => !p) },
              { key: 'spicy', label: 'Spicy', on: spicyOnly, toggle: () => setSpicyOnly((p) => !p) },
              { key: '500', label: 'Under 500', on: under500Only, toggle: () => setUnder500Only((p) => !p) },
              {
                key: 'fav',
                label: 'Favorites',
                on: favoritesOnly,
                toggle: () => setFavoritesOnly((p) => !p),
              },
            ].map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={f.toggle}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase ${
                  f.on
                    ? 'bg-your-orange text-white'
                    : 'border border-gray-200 text-gray-700 dark:border-zinc-700 dark:text-zinc-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-zinc-800">
          <AnimatePresence>
            {categories.map((category) => {
              const categoryItems = filteredMenuItems.filter((item) => item.category === category);
              if (categoryItems.length === 0) return null;
              const id = categorySectionId(category);

              return (
                <div key={category} id={id} className="scroll-mt-36 md:scroll-mt-28">
                  <button
                    type="button"
                    onClick={() => toggleCategory(category)}
                    className="flex w-full items-center justify-between py-3 text-left active:bg-gray-50 dark:active:bg-zinc-900 md:py-4"
                  >
                    <span className="text-lg font-bold uppercase tracking-tight text-black dark:text-white md:text-2xl">
                      {category}
                    </span>
                    <span className="mr-2 text-xs text-gray-500 dark:text-zinc-400">({categoryItems.length})</span>
                    <ChevronDown
                      className={`h-5 w-5 transition-transform ${
                        openCategories.has(category) ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence>
                    {openCategories.has(category) && (
                      <div className="grid grid-cols-1 gap-3 pb-5 sm:grid-cols-2 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 md:gap-5">
                        {categoryItems.map((item) => (
                          <MenuItemCard key={item.id} item={item} />
                        ))}
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </AnimatePresence>
        </div>

        {filteredMenuItems.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-gray-500">No items found.</p>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setDealsOnly(false);
                setSpicyOnly(false);
                setUnder500Only(false);
                setFavoritesOnly(false);
              }}
              className="mt-4 rounded-lg bg-your-orange px-6 py-3 text-white"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
