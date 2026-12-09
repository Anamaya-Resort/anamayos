# Seven Suite POS: UI/UX audit (spa, tours, transport, in-house activities)

Read 2026-Dec-08 from https://anamaya.7suite.app/POS (Seven Point of Sales v6.0.90), signed in as reception.
Purpose: decide which parts AnamayOS replaces for reception's spa and excursion bookings.
Screenshots (private, not in this public repo): /Users/geoffreymccabe/Documents/Anamaya Seven Suite audit/screens/
No guest data, provider contact details or revenue figures are recorded here on purpose (this repo is public).

## The big finding
Seven is used as a **till, not a booking system**. Every sales point shows "Consecutivo de Reservas 0": its
Reservas module has never held a booking, and the hourly planner is empty. The spa sales point has run 2,572
shifts. So bookings (who, when, which therapist or operator) live outside Seven today: on paper, WhatsApp or in
people's heads. Seven only records the sale at the end and posts it to the guest's room or takes payment.

That is the gap AnamayOS should fill: the booking and scheduling side, which Seven has but nobody uses.

## Geoff's requirements (2026-Dec-08)
1. Keep the same 6 categories: 01 Restaurante, 02 Gift Shop, 03 Transportation, 04 Spa & Treatment, 05 Tours,
   06 In House Activities.
2. **The ring-up screen must be easy and fully responsive: phone, tablet and computer.** Big tap targets, no
   on-screen keyboard (Seven draws its own), no tiny jqGrid tables, one column on a phone.
3. Staff keep their Seven PIN (they set it themselves the first time; see desk_staff).
4. Wherever Seven manages data badly, simplify it (list below).

## How guests actually pay (2026 payments report)
Every POS payment in 2026 went to **Room Charge** or **Folio Cuenta Casa** (the house folio). No card, cash or
bank-transfer payment was taken at any sales point; guests settle at checkout in Front Desk. Tips were recorded
only at the spa. So the new desk's main job is: pick the guest's stay, add the service, post it to their bill
(plus a tip at the spa). Card/cash at the desk can come later.

## Bad data management in Seven, and the simpler AnamayOS version
| Seven today | AnamayOS |
|---|---|
| Every service copied once per provider (96 spa treatments became 271 items; routes copied per driver) | One service, many providers |
| Group size as separate items ("1 pax", "2 pax", "3 pax", "Group") | One service with a pax field and price tiers |
| A therapist is recorded 3 times: as the item's subfamily, as a "sales agent", and as an item note ("Therapist" note category) | One provider record, picked once on the booking |
| Two staff systems: 17 cashier logins and 9 waiter PINs, with different names and codes | One desk staff list, one PIN each (desk_staff) |
| Cost of every item is 0.00, so payouts are worked out outside Seven | Provider cost per service, payouts automatic |
| Bookings module unused; sale re-keyed at the till | The booking becomes the charge when the service is delivered |
| Only 5 of 19 providers have contact details | Providers live in AnamayOS suppliers with contacts |
| Restaurant meal periods ("Servicio": Restaurant/Lunch/Dinner/All day) forced onto spa and tours | No meal periods outside the restaurant |
| Discounts are 6 fixed codes (10/15/20/30/40/50%) | Discount % or amount with a reason |
| Line voids: 2 reasons (customer return, typing error) | Same two plus free text, always logged with who |
| 990 active items, of which only 327 sold anything in 2026 | Start from what sold, archive the rest |

## Suite map
Seven Suite modules on the account ("Anamaya Internacional"): Management, Front Desk (hotel, separate login),
Point of Sales, Payroll, Digital Invoices (Costa Rica e-invoicing, "Seven DICR"), Helpdesk, Academy.
Room Charge from the POS lands in Front Desk folios.

## Operational screens (POS)

### 1. Sales point picker (SeleccionPOS.aspx)
A grid of photo tiles, one per sales point, each labelled Open or Closed:
01 Restaurante, 02 Gift Shop, 03 Transportation, 04 Spa & Treatment, 05 Tours, 06 In House Activities.
Bottom bar: Activación (open a shift), Opciones (shift history, security log, change domain, card close-out,
about), Ayuda, Idioma (EN/ES/FR/PT), Parámetros (back office), Control de Órdenes (kitchen display picker),
Reservas, Cerrar Sesión. Top: red alerts from the e-invoicing link (rejected invoices, unsent emails).

### 2. Waiter PIN (IngresarClave.aspx)
Entering a sales point asks for a "Clave de Salonero" on an on-screen keyboard. Every sale is tied to a staff
member this way. (I stopped here: the order-taking screen behind it needs a staff PIN. Still to capture.)

