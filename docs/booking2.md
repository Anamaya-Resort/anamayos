# Booking page (/booking2)

Status 2026-Dec-09: first build. The page is at https://www.anamaya.com/booking2/ (its own Cloudflare worker,
source /Users/geoffreymccabe/anamaya-booking2). Everything it shows comes from AnamayOS through three public endpoints.

## Endpoints (src/app/api/public/booking/)
- `GET /api/public/booking?retreat=<uuid>` (or `?rg=<Retreat Guru id>`, or nothing = next public retreat with rates).
  Retreat details, the six card rates for that week, the retreat's rooms with free/taken bed counts, an SVG floor plan per room,
  a price option per party (1, 2, 3, couple), optional items, allowed payment plans, early-bird.
  No guest data leaves: beds are only free or taken. Private and non-public retreats return 404.
- `GET /api/public/booking/me`: signed-in person's first/last name and email (AnamayOS session cookie; anamaya.com and
  ao.anamaya.com are the same site so the browser sends it). Used to fill step 1.
- `POST /api/public/booking/checkout`: re-prices from AnamayOS (never trusts the browser), builds the booking code,
  and creates the WeTravel payment link ONLY when env `BOOKING2_PAYMENTS=live`. Otherwise returns the quote and code
  with `live:false`. Rate limited 10 per 10 minutes per IP. Verifies Cloudflare Turnstile only if `TURNSTILE_SECRET` is set.

## Rules (src/lib/booking2/, src/config/booking.ts)
- Prices = the rate card (`RATE_CARD`, from anamaya.com/rates-new, Geoff 2026-Dec-09 "the rate card is correct"):
  Dorm, Triple, Queen Double, King Double, Queen Single, King Single, per person, low season (May to Oct starts)
  and high season. Plus the retreat's premium, read from its Retreat Guru room prices (`pricing_options`, synced into
  AnamayOS): the most common gap between RG's price and the card (0 normal weeks, +300 holiday weeks, +400 Primal
  Return, +700 Sacred Women's). No RG prices = "Rates coming soon". The retreat's own `retreat_pricing_tiers` are
  NOT used: they follow an older card (Dorm 1095 / Triple 1295 / Double 1595 / Single 2195 on normal high-season weeks).
- How each room sells (`ROOM_RATES`, from the card): Gaia, Casita = dorm. Garuda, Hanuman = triple or king double.
  Anahata = triple, king double or king single. Ananda = king double only. Bali, Lotus, Jungle = king double or single.
  Prana, Ganesh, Mantra, Dharma, Shiva = queen double or single. Others (Temple 2) are not sold.
- QUEENS ARE ONE BED (Geoff 2026-Dec-09). Stored as two Queen Half beds (a Queen Shared pair) only so two guests can
  each be recorded on a side. Sold as Queen Single (one guest, whole bed) or Queen Double (two together), never half.
  src/modules/rooms/places.ts turns beds into bookable places (whole queen = one place, taken if either half is);
  the booking feed, snapshots (queen = one bed, two pillows) and bed counts all use it. The Extra half of the
  Hanuman/Garuda queen is a hand-only place (e.g. four friends), never sold.
- Who's-where diagrams (room plans, leader view): one guest = whole queen with their name; two guests = queen split
  down the middle, a name on each side (room-facts.tsx diagramOccupancy + booking-overlay.tsx). King Double = two
  real beds, each name on its own. Estimated placement never puts a solo guest on a queen half whose other half is
  taken, and the first solo guest in a room with a queen gets it (retreat-occupancy.ts).
- Tests: src/lib/booking2/pricing.test.ts (npm test).
- Dorm and triple are by the bed (one guest may book one bed, others can take the rest) and women only (checkout
  refuses gender "Male"). Doubles and singles need the room completely empty.
- A room can offer two choices for a party (e.g. 1 guest in Anahata: private King Single or a shared Triple bed); the
  page sends the chosen key (`choice`) and the checkout prices that one.
- Rooms in a retreat: `rooms_held`, else its `resort_half` (upper/lower room group), else all. Extra beds are never sold.
- Couples: two-person rooms only, King/Queen Double x2; others hidden. Triple rooms only once no double is free.
- Staff test payment: `?test=5` on the page + signed in to AnamayOS (access level 3+) makes one real WeTravel link for
  that many dollars (max 10), titled "TEST ONLY", trip_id `TEST-<code>`, even while `BOOKING2_PAYMENTS` is off.
- Plans: pay in full (early bird 10% at 182+ days, 5% at 91+ days, room price only, not optional items),
  deposit (retreat's deposit %, balance 30 days before), or 3 parts (last part 30 days before). Under 31 days: full only;
  31-60 days: no 3-part plan.
- Booking code (code.ts): `AN-YYMMDD-TYPE-ROOM-GUESTS-PLAN-XXXX`, sent to WeTravel as trip_id and in the title.

## Open
- WeTravel iframe WORKS (tested 2026-Dec-09 with a $5 staff test link): the pay URL (booking.anamaya.com/trips/...)
  redirects to /checkout_embed and allows framing. WeTravel's checkout still asks for traveler info again (no prefill).
- Paid bookings are not yet written into AnamayOS bookings; WeTravel's import sees the code in trip_id.
- AnamayOS tiers disagree with the card + RG on every priced week (list sent to Geoff 2026-Dec-09). RG also prices
  Dharma as a king room and sells Garuda, Hanuman and Ananda to one guest at the King Single price; the card does not.
- The card text says +$200 for Christmas/New Year; RG and Geoff say +$300.
- Security check (step 5) needs a Turnstile widget + `TURNSTILE_SECRET`.
- Discount codes (the "Discount code / Apply" box in the Retreat Guru flow) are not built yet; AnamayOS has an empty promo-code table.
- Booking code format is new: an earlier "code system" was mentioned but not found in code or docs. Swap it in code.ts.

## Gotchas
- The feed sends `Access-Control-Allow-Origin: *`. A per-origin header was lost in Vercel's shared cache and the page could not read it.
- `me` and `checkout` are never cached and send the per-origin header with credentials.

## Room details modal: full diagram (2026-Dec-09)
- The modal on /booking2 shows the photo slideshow on top, details bottom left, and the full room diagram bottom right.
- The diagram is the public AnamayOS page /embed/room/<roomId>?retreat=<id>&bed=<placeId> (src/app/embed/room/[roomId]/), shown in a frame. It uses the Room Builder's LayoutViewer, so walls, labels, view arrows and furniture match the admin diagram. Taken beds say OCCUPIED; guest names never leave the server.
- Clicking a free bed posts { type: 'ao-bed', roomId, bedId, label } to the booking page, which selects that room and remembers the bed (sent to checkout as bedId; not stored yet, comes with writing paid bookings into AnamayOS).
- /embed is in the public route list (src/lib/supabase/middleware.ts); the screensaver is off on /embed pages.
