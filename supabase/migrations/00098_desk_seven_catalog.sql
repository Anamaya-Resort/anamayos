-- 00098: Reception desk takes over from Seven Suite POS.
--
-- 1. Open-price services ("Special massage", "Massage upgrade"): price is
--    typed at the desk; the practitioner earns DESK_CONFIG.openPriceShare.
-- 2. Gift shop: SKU (Seven code), ownership (house stock vs consignment),
--    cost = products.net_price (what Anamaya pays per unit), maker =
--    products.supplier_id. Consignment makers can carry a default share.
-- 3. Receptionist commission: rules per product or per category; the desk
--    snapshots the amount on each line (desk_commission_amount) for the
--    staff member in booked_by_person_id.
-- 4. Desk payments: walk-ins pay cash or card on the spot. Stored in
--    transactions (merchant 'Desk') with the method and who took it.
-- 5. Seven Suite sales history, per item per period, for reports.
-- 6. Every person with a booking gets the 'guest' role automatically.
-- See docs/seven-suite-pos-audit.md and docs/reception-desk.md.

-- 1 -----------------------------------------------------------------------
alter table service_catalog
  add column if not exists is_open_price boolean not null default false;
comment on column service_catalog.is_open_price is
  'Price is typed at the desk (Seven "Special massage"). price is ignored; commission = price typed x DESK_CONFIG.openPriceShare.';

-- 2 -----------------------------------------------------------------------
alter table products
  add column if not exists sku text,
  add column if not exists ownership text check (ownership in ('house', 'consignment'));
create unique index if not exists products_sku_key on products (sku) where sku is not null;
comment on column products.sku is 'Shop code (carried over from Seven Suite where it existed).';
comment on column products.ownership is
  'Gift shop: house = Anamaya owns the stock; consignment = the maker (supplier_id) owns it and is paid per unit sold. NULL = not set yet.';

alter table suppliers
  add column if not exists consignment_percent numeric(5,2)
  check (consignment_percent is null or (consignment_percent >= 0 and consignment_percent <= 100));
comment on column suppliers.consignment_percent is
  'Consignment maker''s share of the sale price (%) when an item has no cost (net_price) of its own. NULL = not agreed / unknown.';

-- 3 -----------------------------------------------------------------------
create table if not exists desk_commission_rules (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid references products(id) on delete cascade,
  category_id       uuid references product_categories(id) on delete cascade,
  percent_of_house  numeric(5,2) check (percent_of_house is null or (percent_of_house >= 0 and percent_of_house <= 100)),
  fixed_amount      numeric(10,2) check (fixed_amount is null or fixed_amount >= 0),
  is_active         boolean not null default true,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  check ((product_id is null) <> (category_id is null)),
  check ((percent_of_house is null) <> (fixed_amount is null))
);
create unique index if not exists desk_commission_rules_product_key on desk_commission_rules (product_id) where product_id is not null;
create unique index if not exists desk_commission_rules_category_key on desk_commission_rules (category_id) where category_id is not null;
alter table desk_commission_rules enable row level security;
comment on table desk_commission_rules is
  'Receptionist commission. A product rule beats its category rule; categories inherit from their parent. percent_of_house = % of what Anamaya keeps (price minus practitioner payout or supplier cost). Fixed = per unit.';

alter table booking_line_items
  add column if not exists desk_commission_amount numeric(10,2);
comment on column booking_line_items.desk_commission_amount is
  'Receptionist commission snapshot for booked_by_person_id, from desk_commission_rules at the time of booking.';

-- 4 -----------------------------------------------------------------------
-- Desk payments are transactions rows: class card_payment / non_cc_payment,
-- status 'complete', merchant_name 'Desk', payment_kind 'extras',
-- fund_method card | cash_usd | cash_crc (amount always in USD), so they
-- also appear in the payments_received view.
alter table transactions
  add column if not exists received_by_person_id uuid references persons(id) on delete set null;
comment on column transactions.received_by_person_id is 'Desk payments: the staff member who took the payment.';

-- 5 -----------------------------------------------------------------------
create table if not exists desk_sales_history (
  id            uuid primary key default gen_random_uuid(),
  source        text not null default 'seven_suite',
  period_start  date not null,
  period_end    date not null,
  department    text not null,
  item_code     text not null,
  item_name     text not null,
  product_id    uuid references products(id) on delete set null,
  quantity      numeric(12,2) not null default 0,
  gross         numeric(12,2) not null default 0,
  discount      numeric(12,2) not null default 0,
  tax           numeric(12,2) not null default 0,
  service       numeric(12,2) not null default 0,
  total         numeric(12,2) not null default 0,
  created_at    timestamptz not null default now(),
  unique (source, period_start, period_end, item_code)
);
alter table desk_sales_history enable row level security;
comment on table desk_sales_history is 'Sales per item per period imported from Seven Suite (gross = before discount and tax, USD).';

-- 6 -----------------------------------------------------------------------
create or replace function ensure_booking_guest_role() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  guest_role uuid;
begin
  if new.person_id is null then return new; end if;
  select id into guest_role from roles where slug = 'guest';
  if guest_role is null then return new; end if;
  if not exists (select 1 from person_roles where person_id = new.person_id and role_id = guest_role) then
    insert into person_roles (person_id, role_id) values (new.person_id, guest_role);
  end if;
  return new;
end;
$$;
revoke all on function ensure_booking_guest_role() from public, anon, authenticated;

drop trigger if exists bookings_ensure_guest_role on bookings;
create trigger bookings_ensure_guest_role
  after insert or update of person_id on bookings
  for each row execute function ensure_booking_guest_role();

insert into person_roles (person_id, role_id)
select distinct b.person_id, r.id
  from bookings b cross join roles r
 where r.slug = 'guest' and b.person_id is not null
   and not exists (select 1 from person_roles pr where pr.person_id = b.person_id and pr.role_id = r.id);

-- No policies on the new tables: read/written only by the server (service role).

-- Seed: receptionist gets 50% of what Anamaya earns on excursions and
-- transport (Geoff, 2026-Dec-08). Spa and classes: no rule until decided.
insert into desk_commission_rules (category_id, percent_of_house, notes)
select id, 50, '50% of the commission Anamaya receives from the provider'
  from product_categories where slug in ('excursions', 'transfers')
on conflict do nothing;
