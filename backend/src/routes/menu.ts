import { Hono } from 'hono';
import { getMenu, isStoreOpenNow } from '../services/menu-service';
import { notFound, serviceUnavailable } from '../utils/errors';
import type { AppBindings } from '../types';

export const menuRoutes = new Hono<AppBindings>();

const CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300';

menuRoutes.get('/', async (c) => {
  const menu = await getMenu(c.env.DB);
  if (!menu) throw serviceUnavailable('menu_unavailable', 'The menu is not available right now.');
  const open = isStoreOpenNow(menu.store);
  const etag = `W/"menu-${menu.revision}-${open ? 'o' : 'c'}"`;
  c.header('Cache-Control', CACHE_CONTROL);
  c.header('ETag', etag);
  c.header('Vary', 'Origin');
  if (c.req.header('If-None-Match') === etag) return c.body(null, 304);
  return c.json({ ...menu, store: { ...menu.store, is_open: open } });
});

menuRoutes.get('/:id', async (c) => {
  const id = Number(c.req.param('id'));
  if (!Number.isInteger(id) || id <= 0) throw notFound('Menu item not found.');
  const menu = await getMenu(c.env.DB);
  if (!menu) throw serviceUnavailable('menu_unavailable', 'The menu is not available right now.');
  for (const cat of menu.categories) {
    const item = cat.items.find((i) => i.id === id);
    if (item) {
      c.header('Cache-Control', CACHE_CONTROL);
      return c.json({ currency: menu.currency, currency_scale: menu.currency_scale, version: menu.version, item });
    }
  }
  throw notFound('Menu item not found.');
});
