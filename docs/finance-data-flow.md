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
| WeTravel | `src/lib/wetravel-import.ts` | Private and Independent retreat payments (venue rental, meal plans, deposits paid by the leader), payouts, wires | `person_id` by email. NOT yet attached to a booking or retreat (see open items) |

PayPal: guest PayPal payments are already recorded in Retreat Guru and arrive through it. There is no direct PayPal sync, and none is needed unless money is taken in PayPal outside RG.

## Retreat Guru payments are re-saved in full every run
The payments step fetches the whole RG payment list each time (not "since last sync") and saves it in batches of 500.
This re-attaches any payment that was saved before its booking existed here, and catches payments that appear in the API late.

## The 1000-row trap
Supabase (PostgREST) returns at most 1000 rows per request and does not warn.
Every whole-table read must use `allRows()` from `src/lib/supabase/all-rows.ts`.
This trap caused the 2026-Dec-07 bug: the payments step's booking lookup saw only 1000 of 1359 bookings, so most newer RG payments were stored with no booking, and retreat pages showed far too little paid (Chloe Haddad Dec 12: $2,618.78 shown vs $13,237.97 in RG).

## How the retreat page adds it up
`src/app/(dashboard)/dashboard/retreats/[id]/page.tsx`: per booking, paid = sum of `credit_amount` of `card_payment` + `non_cc_payment` rows with that `booking_id`; balance = booking total minus paid.

## Open items
1. WeTravel payments have no `booking_id` / `retreat_id` (all 113). They belong to Private / Independent retreats, which usually have no per-guest bookings, so they need to be tied to the retreat (WeTravel trip, matched to the AnamayOS retreat) instead.
2. Refunds (`card_refund`) aren't subtracted from "paid" on the retreat page yet (4 rows in total so far).
