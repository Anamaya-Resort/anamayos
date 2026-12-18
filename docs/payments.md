# Payments module (payment plans, matching, reminders)

Built 2026-Dec-17 (v2.5.237). Code: `src/modules/payments/`, settings `src/config/payments.ts`,
tables in `supabase/migrations/00105_payment_plans.sql`.

## What it does
One place that knows, for every retreat of every type, who owes what, for what, when, and what has come in,
whatever the money came through (Retreat Guru, WeTravel, PayPal, wire, cash).
Money received still comes only from the `payments_received` view (docs/finance-data-flow.md).

| Table | Holds |
|---|---|
| `payment_plans` | One per payer per thing bought: code, retreat, booking, payer, room, bed, kind (stay, space fee, meal plan, extras, security deposit, other), total, status (pending, open, paid, cancelled), source, pay link |
| `payment_installments` | The parts of a plan and their due dates. `auto=false` = set by staff, never overwritten by the sync |
| `payment_matches` | Which received payment belongs to which plan, and how it was matched (code, booking, payer, manual) |
| `payment_reminders` | Every reminder sent, skipped, failed or previewed; unique per part, channel, stage and day, so nothing goes twice |

## Payment codes (`code.ts`)
- /booking2: `AN-261212-YOG-BALI-2-F-K7QD` (src/lib/booking2/code.ts), already sent to WeTravel as the payment link's trip_id and title.
- Retreat Guru stays: `AN-261212-RG-<registration id>`.
- Added by staff: `AN-261212-SPC-K7QD` (STY stay, SPC space fee, MEL meal plan, EXT extras, SEC security deposit, OTH other).
Any payment whose description (WeTravel: the trip title) carries a plan's code is matched to that plan first.
For a WeTravel payment link made by hand, put the plan's code at the end of the link's title.

## Where plans come from
1. Every booking from 2026-01-01 on (`syncPaymentPlans`, end of every 4-hourly sync): deposit (retreat deposit %, due on
   the booking's first payment date) + balance 30 days before the start. Booked inside 30 days = one part.
2. /booking2 checkout: a `pending` plan under the booking code, with the guest's real parts. Pending plans stay out of every
   total until money arrives, and are cancelled after 14 days unpaid.
3. Staff: "Add expected payment" on the retreat page, e.g. a Private retreat's space fee and its due dates.

Matching order for each received payment not matched yet: code in the description, then its booking, then the single
staff plan for that payer on that retreat (same kind first). Anything left shows under "Payments not tied to a plan",
where staff tie it by hand.

## Retreat page
`PaymentsSection` on /dashboard/retreats/[id] for every retreat: Expected, Received, Still to come in, Overdue, Next due;
one row per plan (payer, code, what for, room and bed, paid / total, balance, next part with its state); open a row for
its parts, payments in, the reminders switch and the last reminder. Edit changes payer, description, pay link and parts.

## Reminders (`server/reminders.ts`, cron `/api/cron/payment-reminders`, daily 8 AM Costa Rica)
- Each unpaid part: 14 and 3 days before, on the day, then every 7 days late (at most 4 times).
- Email through Brevo (`src/lib/email.ts`), in the payer's language (English / Spanish), replies go to reservations@anamaya.com,
  with a Pay now button when the plan has a pay link.
- WhatsApp through Meta's Cloud API, only for people with a WhatsApp number AND `persons.whatsapp_opt_in`, and only once
  `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_PAYMENT_TEMPLATE` are set. The template must be approved by
  Meta and take four values: first name, amount, due date, payment code.
- Only plans from /booking2 and staff get reminders (`REMIND_SOURCES`). Retreat Guru bookings are left out because RG
  reminds those guests itself (to confirm).
- OFF until env `PAYMENT_REMINDERS=live`. Until then each reminder that would go is stored as a preview
  ("Would send" on the retreat page), so the schedule can be checked before anything reaches a guest.

## Open
- Turn reminders on (`PAYMENT_REMINDERS=live` in Vercel) once Geoff approves the wording.
- WhatsApp sender: which number (Anamaya reservations WhatsApp?) on Meta's Cloud API, plus an approved template.
- WhatsApp opt-in is a stored yes/no on the person; nothing asks guests for it yet.
- Private / Independent: the expected amounts aren't in any system; staff add them as plans (or from the "AR - RES 2026" sheet).
- Retreat Guru bookings' due dates are worked out (deposit % + 30 days), not read from RG.