### 3. Bookings form (Reservas.aspx), unused
One record per booking, left column lists booking numbers. Tabs: Información and Elementos (items booked).
Fields: number, guest name, pax, guarantee deposit button, from and to date/time, reference, booking date, ID
number, phone, email, room or invoice account (yellow lookup plus Asignar), currency, service (meal period:
Restaurant/Lunch/Dinner/All day), price modifier (10 to 50% discounts), waiter, sales agent (the provider),
created by, status changed by, status date, notes, cancellation reason.
Statuses (toolbar buttons): Solicitada (requested), Confirmada, Anulación (cancelled), Lista de Espera (wait
list), Bloqueo (blocked slot). Toolbar also: first/prev/next/last, email the booking, search, new, save,
cancel. Bottom: print list, hourly planner, daily planner, daily planner by room, print, cancel.
History view (Histórico) is the same form read-only.

### 4. Hourly planner (PlaneacionHoras.aspx)
Grid of rows by time columns. Filters: sales point, room ("Salón"), date, from/to hour, slot size (15, 25, 30,
60, 120 min), which statuses to show. Rows can be "Elemento" (rooms/tables 01 to 10) or "Agente de Ventas /
healers" (providers). This is the closest thing to what reception needs, and it's empty.
Also a daily planner and a daily-by-room planner (not opened).

## Back office (Parámetros, "Point of Sales Settings")
Menu groups and the screens that matter for us:
- **Configuración:** Familias, Subfamilias, Artículos, Ficha Técnica, Inventarios, Servicios, Planes, Tipos de
  Cobro, Modificadores de Precio, Puntos de Venta, Distribución de PV y Mesas, Parámetros Generales, tax
  exemptions, Camareros (staff with PINs), **Agentes de Ventas**, item notes, kitchens, printers, line voids,
  dish order, email, POS groups, currencies, element types, cash denominations, tax groups and links, deposit
  links.
- **Autorizaciones:** per-sales-point and per-printer permissions, printer redirects, internal credits, company
  profiles.
- **Históricos / Estadísticas:** sales/returns, payments, invoices, shifts, statistics, tax exemptions,
  inventory, tickets, cards, vouchers, deposits, booking history.
- **Consultas:** by sales point, by waiter, customer list. **Complementos:** links to e-invoicing (DICR) and DEGA.

### Item catalog (Artículos)
Grid: code, description, cost, unit factor, unit cost, family, subfamily, dish order, alternative, price G,
CABYS tax code (Costa Rica). Below: price per currency (price, ratio, margin %), direct notes, note
categories, photo and large photo, "package detail", bulk price change, label printing.
How Anamaya uses it:
- **Family = the department** (Spa & Treatments, Tours, Transportation, In House Activities, Yoga Classes).
- **Subfamily = the provider** (a therapist, a tour operator, a driver, a retreat teacher).
- So **every service is duplicated once per provider**: "A. 60 min Relaxing" exists separately under each
  therapist; "Anamaya-Cobano 2 pax" exists under each driver. Page 1 alone had 185 transport items across
  about 20 drivers and companies, and about 33 spa items.
- Group sizes are separate items too ("1 pax", "2 pax", "3 pax", "Group").
- Cost is 0.00 everywhere: what Anamaya pays the provider isn't tracked in Seven.

### Providers (Agentes de Ventas)
Code (SPA-1, T-1, TR-1...), ID number, name, phone, email, address. An "Disponibilidad" (availability) popup
takes a date and a from/to time, but isn't filled in. Provider codes are prefixed by department: SPA- for
therapists, T- for tour operators, TR- for transport.

### Payment types (Tipos de Cobro)
Amex, Cash colones, Cash dollars, House account, Discover, House account folio, External folio, Mastercard,
**Room Charge**, Visa. Currencies: USD and colones.

### Reports (Ventas / Devoluciones)
Filters: item range, sales point, currency, payment type, cashier, shift, waiter, modifier, family, subfamily,
service, date or date-time range. Group by family, sales point or waiter. Report types: family, subfamily,
item, item/note, date, date/item, house account, waiter, cashier, service, income account, customer, sales
agent. Best/worst sellers. Output is a paged report viewer with print.
The report by subfamily is effectively a **per-provider sales report**, which is how payouts can be worked out.

### Item notes and add-ons (Observaciones a Artículos)
13 note categories pinned to items, some adding a price: cheese, dressings, eggs, protein, remove, sauce,
breakfast sides, lunch sides, smoothie ingredients (26), smoothie base, sugar, toppings (19), and **Therapist**
(the spa therapists again, as a note). AnamayOS: restaurant add-ons as item options; therapist is the provider.

