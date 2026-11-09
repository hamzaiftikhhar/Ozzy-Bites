# POS catalog ↔ website images

## How images work

The POS admin JSON you copied **does not include photos**. The website hosts images under `/public`. Mapping is:

```
POS product.id  ──►  posMediaRegistry.POS_PRODUCT_MEDIA[id].image
POS deal.id     ──►  posMediaRegistry.POS_DEAL_MEDIA[id].image
```

Fallback order in `resolvePosMedia()`:

1. Explicit POS product / deal id  
2. Website `menu_item.id` bridge (`WEBSITE_TO_POS`)  
3. POS category name fallback (`Burgers` → burger photo, etc.)  
4. Default `/menu-food/burger.jpg`

When the Worker later syncs live POS JSON, it should **store `pos_product_id` / `pos_deal_id` on each menu row** and leave `image_url` either empty (frontend resolves) or filled from the registry at sync time.

## What you already gave us (good)

| Dump | Use |
|---|---|
| Deals list (`id`, `price`, `worthPrice`, `summary`, `items[]`) | Bundle composition + pricing |
| Products by category click (Burgers, chicken, pizza, fries, Cold Drink, sweet) | Catalog SKUs + prices + stock |
| Nested `productCategory.id` / `name` | Lane mapping |

## What we still need from Network tab / admin

Please capture (Save as HAR or paste JSON) for each:

1. **Full categories list** — every category id + name (you have 1 chicken, 2 Burgers, 3 pizza, 4 fries, 7 sweet, 8 Cold Drink — are there more?).
2. **Complete products for every category** — especially remaining pizza flavors (Tikka, Fajita, Behari kabab large id 61, Chicken Tikka Medium 67, …), pasta rest, wraps, broast quarter/full if separate SKUs.
3. **Product detail endpoint** (if any) — modifiers, sizes, add-ons, availability flags.
4. **Auth for API** — request headers that work (`Authorization`, cookies, API key). Redact secrets; we only need the *shape*.
5. **Base URL + path patterns** — e.g. `GET /api/Products?categoryId=2`, `GET /api/Deals`.
6. **Whether POS can accept order create** — URL + sample request/response (this is separate from catalog sync; see `backend/docs/POS_INTEGRATION.md`).
7. **Images on POS?** — if any product has an `imageUrl` / `photo` field we missed, send one sample. If not, we keep hosting images ourselves (current plan).
8. **Store / hours / delivery fees** from POS if they exist as endpoints.

## Junk to exclude on sync

Auto-hide (already marked `hide: true` in the registry):

- Names like `0000`, `111111111`, `22222`, `P....`, `Khana` (Rs 2)
- `sellingprice === 0` unless explicitly allow-listed
- Placeholder SKUs with nonsense names

## Recommended storefront categories (aligned to POS)

Use POS reality, not the old oversized website taxonomy:

1. Deals  
2. Burgers  
3. Chicken / Broast & wings  
4. Pizza  
5. Fries & sides  
6. Cold drinks  
7. Sweets  

Website “Signature / Elite / Legendere” pizza splits can stay as **filters** later; POS only has `pizza`.
