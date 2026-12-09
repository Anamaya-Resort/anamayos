# Sales App (was Reception Desk) + Spa day sheet

Renamed 2026-Dec-08: the menu section "Experience" is now "Folio" (URLs
/dashboard/folio/...; old /dashboard/experience/... links redirect) and
"Reception Desk" is now "Sales App". Code still lives in `src/modules/desk/`.

Module: `src/modules/desk/` (settings in `config.ts`: spa hours 08:00-20:30,
15-min slots, 30-min gap between sessions per room/therapist, tip presets).

## Screens
- **Folio > Sales App** (`/dashboard/incidentals/salesapp`): guest list
  (staying now + arriving within 60 days), tiles Spa / Excursions / Gift Shop
  / Snacks & Bar, guest folio with cancel. Phone = one step at a time; lg+ =
  guest list on the left.
- **Folio > Spa** (`/dashboard/incidentals/spa-schedule`): digital version of the
  paper "Spa Services Bookings" sheet. Rooms across (facilities of type
  spa_room), 15-min rows, therapist hours (staff_availability, per day, split
  shifts allowed) as lanes + "On duty" chips, day note (spa_day_notes). Tap an
  empty spot to book; tap a booking to see/cancel it.

## Data
- Charges are `booking_line_items` (booking_id NOT NULL, so walk-in guests
  need a booking first). Spa add-ons are child lines (parent_line_item_id).
- Price = price on the TREATMENT date (`service_price_changes`, see
  spa-pricing.md). IVA 13% from `tax_rates` per line; tips in `tip_amount`
  (untaxed); practitioner payout snapshot in `commission_amount`.
- Any active practitioner can be booked for any treatment; the treatment's
  `service_providers` show first with a green dot.

API: `/api/desk/{guests,catalog,charges,day}` (staff, access level 3+).
Migrations 00070 (folio completion) and 00071 (rooms, day notes, therapists).

## 2026-Dec-08: taking over from Seven Suite POS (migrations 00098, 00099)
- **Walk-ins**: "Walk-in" under the guest search creates the person (placeholder
  email if none given) and a same-day booking with status checked_in, which is
  their folio.
- **Payments**: under the folio, "Take payment" records Cash or Card. Stored in
  `transactions` (merchant_name 'Desk', fund_method cash_usd/card, payment_kind
  extras, received_by_person_id), so they also show in `payments_received`.
  Staying guests still settle at checkout; the folio shows Paid and Balance.
- **Open-price treatments** (`service_catalog.is_open_price`: Special Massage,
  Massage Upgrade, Sound Healing, Astrology): the desk types the price; the
  practitioner earns `DESK_CONFIG.openPriceShare` (50%).
- **Receptionist commission**: `desk_commission_rules` (per product, or per
  category inherited down the tree; % of house share or fixed per unit).
  House share = price minus practitioner payout (spa) or supplier cost
  (`net_price`, excursions/transport/consignment). Snapshot in
  `booking_line_items.desk_commission_amount` for `booked_by_person_id`.
  Seeded: excursions and transfers at 50%. No rule = no commission. A % rule
  on an item with no supplier cost gives no commission (cost unknown).
- **Guests**: a trigger gives every booked person the `guest` role.
- **Gift shop**: Folio > Gifts lists every shop item (category `retail`)
  with price, cost (`net_price`), owner (`products.ownership`: house or
  consignment) and maker (`supplier_id`, suppliers with kind gift_shop). Gift
  shop makers are hidden from the Excursions directory. Seven sales history:
  `desk_sales_history`.

- **Misc item** (Folio header, "+ Misc item"): free-typed charge (name, description/note, price). Points at the placeholder product `desk-misc-item` (migration 00100); name in `booking_line_items.notes`, description in `staff_notes`. IVA applies like any item.

## Incidentals (2026-Dec-08)

The menu section is **Incidentals** (`/dashboard/incidentals/...`; old `/dashboard/folio` and `/dashboard/experience` links redirect).

- **Sales App** `/salesapp`: the ring-up screen.
- **Folios** `/folios`: every current guest A-Z, each folio in a collapsible panel (charges, misc item, payments). Header shows total and balance. `listFolios()` in `src/modules/desk/server/folios.ts`.
- **Restaurant, Gift Shop, Transportation, Spa & Treatments, Tours, In House Activities** `/<section>`: the admin for what the Sales App sells. One shared module, `src/modules/item-admin/` (sections in `config.ts`). Each item: name, code, price, cost (gift shop cost, provider price, or therapist share for spa), supplier, category, receptionist commission, for sale or hidden. Spa edits write `service_catalog` (what the Sales App books from) and its product mirror; dated price changes (2027) still apply on top.
- **Receptionist commission**: a section-wide rule (stored on the section's top-level product categories) plus an optional per-item rule, both in `desk_commission_rules`. Off for Restaurant and Gift Shop.
- **Spa Schedule** `/spa-schedule` and **Suppliers** `/suppliers` are the old Spa day sheet and Excursions supplier directory, unchanged.
