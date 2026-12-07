-- WeTravel trips -> retreats (2026-Dec-07).
-- Private and Independent retreats are paid by their leader through WeTravel payment
-- links, one "trip" per payment link (deposit, venue balance, meal plan...). This table is
-- the ONE place that says which AnamayOS retreat each WeTravel trip belongs to. The
-- WeTravel sync fills it, auto-matches new trips by dates + class + payer name, and copies
-- the retreat onto every payment of the trip (transactions.retreat_id). Staff fix any
-- trip it can't match on the WeTravel trips screen; a manual pick is never overwritten.

create table if not exists wetravel_trips (
  trip_uuid    text primary key,
  title        text not null,
  start_date   date,
  end_date     date,
  retreat_id   uuid references retreats(id) on delete set null,
  match_method text not null default 'none' check (match_method in ('none', 'auto', 'manual', 'not_retreat')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists idx_wetravel_trips_retreat on wetravel_trips(retreat_id);
alter table wetravel_trips enable row level security;
do $$ begin create policy "Service role full access" on wetravel_trips for all using (true) with check (true); exception when duplicate_object then null; end $$;

-- What each WeTravel payment was for, read from the payment-link title.
--   payment_kind:  space_fee (venue / property rental), meal_plan, extras (excursions,
--                  flights, extras bills), security_deposit, loan_repayment, other
--   payment_stage: deposit | balance (space fee and meal plan only)
alter table transactions add column if not exists wt_trip_uuid  text;
alter table transactions add column if not exists payment_kind  text;
alter table transactions add column if not exists payment_stage text;
create index if not exists idx_transactions_wt_trip on transactions(wt_trip_uuid) where wt_trip_uuid is not null;


-- payments_received gains payment_kind / payment_stage (new columns go at the end).
create or replace view payments_received with (security_invoker = true) as
select
  t.id,
  t.booking_id,
  t.retreat_id,
  t.person_id,
  t.trans_date,
  coalesce(t.merchant_name, 'Retreat Guru') as source,
  t.class,
  case when t.class = 'card_refund' then -t.charge_amount else t.credit_amount end as amount,
  t.currency,
  t.description,
  t.payment_kind,
  t.payment_stage
from transactions t
where (t.class in ('card_payment', 'non_cc_payment') and t.status in ('complete', 'partially_refunded'))
   or (t.class = 'card_refund' and t.status = 'complete');

comment on view payments_received is 'Money actually received (complete payments minus completed refunds). Single source for paid/deposit/balance figures.';
