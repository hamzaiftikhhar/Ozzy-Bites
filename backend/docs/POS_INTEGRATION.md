# POS integration

Status: **no POS provider is configured and no vendor-specific API has been implemented.**
What exists today:

| Piece | State |
|---|---|
| `PosAdapter` interface (`src/providers/pos/interface.ts`) | done |
| `MockPosAdapter` (dev/test only, refused in production) | done, tested |
| `GenericWebhookPosAdapter` — signed JSON webhook | done, tested with a stubbed HTTP server, **not with a real POS** |
| Local HTTP Mock POS (`backend/mock-pos/`) for catalog push + order receive | done — see `backend/mock-pos/README.md` |
| Transactional outbox in D1 + Cloudflare Queue + DLQ + cron recovery | done, tested |
| Signed inbound status webhook `POST /api/webhooks/pos/status` | done, tested |

## How an order reaches the POS

1. Checkout writes the order, its items **and** a `pos_outbox` row in one D1 transaction.
2. If the POS is enabled, the outbox id is published to the `ozzy-pos-orders` queue.
   If publishing fails, the order is still safe — the cron job (every 5 min) re-enqueues
   pending events that were never sent.
3. The queue consumer loads the outbox row and calls the adapter.
   - success → outbox `delivered`, order `pos_status = sent` (+ `pos_external_id` if returned)
   - temporary failure (timeout, network, 5xx, 429) → retry with backoff 30 s, 60 s, 120 s, 240 s
   - 5th failure or a permanent rejection (4xx) → outbox `failed`, order `pos_status = failed`
   - repeated consumer crashes → message lands in `ozzy-pos-orders-dlq` → marked `failed`
4. Failed orders are never lost: they stay visible to the customer and appear in
   `GET /api/admin/orders/attention`; `POST /api/admin/orders/:id/pos/replay` re-sends.
5. Already delivered events are skipped (duplicate protection), and every request carries
   a stable `Idempotency-Key` so a POS can de-duplicate on its side.

`pos_status` (delivery to the POS) is separate from `order_status`
(placed → accepted → preparing → ready → [out_for_delivery] → completed / cancelled).
Reaching the POS does **not** mark an order accepted; only staff or the POS do that.

When `POS_ENABLED=false` orders are saved as `awaiting_pos_configuration`, their outbox
event is `held`, no external id is invented, and the customer page says the order is
saved (and suggests WhatsApp to reach the kitchen quickly).

## Generic webhook contract (if your POS can accept webhooks)

```http
POST {POS_WEBHOOK_URL}
Content-Type: application/json
Idempotency-Key: {event_id}
X-Ozzy-Event: order.created
X-Ozzy-Signature: t={unix_seconds},v1={hex(HMAC_SHA256(POS_WEBHOOK_SECRET, "{t}.{raw_body}"))}
```

Body (`PosOrderPayload`): `event_id, event_type, order_id, order_number, created_at,
store_name, fulfillment_type, payment{method,status}, currency,
amounts{subtotal_minor,tax_minor,delivery_fee_minor,total_minor}, customer{name,phone_number},
delivery_address, notes, allergy_notes, items[{menu_item_id,name,quantity,unit_price_minor,line_total_minor,options[]}]`.
Amounts are integer minor units (PKR paisa: 61000 = Rs. 610).

Response: any 2xx = accepted; optional JSON `{"external_id": "..."}` (or `id`).
408/425/429/5xx = retry; other 4xx = permanent rejection.

### Inbound status updates

```http
POST https://api.ozzybites.pk/api/webhooks/pos/status
Content-Type: application/json
X-Pos-Signature: t={unix_seconds},v1={hex(HMAC_SHA256(POS_WEBHOOK_SECRET, "{t}.{raw_body}"))}

{ "event_id": "unique-id", "status": "preparing", "order_number": "OZ-7K3M9Q" }
```

Reference by `order_number`, `order_id` or `external_id`. Unsigned, wrongly signed or
older-than-5-minutes events get `401`; a repeated `event_id` is ignored; transitions that
go backwards are not applied.

## Catalog images (website-hosted)

POS product JSON usually has **no photos**. Map POS `product.id` / `deal.id` → local
assets in `src/data/posMediaRegistry.ts`. See `docs/POS_CATALOG_SYNC.md` for the
sync plan and the Network-tab dumps still needed.

## Information needed to build the real adapter

Please collect from the POS vendor:

1. **POS product/vendor name** and whether it has a public API or partner program.
2. **Authentication**: API key / OAuth client credentials / HMAC — and how keys are issued
   per location.
3. **Order-creation endpoint**: URL, method, sandbox vs production base URLs.
4. **Required payload fields**: item identifiers (do they need their own product/PLU ids?
   then we need a mapping from our `menu_item_id` / option ids), modifiers, taxes,
   order type codes (delivery / takeaway / dine-in), payment-status fields, customer and
   address fields, notes.
5. **Response format**: success shape, error codes, how duplicates are reported.
6. **External order id** field and whether it is returned synchronously.
7. **Idempotency** support (header or field).
8. **Status callbacks/webhooks**: available events, payload, signing method, retry policy —
   or a polling endpoint (would use the optional `getOrderStatus`).
9. Rate limits, timeouts and maintenance windows.

With that, a new class implementing `PosAdapter` (e.g. `src/providers/pos/<vendor>.ts`)
plugs into `getPosAdapter()`; the outbox, queue, retries and admin tools stay as they are.
