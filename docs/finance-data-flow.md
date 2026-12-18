# Finance data flow (payments, deposits, balances)

Last reviewed 2026-Dec-07.

## The rule
AnamayOS's own `transactions` table in Supabase is the single source of truth for money.
Screens (retreat page, booking folio, dashboard, marketing) read ONLY from that table.
No screen ever calls Retreat Guru, WeTravel or PayPal itself.

## How the table is filled
One job, `/api/cron/sync-all` (Vercel cron, every 4 hours, also the dashboard "Update" button), runs:

| Source | Code | What it brings | How it's attached |
|---|---|---|---|
| Retreat Guru | `src/app/api/admin/import/retreat-guru/route.ts` (step 9) | Guest payments for in-house / special / YTT retreats (guests pay by PayPal or card inside RG), line items, discounts, refunds | `booking_id` from the RG registration id, `retreat_id` from the RG program id, `person_id` from the RG person id |
| WeTravel | `src/lib/wetravel-import.ts` | Private and Independent retreat payments (venue rental, meal plans, deposits paid by the leader), payouts, wires | `person_id` by email; `retreat_id`, `payment_kind`, `payment_stage` via the WeTravel trips link below |

PayPal: guest PayPal payments are already recorded in Retreat Guru and arrive through it. There is no direct PayPal sync, and none is needed unless money is taken in PayPal outside RG.

Fixed and verified 2026-Dec-07: after the fix, Chloe Haddad Dec 12 shows $13,237.97 paid / $12,339.58 due, matching RG exactly; unattached RG payments dropped from 413 to 108.

## Retreat Guru payments are re-saved in full every run
The payments step fetches the whole RG payment list each time (not "since last sync") and saves it in batches of 500.
This re-attaches any payment that was saved before its booking existed here, and catches payments that appear in the API late.

## The 1000-row trap
Supabase (PostgREST) returns at most 1000 rows per request and does not warn.
Every whole-table read must use `allRows()` from `src/lib/supabase/all-rows.ts`.
This trap caused the 2026-Dec-07 bug: the payments step's booking lookup saw only 1000 of 1359 bookings, so most newer RG payments were stored with no booking, and retreat pages showed far too little paid (Chloe Haddad Dec 12: $2,618.78 shown vs $13,237.97 in RG).

## "Money received" has ONE definition: the `payments_received` view
Migration `supabase/migrations/00092_payments_received_view.sql`. It counts only payments that went through (status complete), subtracts completed refunds, and leaves out discounts (booking totals already have them taken off).
Every screen that shows paid / deposits / balance / collected reads this view: retreat page, booking folio (page + API), bookings list, marketing dashboard, Onix chat. Never add up raw `transactions` rows in a screen.
Why (2026-Dec-07): Retreat Guru also stores declined card attempts (status `fail`, 207 rows, some with junk amounts up to $10 million). Screens were counting them as paid. The bookings list was also counting discounts as payments, so discounts were taken off twice.

## WeTravel trips -> retreats (2026-Dec-07)
Private and Independent leaders pay through WeTravel payment links, one WeTravel "trip" per link.
`wetravel_trips` (migration 00093) is the ONE place saying which retreat a trip belongs to.
- Filled at the end of every WeTravel sync by `syncWeTravelTrips` in `src/lib/wetravel-trips.ts`, over the full list.
- New trips auto-match: same week (within 3 days), then the class named in the title, then a payer-name word in the retreat name or leader. Still unclear = `none`.
- Payments already linked by an earlier import keep that link as `auto` (only a pick on the WeTravel Trips screen is `manual`). Loan repayments are `not_retreat`.
- Links paid only by company people (src/config/finance.ts COMPANY_PAYER_EMAILS, e.g. Kelsey's repayments) are always `not_retreat` with kind `loan_repayment`, whatever the title or dates say, unless staff linked them by hand. Added 2026-Dec-08 after Kelsey's "Kelsey's Wellness Retreat Payment" link, dated Dec 5-12, was filed under that week's Independent retreat.
- Admins fix links at /dashboard/transactions/wetravel-trips. A manual pick is never overwritten by the sync.
- Every payment of a trip gets the trip's retreat copied to `transactions.retreat_id`, plus `payment_kind` (space_fee, meal_plan, extras, security_deposit, loan_repayment, other) and `payment_stage` (deposit / balance), read from the title.
- The retreat page lists them as Retreat Space Fee and Meal Plan (`src/modules/retreats/rental-payments.tsx`).

## Private / Independent weeks from Retreat Guru room blocks
These weeks exist in Retreat Guru only as room blocks. After importing blocks, the Retreat Guru sync runs `linkBlockRetreats` (`src/lib/rg-block-retreats.ts`):
- each block named Private / Independent links to the same-week Private/Independent retreat, or a same-week retreat whose name shares the leader's name;
- otherwise it creates the retreat (custom type, class tag, not public, rooms held from the block);
- `retreat_room_blocks.retreat_id` records the link, so each block is handled once.

## Payment plans (2026-Dec-17)
Who owes what and when, per retreat, matching and reminders: see docs/payments.md. It reads money only from `payments_received`.

## Open items
1. (Done 2026-Dec-07) WeTravel payments tied to retreats through `wetravel_trips`, see above.
2. Of the 108 RG payments with no guest, 96 are declined card attempts (status fail, now ignored by the view). 12 completed ones (about $20,900) have no guest, registration or program in RG's API, so they can't be attached.
3. WeTravel 'partially_refunded' (1 row, $1,660) counts at full amount; WeTravel's transaction list has `refunded_amount`, not yet stored.
