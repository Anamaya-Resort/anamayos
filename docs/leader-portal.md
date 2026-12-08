# Leader portal, Users screen, waivers (2026-Dec-07)

## Who sees what
- Retreat Leader role is access level 2 (was 3 = staff, which exposed every booking). Below level 3 the
  dashboard is closed except /dashboard/leader, /dashboard/profile, /dashboard/book (and image/video pages
  for the visuals roles): `src/lib/supabase/middleware.ts`.
- A leader sees only their own Private / Independent retreats (leader or listed teacher): `src/lib/leader-access.ts`.
- The leader's own money (each guest's price, payments guests made to the leader) is in
  `leader_guest_prices` / `leader_guest_payments`, readable only through /api/leader and the leader pages,
  which allow only that retreat's leader or a superadmin. Never on bookings, never in payments_received.
  Superadmins open it from the staff retreat page ("Leader view").

## Getting a leader in
- They sign up at the SSO portal themselves; an admin adds the Retreat Leader role on /dashboard/users.
  A role change applies at their next sign-in.
- Or an admin makes a one-time invite link on /dashboard/users (`user_invites`, 14 days). Opening it makes the
  person sign in / sign up, then gives the role; if the link names an existing person (e.g. the leader already
  in AnamayOS from WeTravel) the login is attached to that person. `src/lib/user-admin.ts`, /invite/[token].

## Guests
- Every guest is a normal booking ($0 to Anamaya, booking_type 'leader_guest') on the retreat dates with a bed
  in the retreat's rooms (rooms_held, else the RG room block, else all), so the room chart, Bookings,
  folios (extras paid at the end) all work as for any guest. `src/lib/leader-guests.ts`.
- Removing a guest cancels the booking and frees the bed.

## Waiver
- Text EN/ES in `src/config/waiver.ts` (WAIVER_VERSION recorded with each signature).
- Each leader-registered guest gets a `waiver_signatures` row with a private token; the leader copies the
  /waiver/<token> link to the guest, who signs by typing their name (no sign-in). IP, browser and time stored.
