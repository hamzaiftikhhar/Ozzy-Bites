# Ozzy Bites SQLite database snapshot

- File: `ec2/data/ozzy.sqlite`
- Generated: 2026-12-08T15:08:35.557Z
- Tables: 7

## Table: `addresses` (0 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | TEXT |  | yes |  |
| customer_id | TEXT | yes |  |  |
| label | TEXT |  |  |  |
| recipient_name | TEXT |  |  |  |
| phone_number | TEXT |  |  |  |
| address_line_1 | TEXT | yes |  |  |
| address_line_2 | TEXT |  |  |  |
| area | TEXT |  |  |  |
| city | TEXT |  |  |  |
| postal_code | TEXT |  |  |  |
| delivery_instructions | TEXT |  |  |  |
| is_default | INTEGER | yes |  | 0 |

_No rows._

## Table: `categories` (12 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | TEXT |  | yes |  |
| name | TEXT | yes |  |  |
| description | TEXT |  |  |  |
| display_order | INTEGER | yes |  | 0 |
| is_active | INTEGER | yes |  | 1 |

Sample (up to 50 rows):

| id | name | description | display_order | is_active |
| --- | --- | --- | --- | --- |
| deals | Deals |  | 1 | 1 |
| broast | Broast |  | 2 | 1 |
| starters | Starters |  | 3 | 1 |
| burgers | Burgers |  | 4 | 1 |
| platter | Platter |  | 5 | 1 |
| signature-pizza | Signature Pizza |  | 6 | 1 |
| elite-slice-pizza | Elite Slice Pizza |  | 7 | 1 |
| legendere-pizza | Legendere Pizza |  | 8 | 1 |
| special-pizza | Special Pizza |  | 9 | 1 |
| cheesy-and-crispy | Cheesy & Crispy |  | 10 | 1 |
| soft-drinks | Soft Drinks |  | 11 | 1 |
| ice-cream | Ice Cream |  | 12 | 1 |

## Table: `customers` (1 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | TEXT |  | yes |  |
| phone_number | TEXT | yes |  |  |
| name | TEXT |  |  |  |
| email | TEXT |  |  |  |
| created_at | TEXT | yes |  |  |

Sample (up to 50 rows):

| id | phone_number | name | email | created_at |
| --- | --- | --- | --- | --- |
| f3ac6f3a-0d8b-45da-8e05-e2c1ae67df97 | 03001357652 | E2E Student |  | 2026-12-08T09:15:57.905Z |

## Table: `menu_item_options` (85 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | INTEGER |  | yes |  |
| item_id | INTEGER | yes |  |  |
| option_group | TEXT | yes |  |  |
| option_name | TEXT | yes |  |  |
| price_delta_minor | INTEGER | yes |  | 0 |
| is_required | INTEGER | yes |  | 0 |
| display_order | INTEGER | yes |  | 0 |
| is_active | INTEGER | yes |  | 1 |

Sample (up to 15 rows):

| id | item_id | option_group | option_name | price_delta_minor | is_required | display_order | is_active |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 110 | Size | Quarter | 0 | 1 | 1 | 1 |
| 2 | 110 | Size | Half | 61000 | 1 | 2 | 1 |
| 3 | 110 | Size | Full | 165000 | 1 | 3 | 1 |
| 4 | 3 | Size | 5 pcs | 0 | 1 | 1 | 1 |
| 5 | 3 | Size | 10 pcs | 36000 | 1 | 2 | 1 |
| 6 | 4 | Size | 5 pcs | 0 | 1 | 1 | 1 |
| 7 | 4 | Size | 10 pcs | 36000 | 1 | 2 | 1 |
| 8 | 6 | Size | 1 pc | 0 | 1 | 1 | 1 |
| 9 | 6 | Size | 3 pcs | 55000 | 1 | 2 | 1 |
| 10 | 11 | Size | Small | 0 | 1 | 1 | 1 |
| 11 | 11 | Size | Large | 50000 | 1 | 2 | 1 |
| 12 | 40 | Size | Medium | 0 | 1 | 1 | 1 |
| 13 | 40 | Size | Large | 60000 | 1 | 2 | 1 |
| 14 | 40 | Size | XL | 150000 | 1 | 3 | 1 |
| 15 | 41 | Size | Medium | 0 | 1 | 1 | 1 |

_…and 70 more rows._

## Table: `menu_items` (62 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | INTEGER |  | yes |  |
| category_id | TEXT | yes |  |  |
| name | TEXT | yes |  |  |
| description | TEXT | yes |  | '' |
| price_minor | INTEGER | yes |  |  |
| image_url | TEXT |  |  |  |
| is_available | INTEGER | yes |  | 1 |
| is_active | INTEGER | yes |  | 1 |
| is_vegetarian | INTEGER | yes |  | 0 |
| is_spicy | INTEGER | yes |  | 0 |
| display_order | INTEGER | yes |  | 0 |

Sample (up to 15 rows):

