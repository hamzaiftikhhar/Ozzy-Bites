-- Ozzy Bites ordering backend — initial schema (Cloudflare D1 / SQLite).
-- Conventions:
--   * All timestamps are INTEGER unix epoch milliseconds (UTC).
--   * All money is INTEGER minor units of the store currency (PKR: 1 rupee = 100 minor).
--   * Booleans are INTEGER 0/1.
--   * JSON columns are TEXT containing JSON.

-- ---------------------------------------------------------------------------
-- Customers & authentication
-- ---------------------------------------------------------------------------
CREATE TABLE customers (
  id                TEXT PRIMARY KEY,
  name              TEXT,
  email             TEXT,
  phone_number      TEXT NOT NULL UNIQUE,          -- E.164, e.g. +923001234567
  phone_verified_at INTEGER,
  deleted_at        INTEGER,                       -- set when the customer asks for deletion
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL
);

CREATE TABLE customer_addresses (
  id                    TEXT PRIMARY KEY,
  customer_id           TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  label                 TEXT,
  recipient_name        TEXT,
  phone_number          TEXT,
  address_line_1        TEXT NOT NULL,
  address_line_2        TEXT,
  area                  TEXT,                      -- delivery area (validated against store_settings.delivery_areas)
  city                  TEXT,
  postal_code           TEXT,
  delivery_instructions TEXT,
  is_default            INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
  created_at            INTEGER NOT NULL,
  updated_at            INTEGER NOT NULL
);
CREATE INDEX idx_customer_addresses_customer ON customer_addresses(customer_id);
-- At most one default address per customer.
CREATE UNIQUE INDEX uq_customer_addresses_default ON customer_addresses(customer_id) WHERE is_default = 1;

CREATE TABLE otp_challenges (
  id                  TEXT PRIMARY KEY,
  phone_number        TEXT NOT NULL,
  otp_hash            TEXT NOT NULL,               -- HMAC-SHA256, never the code itself
  expires_at          INTEGER NOT NULL,
  attempts            INTEGER NOT NULL DEFAULT 0,
  max_attempts        INTEGER NOT NULL DEFAULT 5,
  resend_available_at INTEGER NOT NULL,
  consumed_at         INTEGER,
  created_at          INTEGER NOT NULL
);
CREATE INDEX idx_otp_challenges_phone_created ON otp_challenges(phone_number, created_at);

CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,                -- SHA-256 of the cookie token
  expires_at  INTEGER NOT NULL,
  revoked_at  INTEGER,
  created_at  INTEGER NOT NULL
);
CREATE INDEX idx_sessions_customer ON sessions(customer_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- Fixed-window counters for abuse protection (per IP / per phone).
CREATE TABLE rate_limits (
  key          TEXT PRIMARY KEY,                   -- e.g. "otp_req_ip:<hash>:<window>"
  count        INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);
CREATE INDEX idx_rate_limits_expires ON rate_limits(expires_at);

-- ---------------------------------------------------------------------------
-- Menu
-- ---------------------------------------------------------------------------
CREATE TABLE menu_categories (
  id            TEXT PRIMARY KEY,                  -- slug, e.g. "signature-pizza"
  name          TEXT NOT NULL,
  description   TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  updated_at    INTEGER NOT NULL
);

CREATE TABLE menu_items (
  id            INTEGER PRIMARY KEY,               -- keeps the existing frontend numeric ids
  category_id   TEXT NOT NULL REFERENCES menu_categories(id),
  name          TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  price_minor   INTEGER NOT NULL CHECK (price_minor >= 0),
  currency      TEXT NOT NULL,
  image_url     TEXT,
  is_available  INTEGER NOT NULL DEFAULT 1 CHECK (is_available IN (0, 1)),  -- 0 = sold out (still listed)
  is_active     INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),     -- 0 = hidden from the menu
  is_vegetarian INTEGER NOT NULL DEFAULT 0 CHECK (is_vegetarian IN (0, 1)),
  is_spicy      INTEGER NOT NULL DEFAULT 0 CHECK (is_spicy IN (0, 1)),
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX idx_menu_items_category ON menu_items(category_id, display_order);

-- Minimal option model: options are grouped (e.g. "Size"); a customer may pick at most
-- one option per group; a required group needs exactly one. Unit price =
-- menu_items.price_minor + SUM(price_delta_minor of selected options).
CREATE TABLE menu_item_options (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id           INTEGER NOT NULL REFERENCES menu_items(id) ON DELETE CASCADE,
  option_group      TEXT NOT NULL,
  option_name       TEXT NOT NULL,
  price_delta_minor INTEGER NOT NULL DEFAULT 0,
  is_required       INTEGER NOT NULL DEFAULT 0 CHECK (is_required IN (0, 1)),
  is_active         INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  display_order     INTEGER NOT NULL DEFAULT 0,
  UNIQUE (item_id, option_group, option_name)
);
CREATE INDEX idx_menu_item_options_item ON menu_item_options(item_id);

-- ---------------------------------------------------------------------------
-- Store settings (single row, id = 1). Nothing here is invented by the code:
-- every fee / minimum / tax value must be configured explicitly.
-- ---------------------------------------------------------------------------
CREATE TABLE store_settings (
  id                            INTEGER PRIMARY KEY CHECK (id = 1),
  store_name                    TEXT NOT NULL,
  currency                      TEXT NOT NULL,
  timezone                      TEXT NOT NULL,
  store_open                    INTEGER NOT NULL DEFAULT 0 CHECK (store_open IN (0, 1)),  -- manual open/closed switch
  closed_message                TEXT,
  opening_hours                 TEXT,             -- JSON, optional weekly schedule (null = not enforced)
  delivery_enabled              INTEGER NOT NULL DEFAULT 0 CHECK (delivery_enabled IN (0, 1)),
  pickup_enabled                INTEGER NOT NULL DEFAULT 0 CHECK (pickup_enabled IN (0, 1)),
  dine_in_enabled               INTEGER NOT NULL DEFAULT 0 CHECK (dine_in_enabled IN (0, 1)),
  delivery_minimum_order_minor  INTEGER NOT NULL DEFAULT 0 CHECK (delivery_minimum_order_minor >= 0),
  delivery_fee_minor            INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_minor >= 0),
  free_delivery_threshold_minor INTEGER,          -- null = never free
  delivery_areas                TEXT NOT NULL DEFAULT '[]',  -- JSON array of strings; [] = any area
  tax_rate_bps                  INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate_bps >= 0),    -- basis points, 1600 = 16%
  prices_include_tax            INTEGER NOT NULL DEFAULT 1 CHECK (prices_include_tax IN (0, 1)),
  payment_methods               TEXT NOT NULL DEFAULT '[]',  -- JSON array, manual methods only
  max_item_quantity             INTEGER NOT NULL DEFAULT 50,
  max_order_lines               INTEGER NOT NULL DEFAULT 40,
  menu_version                  INTEGER NOT NULL DEFAULT 1,  -- bumped on every menu/settings change
  updated_at                    INTEGER NOT NULL
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
CREATE TABLE orders (
  id                        TEXT PRIMARY KEY,
  order_number              TEXT NOT NULL UNIQUE,  -- customer-facing, e.g. OZ-7K3M9Q
  customer_id               TEXT NOT NULL REFERENCES customers(id),
  order_status              TEXT NOT NULL CHECK (order_status IN
                              ('placed','accepted','preparing','ready','out_for_delivery','completed','cancelled')),
  payment_status            TEXT NOT NULL CHECK (payment_status IN ('unpaid','paid','refunded')),
  payment_method            TEXT NOT NULL,
  fulfillment_type          TEXT NOT NULL CHECK (fulfillment_type IN ('delivery','pickup','dine_in')),
  subtotal_minor            INTEGER NOT NULL CHECK (subtotal_minor >= 0),
  tax_minor                 INTEGER NOT NULL CHECK (tax_minor >= 0),
  delivery_fee_minor        INTEGER NOT NULL CHECK (delivery_fee_minor >= 0),
  total_minor               INTEGER NOT NULL CHECK (total_minor >= 0),
  currency                  TEXT NOT NULL,
  delivery_address_snapshot TEXT,                  -- JSON
  customer_snapshot         TEXT NOT NULL,         -- JSON {name, phone_number, email}
  customer_notes            TEXT,
  allergy_notes             TEXT,
  idempotency_key           TEXT NOT NULL,
  request_hash              TEXT NOT NULL,         -- detects key reuse with a different body
  pos_status                TEXT NOT NULL CHECK (pos_status IN
                              ('awaiting_pos_configuration','pending','sent','failed')),
  pos_external_id           TEXT,
  created_at                INTEGER NOT NULL,
  updated_at                INTEGER NOT NULL,
  UNIQUE (customer_id, idempotency_key)
);
CREATE INDEX idx_orders_customer_created ON orders(customer_id, created_at DESC);
CREATE INDEX idx_orders_pos_status ON orders(pos_status, created_at);
CREATE INDEX idx_orders_pos_external ON orders(pos_external_id);

CREATE TABLE order_items (
  id                        INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id                  TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id              INTEGER NOT NULL,      -- no FK: history must survive menu changes
  item_name_snapshot        TEXT NOT NULL,
  unit_price_minor          INTEGER NOT NULL CHECK (unit_price_minor >= 0),
  quantity                  INTEGER NOT NULL CHECK (quantity > 0),
  selected_options_snapshot TEXT NOT NULL DEFAULT '[]',  -- JSON [{id, group, name, price_delta_minor}]
  line_total_minor          INTEGER NOT NULL CHECK (line_total_minor >= 0)
);
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- ---------------------------------------------------------------------------
-- POS transactional outbox (durable source of truth for undelivered events)
-- ---------------------------------------------------------------------------
CREATE TABLE pos_outbox (
  id                 TEXT PRIMARY KEY,
  order_id           TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type         TEXT NOT NULL,                -- "order.created"
  payload            TEXT NOT NULL,                -- JSON PosOrderPayload
  delivery_status    TEXT NOT NULL CHECK (delivery_status IN ('held','pending','delivered','failed')),
  attempts           INTEGER NOT NULL DEFAULT 0,
  next_retry_at      INTEGER,
  last_enqueued_at   INTEGER,
  last_error         TEXT,
  delivered_at       INTEGER,
  created_at         INTEGER NOT NULL,
  updated_at         INTEGER NOT NULL,
  UNIQUE (order_id, event_type)
);
CREATE INDEX idx_pos_outbox_status_retry ON pos_outbox(delivery_status, next_retry_at);

-- Replay protection for signed inbound POS status webhooks.
CREATE TABLE pos_webhook_events (
  event_id    TEXT PRIMARY KEY,
  order_id    TEXT,
  received_at INTEGER NOT NULL
);
CREATE INDEX idx_pos_webhook_events_received ON pos_webhook_events(received_at);
