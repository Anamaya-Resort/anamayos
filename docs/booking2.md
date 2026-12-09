# Booking page (/booking2)

Status 2026-Dec-09: first build. The page is at https://www.anamaya.com/booking2/ (its own Cloudflare worker,
source /Users/geoffreymccabe/anamaya-booking2). Everything it shows comes from AnamayOS through three public endpoints.

## Endpoints (src/app/api/public/booking/)
- `GET /api/public/booking?retreat=<uuid>` (or `?rg=<Retreat Guru id>`, or nothing = next public retreat with rates).
  Retreat details, per-person tiers, the retreat's rooms with free/taken bed counts, an SVG floor plan per room,
  a price option per party (1, 2, 3, couple), optional items, allowed payment plans, early-bird.
  No guest data leaves: beds are only free or taken. Private and non-public retreats return 404.
- `GET /api/public/booking/me`: signed-in person's first/last name and email (AnamayOS session cookie; anamaya.com and
  ao.anamaya.com are the same site so the browser sends it). Used to fill step 1.
- `POST /api/public/booking/checkout`: re-prices from AnamayOS (never trusts the browser), builds the booking code,
  and creates the WeTravel payment link ONLY when env `BOOKING2_PAYMENTS=live`. Otherwise returns the quote and code
  with `live:false`. Rate limited 10 per 10 minutes per IP. Verifies Cloudflare Turnstile only if `TURNSTILE_SECRET` is set.

## Rules (src/lib/booking2/, src/config/booking.ts)
- Prices = the retreat's `retreat_pricing_tiers` (Dorm/Triple/Double/Single per person). A tier named after a room
  prices that room only; then rooms without one are "not offered".
- Rooms in a retreat: `rooms_held`, else its `resort_half` (upper/lower room group), else all. Extra beds are never sold.
- Dorm (shared room): per bed, needs that many free beds. Private room: must be completely empty.
  1 guest = Single, 2 = Double x2 (room must sleep two: a pair, a queen/king, or 2+ beds), triple room needs 2+
  (2 = Double x2, 3 = Triple x3).
- Couples: only 2-person private rooms, priced Double x2; others are hidden, not greyed. If no double is free, empty
  triples are offered at the double price.
- Plans: pay in full (early bird 10% at 182+ days, 5% at 91+ days, room price only, not optional items),
  deposit (retreat's deposit %, balance 30 days before), or 3 parts (last part 30 days before). Under 31 days: full only;
  31-60 days: no 3-part plan.
- Booking code (code.ts): `AN-YYMMDD-TYPE-ROOM-GUESTS-PLAN-XXXX`, sent to WeTravel as trip_id and in the title.

## Open
- WeTravel iframe: the page frames `https://www.wetravel.com/checkout_embed?uuid=<uuid>` with a link to the hosted page
  as fallback. That embed URL is from WeTravel's widget, not their API docs: unverified until the first live link.
- Paid bookings are not yet written into AnamayOS bookings; WeTravel's import sees the code in trip_id.
- AnamayOS tiers and Retreat Guru prices disagree for some weeks (e.g. Winter Escape: AO Dorm $1,295, RG $1,595).
- Queen vs king price difference ($300 on the rate card) is not applied; all private rooms use the Single/Double tier.
- Security check (step 5) needs a Turnstile widget + `TURNSTILE_SECRET`.
- Discount codes (the "Discount code / Apply" box in the Retreat Guru flow) are not built yet; AnamayOS has an empty promo-code table.
- Booking code format is new: an earlier "code system" was mentioned but not found in code or docs. Swap it in code.ts.

## Gotchas
- The feed sends `Access-Control-Allow-Origin: *`. A per-origin header was lost in Vercel's shared cache and the page could not read it.
- `me` and `checkout` are never cached and send the per-origin header with credentials.