| id | category_id | name | description | price_minor | image_url | is_available | is_active | is_vegetarian | is_spicy | display_order |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | starters | Ozzy Sandwich | Black pepper chicken with fresh tomatoes, cucumbers, sweet corn, lettuce, and... | 79000 | /menu-food/ozzy-sandwich.jpg | 1 | 1 | 0 | 0 | 10 |
| 2 | starters | Calzone Chunks | 4 pcs stuffed calzone chunks served with sauce and fries. | 99000 | /menu-food/calzone-chunks.jpg | 1 | 1 | 0 | 0 | 11 |
| 3 | starters | Hot Wings | Chicken wings marinated in special sauce. | 39000 | /menu-food/hot-wings.jpg | 1 | 1 | 0 | 1 | 12 |
| 4 | starters | Flaming Wings | Fresh oven-baked wings tossed in hot peri sauce. | 39000 | /menu-food/flaming-wings.jpg | 1 | 1 | 0 | 1 | 13 |
| 5 | starters | Arabic Roll | Explore delicious Arabic roll. | 44000 | /menu-food/arabic-roll.jpg | 1 | 1 | 0 | 0 | 14 |
| 6 | starters | Fried Chicken | Tender and juicy chicken coated with crispy coating. | 29000 | /menu-food/injected-broast-hq.jpg | 1 | 1 | 0 | 0 | 15 |
| 7 | starters | Spin Roll | BBQ Roll or Behari Roll — 4 pcs half cut. | 63000 | /menu-food/spin-roll.jpg | 1 | 1 | 0 | 0 | 16 |
| 8 | starters | Hot Shots | Crispy hot shots — perfect for sharing. | 45000 | /menu-food/arabian-nuggets.jpg | 1 | 1 | 0 | 1 | 17 |
| 9 | starters | Chicken Nuggets | Golden crispy chicken nuggets — 5 pcs. | 26000 | /menu-food/arabian-nuggets.jpg | 1 | 1 | 0 | 0 | 18 |
| 10 | starters | Arabian Nuggets | Arabian-style nuggets — 5 pcs. | 31000 | /menu-food/arabian-nuggets.jpg | 1 | 1 | 0 | 0 | 19 |
| 11 | starters | Ozzy Cheese Stick | Cheese, chicken, special sauce and olive. | 69000 | /menu-food/pizza.jpg | 1 | 1 | 0 | 0 | 20 |
| 20 | burgers | Patty Burger | Classic patty burger made fresh. | 34000 | /menu-food/burger.jpg | 1 | 1 | 0 | 0 | 21 |
| 21 | burgers | Chicken Spice | Spiced chicken burger with bold flavor. | 31000 | /hero/burger.jpg | 1 | 1 | 0 | 1 | 22 |
| 22 | burgers | Blaze | Fiery blaze burger for spice lovers. | 39000 | /menu-food/burger.jpg | 1 | 1 | 0 | 1 | 23 |
| 23 | burgers | Mighty Thunder | Big flavor thunder burger — bold and filling. | 59000 | /hero/burger.jpg | 1 | 1 | 0 | 0 | 24 |

_…and 47 more rows._

## Table: `orders` (1 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| id | TEXT |  | yes |  |
| order_number | TEXT | yes |  |  |
| customer_id | TEXT | yes |  |  |
| status | TEXT | yes |  |  |
| payment_status | TEXT | yes |  |  |
| payment_method | TEXT | yes |  |  |
| fulfillment_type | TEXT | yes |  |  |
| currency | TEXT | yes |  |  |
| subtotal_minor | INTEGER | yes |  |  |
| tax_minor | INTEGER | yes |  |  |
| delivery_fee_minor | INTEGER | yes |  |  |
| total_minor | INTEGER | yes |  |  |
| items_json | TEXT | yes |  |  |
| delivery_address_json | TEXT |  |  |  |
| customer_json | TEXT | yes |  |  |
| notes | TEXT |  |  |  |
| pos_status | TEXT | yes |  |  |
| idempotency_key | TEXT |  |  |  |
| created_at | TEXT | yes |  |  |
| updated_at | TEXT | yes |  |  |

Sample (up to 15 rows):

| id | order_number | customer_id | status | payment_status | payment_method | fulfillment_type | currency | subtotal_minor | tax_minor | delivery_fee_minor | total_minor | items_json | delivery_address_json | customer_json | notes | pos_status | idempotency_key | created_at | updated_at |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 3d23c32d-c902-496c-b810-47a06895981a | OZ-357968 | f3ac6f3a-0d8b-45da-8e05-e2c1ae67df97 | placed | unpaid | cash | dine_in | PKR | 61000 | 0 | 0 | 61000 | [{"menu_item_id":101,"name":"Deal 1","unit_price_minor":61000,"quantity":1,"o... |  | {"name":"E2E Student","phone_number":"03001357652"} |  | sent | e2e-1796721357948 | 2026-12-08T09:15:57.968Z | 2026-12-08T09:15:57.968Z |

## Table: `sessions` (1 rows)

| Column | Type | NotNull | PK | Default |
|---|---|---|---|---|
| token | TEXT |  | yes |  |
| customer_id | TEXT | yes |  |  |
| expires_at | TEXT | yes |  |  |

Sample (up to 50 rows):

| token | customer_id | expires_at |
| --- | --- | --- |
| f08c8432-a912-4695-a10c-0b0619078656 | f3ac6f3a-0d8b-45da-8e05-e2c1ae67df97 | 2027-01-07T09:15:57.908Z |

## Summary counts

- **addresses**: 0
- **categories**: 12
- **customers**: 1
- **menu_item_options**: 85
- **menu_items**: 62
- **orders**: 1
- **sessions**: 1
