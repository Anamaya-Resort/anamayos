-- Leader portal, user invites, waivers (2026-Dec-07, Geoff).
-- Private / Independent retreat leaders sign in, register every guest (so each guest gets a
-- bed, a waiver and a folio for extras paid at the end), and keep their own record of what each
-- guest paid THEM. That record is the leader's business: only the leader and superadmins see it.

-- 1. Retreat leaders are NOT staff. At level 3 they could open every booking, guest and
--    transaction. Level 2 = only the pages meant for them (the leader portal).
update roles set access_level = 2 where slug = 'retreat_leader';

-- 2. One-time sign-up links made on the Users screen. Whoever signs in with the link gets the
--    role; if the link names an existing person (e.g. a leader already in AnamayOS from
--    WeTravel), the new login is attached to that person instead of a fresh empty one.
create table if not exists user_invites (
  token        text primary key,
  role_slug    text not null references roles(slug),
  person_id    uuid references persons(id) on delete cascade,
  label        text,
  created_by   uuid references persons(id) on delete set null,
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '14 days',
  used_at      timestamptz,
  used_by      uuid references persons(id) on delete set null,
  revoked_at   timestamptz
);
alter table user_invites enable row level security;
do $$ begin create policy "Service role full access" on user_invites for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- 3. Liability waiver, one per booking. The row is made with a private token when the guest is
--    registered; the guest opens /waiver/<token>, reads it in English or Spanish and signs by
--    typing their name. signed_at null = not signed yet.
create table if not exists waiver_signatures (
  token        text primary key,
  booking_id   uuid not null unique references bookings(id) on delete cascade,
  person_id    uuid references persons(id) on delete set null,
  retreat_id   uuid references retreats(id) on delete set null,
  version      text not null,
  language     text,
  signed_name  text,
  signed_at    timestamptz,
  ip           text,
  user_agent   text,
  created_at   timestamptz not null default now()
);
create index if not exists idx_waiver_signatures_retreat on waiver_signatures(retreat_id);
alter table waiver_signatures enable row level security;
do $$ begin create policy "Service role full access" on waiver_signatures for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- 4. What each guest paid the LEADER (not Anamaya). Leader + superadmins only, enforced in the
--    server code that reads it; never part of payments_received or any Anamaya total.
create table if not exists leader_guest_payments (
  id           uuid primary key default gen_random_uuid(),
  retreat_id   uuid not null references retreats(id) on delete cascade,
  booking_id   uuid not null references bookings(id) on delete cascade,
  amount       numeric(12,2) not null check (amount <> 0),
  currency     text not null default 'USD',
  paid_on      date not null default current_date,
  kind         text not null default 'deposit' check (kind in ('deposit', 'balance', 'other')),
  note         text,
  created_by   uuid references persons(id) on delete set null,
  created_at   timestamptz not null default now()
);
create index if not exists idx_leader_guest_payments_retreat on leader_guest_payments(retreat_id);
alter table leader_guest_payments enable row level security;
do $$ begin create policy "Service role full access" on leader_guest_payments for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- What each guest owes the leader (the leader's own price). Kept OUT of bookings on purpose:
-- staff screens read bookings with select *, and this figure is for the leader + superadmins only.
create table if not exists leader_guest_prices (
  booking_id   uuid primary key references bookings(id) on delete cascade,
  retreat_id   uuid not null references retreats(id) on delete cascade,
  price        numeric(12,2) not null check (price >= 0),
  currency     text not null default 'USD',
  updated_at   timestamptz not null default now()
);
alter table leader_guest_prices enable row level security;
do $$ begin create policy "Service role full access" on leader_guest_prices for all using (true) with check (true); exception when duplicate_object then null; end $$;
