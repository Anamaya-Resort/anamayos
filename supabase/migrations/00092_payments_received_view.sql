-- payments_received (2026-Dec-07): THE one definition of "money actually received".
-- Every screen that adds up paid / deposits / balance reads this view, never raw transactions.
--   * counts only payments that went through (status complete). Retreat Guru also stores
--     declined card attempts (status 'fail'), 207 of them, some with junk amounts, which the
--     screens were counting as paid.
--   * completed refunds count as negative money.
--   * discounts are NOT money received: booking totals already have them taken off.
--   * WeTravel 'partially_refunded' counts at its stored amount (WeTravel doesn't give the
--     refunded part in the transaction list; 1 row, see docs/finance-data-flow.md).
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
  t.description
from transactions t
where (t.class in ('card_payment', 'non_cc_payment') and t.status in ('complete', 'partially_refunded'))
   or (t.class = 'card_refund' and t.status = 'complete');

comment on view payments_received is 'Money actually received (complete payments minus completed refunds). Single source for paid/deposit/balance figures.';
