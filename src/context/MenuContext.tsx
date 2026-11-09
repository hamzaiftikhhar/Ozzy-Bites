'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { MenuItem } from '@/data/menuData';
import { resolvePosMedia } from '@/data/posMediaRegistry';
import { ApiError, fromMinor, menuApi, type ApiMenu, type ApiStore } from '@/lib/api';

type MenuStatus = 'loading' | 'ready' | 'error';

type MenuContextValue = {
  status: MenuStatus;
  error: string | null;
  /** Items in the existing frontend MenuItem shape (prices in rupees for display). */
  items: MenuItem[];
  categories: string[];
  store: ApiStore | null;
  currencyScale: number;
  version: number | null;
  reload: () => Promise<ApiMenu | null>;
  findItem: (id: number) => MenuItem | undefined;
};

const MenuContext = createContext<MenuContextValue | null>(null);

/** Map the API menu onto the shape the existing components already render. */
export function toMenuItems(menu: ApiMenu): MenuItem[] {
  const scale = menu.currency_scale;
  return menu.categories.flatMap((cat) =>
    cat.items.flatMap((i) => {
      // The current UI supports one required choice group (sizes). Other groups are
      // ignored by the UI (none exist in the seeded menu).
      const sizes = i.options.find((g) => g.required) ?? null;
      const variants = sizes?.choices.map((c) => ({
        label: c.name,
        price: fromMinor(i.price_minor + c.price_delta_minor, scale),
        optionId: c.id,
      }));
      const major = fromMinor(i.price_minor, scale);
      // Prefer POS-id media map when seeded image is missing or when we have a bridge.
      const media = resolvePosMedia({
        websiteMenuItemId: i.id,
        categoryName: cat.name,
        fallbackImage: i.image_url,
      });
      if (media.hide) return [];
      return [
        {
          id: i.id,
          name: i.name,
          description: i.description,
          price: String(major),
          priceLabel: variants?.length ? undefined : `Rs. ${major}`,
          variants: variants?.length ? variants : undefined,
          isvegetarian: i.is_vegetarian,
          isspicy: i.is_spicy,
          category: cat.name,
          menu_img: media.image,
          sold_out: !i.available,
          priceMinor: i.price_minor,
          posProductId: media.kind === 'product' ? media.posId : undefined,
          posDealId: media.kind === 'deal' ? media.posId : undefined,
        } satisfies MenuItem,
      ];
    }),
  );
}

/**
 * Fetches the menu ONCE per page load (the API response is also HTTP-cached for 60 s).
 * Cart interactions never call the backend; checkout re-validates prices server-side.
 */
export function MenuProvider({ children }: { children: React.ReactNode }) {
  const [menu, setMenu] = useState<ApiMenu | null>(null);
  const [status, setStatus] = useState<MenuStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const inflight = useRef<Promise<ApiMenu | null> | null>(null);

  const reload = useCallback(() => {
    if (inflight.current) return inflight.current;
    const p = (async () => {
      setError(null);
      try {
        const m = await menuApi.get();
        if (m) {
          setMenu(m);
          setStatus('ready');
        }
        return m ?? null;
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Could not load the menu.');
        setStatus((s) => (s === 'ready' ? 'ready' : 'error'));
        return null;
      } finally {
        inflight.current = null;
      }
    })();
    inflight.current = p;
    return p;
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<MenuContextValue>(() => {
    const items = menu ? toMenuItems(menu) : [];
    const byId = new Map(items.map((i) => [i.id, i]));
    return {
      status,
      error,
      items,
      categories: menu ? menu.categories.map((c) => c.name) : [],
      store: menu?.store ?? null,
      currencyScale: menu?.currency_scale ?? 2,
      version: menu?.version ?? null,
      reload,
      findItem: (id: number) => byId.get(id),
    };
  }, [menu, status, error, reload]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

export function useMenu() {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error('useMenu must be used within MenuProvider');
  return ctx;
}
