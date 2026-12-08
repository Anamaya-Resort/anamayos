# Retreat log

Every add, change and delete on a retreat and everything tied to it is recorded,
with who did it, when (shown in Costa Rica time), which screen it came from, and
the exact before and after values, so a mistake can be traced and put back by hand.

## What is recorded
Database triggers (supabase/migrations/00095_retreat_audit_log.sql) on: retreats,
bookings, guest details (booking_participants), beds, folio items, discounts,
transfers, room blocks, teachers, price tiers, payments (transactions), waivers,
the leader's own guest prices and payments, staff guest notes, and guest profiles
(persons, only for people booked on a retreat). Because it lives in the database,
no screen, import or script can skip it. Updates that change nothing, or only a
timestamp, are not logged. The log starts on 2026-Dec-07; older history isn't there.

## Who did it
src/lib/supabase/server.ts adds the signed-in person (x-ao-actor) and the screen
path (x-ao-source, set by middleware so a browser can't fake it) to every database
write. The trigger trusts these only on server (service-role) requests. With no
signed-in person it records "System (automatic)" (cron, imports); SQL run outside
the app records "Direct database change".

## Who sees it
- Staff: /dashboard/retreats/<id>/log ("Log" button on the retreat page), without
  the leader's private guest money.
- Superadmins: the same, including the leader's money.
- Leaders: /dashboard/leader/<id>/log, only their guests' bookings, beds, waivers,
  contact details and their own money (no staff notes, folios, Anamaya pricing).

## Reversing a mistake
Each entry keeps the full old and new row (audit_log.old_row / new_row), so any
value can be restored. There is no one-click undo yet; staff copy the old value back.