### Payment setup
Payment types: Amex, Cash colones, Cash USD, House account, Discover, House folio, External folio, Mastercard,
Room Charge, Visa (no card commission set). Forms of payment Seven knows: cash, credit account, card, room
credit, internal credit, external front desk, bank transfer, club credit, SINPE, digital platforms.
Currencies USD and colones. Tax: 13% IVA on everything; 10% service charge only in the restaurant.

### Shifts and close-out
Every sales point opens and closes shifts (cashier, start, end, first and last invoice). Closing offers about 25
printed reports (sales by item, collections summary, cash summary, voids, discounts, pending tables, by waiter,
by family, card payments, deposits). Over-built for a desk that only posts to room bills: AnamayOS needs a
daily summary per department and per provider, not shifts.

### Invoices (Facturas)
Searchable by sales point, item, currency, shift, payment type, close date, folio number, void reason, company
profile, room (58 rooms and bed units from Front Desk: ANAHATA, ANAHATA_1..3, ANANDA...). Actions: export PDF,
void invoice, email invoice. Costa Rica e-invoicing runs through Seven DICR (company profiles hold the tax ID,
activity code and address for electronic receipts).

### Other screens (exist, not needed for spa and excursions)
Recipes and stock (Ficha Técnica, Inventarios with sections Accommodation, Admin, F&B, Gift Shop, Maintenance),
tables and floor plans (Tipo de Elementos, Distribución), kitchens and ticket timing (Comandas), printers,
email accounts, POS groups, internal credits, vouchers, cards, guarantee deposits (all empty or unused),
per-sales-point item permissions (Autorizaciones), statistics by nationality, hour, plan or item.

### Not reachable without a staff PIN
The ring-up screens themselves (POS.aspx table map, Facturacion.aspx billing, Front Desk guest lookup,
operational reports, card close-out, reopen invoice). Seven's online manual (mysevenmanuales.jimdo.com) is dead.

## What AnamayOS should copy, and what to drop
Keep (these are what reception actually needs):
1. One booking record: guest (linked to their AnamayOS booking and room), service, provider, date and time,
   pax, status (requested, confirmed, cancelled, wait list, blocked), notes, cancellation reason, who changed it.
2. A day planner with providers or rooms as rows and time slots as columns, filtered by department.
3. Provider availability (blocks of time per day).
4. Per-provider sales totals for a date range, by department.
5. Payment: room charge to the guest's folio, or card/cash.

Do better than Seven:
- One service with many providers, not a copy of each service per provider. Group size as a quantity or price
  tier, not separate items.
- Track the provider's cost per service, so payouts and margin come out automatically.
- Bookings drive the sale: a confirmed, delivered booking becomes the charge, instead of re-keying it in a till.

Drop (restaurant and till features we don't need here): tables and floor plans, kitchens and kitchen display,
dish order, printers and printer redirects, cash denominations, shift close-out, inventory and recipes.

## Data pulled out of Seven (2026-Dec-08)
Kept privately (contact details, sales money and staff names; never in this repo):
/Users/geoffreymccabe/Documents/Anamaya Seven Suite audit/data/
- seven_catalog_by_category.csv: every active item (990) with category, family, code, service name, provider,
  USD price, and 2026 quantity and net sales (Jan 1 to Dec 7).
- items_raw.tsv, sales_by_item_2026.tsv, settings_raw.txt (providers with contact fields, subfamilies, staff
  names and codes, families, price modifiers, payment types, services, per-sales-point settings).
Staff PINs were deliberately not copied: staff set their PIN in AnamayOS themselves (they can reuse the same one).
The 9 Seven staff (codes 01 to 10) are replicated in the desk_staff table (migration 00097) with empty PINs;
Geoff purges old ones later. Code 07 "seven" looks like the vendor's support login.

Shape of the catalog per category (items / sold at least once in 2026 / distinct service names / providers):
- 01 Restaurante: 243 / 54 / 211 / 24 (subfamilies here are menu sections, not providers)
- 02 Gift Shop: 216 / 54 / 211 / 28 (subfamilies are product makers and consignment brands)
- 03 Transportation: 186 / 64 / 150 / 22
- 04 Spa & Treatment: 271 / 131 / 96 / 14 (the same menu repeated per therapist)
- 05 Tours: 51 / 12 / 46 / 18
- 06 In House Activities: 23 / 12 / 20 / 13 (includes Yoga Classes, Workshops, Private Classes families)
Only 5 of the 19 "sales agents" have a phone or email in Seven (all spa therapists); tour and transport
operators have names only, so their contacts must come from AnamayOS suppliers.

## Still to capture
- The order-taking screen inside a sales point (needs a staff PIN entered by a person).
- Daily planner and daily-by-room planner screens.
- How Room Charge picks the guest (the Front Desk lookup).
