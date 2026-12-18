-- Payments module (2026-Dec-17): what each person owes, when, and what has come in.
-- Independent of where the money arrives (Retreat Guru, WeTravel, PayPal, cash, wire).
--
--   payment_plans         one per payer per thing bought: a code, the retreat, booking, room, bed,
--                         what it's for, the total. The code goes into every WeTravel payment link
--                         (trip_id + title) so a payment matches its plan exactly.
--   payment_installments  the parts of a plan and their due dates (deposit, balance, part 2 ...).
--   payment_matches       which received payment (transactions row) belongs to which plan, and how.
--   payment_reminders     every reminder sent, skipped or previewed, per part, channel and stage,
--                         so nothing is ever sent twice.
-- Money received still comes ONLY from the payments_received view (docs/finance-data-flow.md).

create table if not exists payment_plans (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  retreat_id       uuid references retreats(id) on delete set null,
  booking_id       uuid references bookings(id) on delete set null,
  person_id        uuid references persons(id) on delete set null,
  room_id          uuid references rooms(id) on delete set null,
  bed_id           uuid references beds(id) on delete set null,
  kind             text not null default 'stay'
                   check (kind in ('stay', 'space_fee', 'meal_plan', 'extras', 'security_deposit', 'other')),
  title            text,
  total            numeric(12,2) not null default 0,
  currency         text not null default 'USD',
  status           text not null default 'open' check (status in ('pending', 'open', 'paid', 'cancelled')),
  source           text not null check (source in ('booking', 'booking2', 'manual')),
  pay_url          text,
  wt_link_uuid     text,
  reminders_paused boolean not null default false,
  notes            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create unique index if not exists uq_payment_plans_booking on payment_plans(booking_id) where source = 'booking';
create index if not exists idx_payment_plans_retreat on payment_plans(retreat_id);
create index if not exists idx_payment_plans_person on payment_plans(person_id);

create table if not exists payment_installments (
  id        uuid primary key default gen_random_uuid(),
  plan_id   uuid not null references payment_plans(id) on delete cascade,
  seq       integer not null,
  label     text not null default 'part' check (label in ('deposit', 'balance', 'part', 'full')),
  amount    numeric(12,2) not null,
  due_date  date not null,
  auto      boolean not null default true,
  unique (plan_id, seq)
);

create table if not exists payment_matches (
  transaction_id uuid primary key references transactions(id) on delete cascade,
  plan_id        uuid not null references payment_plans(id) on delete cascade,
  method         text not null check (method in ('booking', 'code', 'payer', 'manual')),
  created_at     timestamptz not null default now()
);
create index if not exists idx_payment_matches_plan on payment_matches(plan_id);

create table if not exists payment_reminders (
  id             uuid primary key default gen_random_uuid(),
  plan_id        uuid not null references payment_plans(id) on delete cascade,
  installment_id uuid not null references payment_installments(id) on delete cascade,
  channel        text not null check (channel in ('email', 'whatsapp')),
  stage          text not null check (stage in ('upcoming', 'due', 'overdue')),
  send_on        date not null,
  status         text not null check (status in ('preview', 'sent', 'skipped', 'failed')),
  detail         text,
  created_at     timestamptz not null default now(),
  unique (installment_id, channel, stage, send_on)
);
create index if not exists idx_payment_reminders_plan on payment_reminders(plan_id);

-- WhatsApp only to people who said yes to it.
alter table persons add column if not exists whatsapp_opt_in boolean not null default false;

-- Server-only: read and written through the service client, never the browser.
alter table payment_plans enable row level security;
alter table payment_installments enable row level security;
alter table payment_matches enable row level security;
alter table payment_reminders enable row level security;
