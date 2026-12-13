# Retreat classes, sources of truth, and follow-ups

Started 2026-Dec-02. Owner decisions are marked (Geoff).

## The 4 classes (Geoff)

| Class | What it is | Sold publicly? |
|---|---|---|
| Private | Whole-resort rental | No. Rental paid through WeTravel payment links |
| Independent (IND) | Half-resort rental, normally the lower rooms (some book the upper deck instead, e.g. Dr Sanaa Jaman, 2027-May-08) | No. Rental paid through WeTravel payment links |
| Special | Package-priced retreats with a guest leader (Detox, Ceremony, Women's, Mermaid, etc.), listed on anamaya.com/special-retreats | Yes |
| In-House, being renamed **Anamaya Experience** ("AR" in the team sheet) | Our normal weekly retreats, with sub-types such as Surf, Wellness and Couples | Yes |

An Independent week normally runs alongside an In-House retreat in the other half of the resort. That overlap is expected and is not a clash.

**"We help them book" retreats.** A Private or Independent leader can ask us to sell their retreat. On the website these show **INQUIRE HERE** instead of Register Now. We pass the guest to the leader, the leader books them, and we earn **20% of the leader's price**. Current examples:
- Mystic Rapture Couples Retreat: the Private week of Shyena & Amara, 2027-May-01.
- Sundara Nature & Nourish: Christa Negrete's Independent week, 2027-Apr-24.
- Probably Awakening Awareness: Jill Foltz's Independent week, 2027-Jan-30.

## Where each fact lives today

- **Team reservations sheet "AR - RES 2027":** https://docs.google.com/spreadsheets/d/1LZc92E1FnEV3n2fNJv3FFCmOUL52PCMYv4JZn41pJOw
  - One tab per month. Every week is labelled AR / IND / PRIVATE / SPECIAL, with the leader's name and the room-by-room guest list.
  - This is the most complete view of the plan, including "AR - ???" weeks that are still open.
  - It can be read without signing in, through the gviz CSV export (`/gviz/tq?tqx=out:csv&headers=0&sheet=<Tab>`).
- **Retreat Guru room blocks** (`GET /room_blocks`): named holds such as "IND - Dana Fields" or "Private - Neil", with the exact rooms held. 14 rooms means the whole resort; 8 means the lower rooms.
- **WeTravel payment links:** trips with a group size of 1, titled "Deposit for Independent Retreat…", "Meal Plan for Private Retreat…" and similar. This is the money for Private and Independent weeks, running to 2028. They are **not noise**.
- **Retreat Guru programs and WeTravel public trips:** the In-House and Special retreats guests can book.

## Reconciliation findings (2026-Dec-02)

- The sheet confirms Anatomy of Sacred Breath (Cristiane) is 2027-Mar-20. WeTravel's May-16 date is an error (Geoff).
- **Spark Your Life (Dagmar), 2027-Jan-30:** not in the sheet, the room blocks or WeTravel. It's a leftover row in AnamayOS.
- **Awakened Heart (Esther Hamar), 2026-Dec-05:** an Independent week.
- **In-House weeks in the sheet that are missing from AnamayOS, Retreat Guru and WeTravel:**
  - (Karen Love, 2027-May-29: NOT happening, she won't run another retreat with us (Geoff, 2026-Dec-02). That week's In-House slot is open.)
  - Cristiane Machado, 2027-Jul-10 and 2027-Aug-14
  - Melissa Whited, 2027-Aug-07
  - Karen McKinnon, 2027-Nov-27 (WeTravel holds her security deposit)
  - Terri McDermott, 2027-Dec-11
  - Cristiane Machado Holiday Retreat, 2027-Dec-18
- **Private and Independent weeks:** imported 2026-Dec-02 (see Done below). 21 upcoming Independent and 12 upcoming Private weeks; four Private weeks in 2028 exist only in WeTravel.

## Follow-ups

1. **Private and Independent weeks: DONE as data (2026-Dec-02).** Still to build: a real class field and filter on the retreats list (today the class is the retreat type "custom" plus a category tag), and showing the rooms held as a room grid instead of a note.
2. **Inquiry flow for "we help them book" retreats (Geoff, 2026-Dec-02).**
   - Today INQUIRE HERE drops the guest on our basic form with nothing filled in, which creates friction and confusion.
   - Build an inquiry form that already shows the retreat's name (and its dates and leader).
   - Route the lead to the leader automatically, and track it through to the leader's booking.
   - Record the 20% commission owed on the leader's price.
3. **The 20% commission on any booking we make for a Private or Independent leader:** record the leader's price, the guests we booked and the amount owed, and track that we've been paid.
4. **Fix WeTravel group size:** every trip says 18, a placeholder. Set the real maximum per retreat.
5. **Remove the junk rows from the retreat list:** test entries, Cookbook Membership, old hotel weeks, and Spark Your Life 2027.

## Done 2026-Dec-02 (data fixes, no code)

- **Leader photos:** every leader profile now has one (65 of 65). The 23 missing photos were pulled from the live retreat pages through the WordPress backend host `anamaya.wpengine.com`; the public host blocks scripts. They're stored in the `retreat-leader-photos/leaders/` storage folder.
- **New leader profiles, with photo and bio copied word for word from their anamaya.com pages:** Jill Foltz, Christa Negrete, Steve Johnson, Amara Charles, Shyena Venice, Peter Kaaberbøl Kristensen, Michelle LeHegarate, Danielle Hoguet, Marybeth Brady, Esther Hamar, KaytiBunny Roberts.
- **Leader links:** every upcoming retreat now has its leader linked, and the retreat's own leader field is filled from the lead link.
- **Two person records renamed to match their emails:** "Sundara Yoga LLC Negrete" became Christa Negrete, and "Marybeth's son Brady?" became Marybeth Brady.
- **Temple room:** 7 professional photos attached (the Duarte shoot, already in the website image store). Temple is the leader's room ("Temple T2" in the sheet) and is not a Retreat Guru guest room.
- **Which rooms an Independent week holds:** the 30 Retreat Guru Independent blocks always hold the same 8 rooms: Gaia (by the bed), Ganesh, Mantra, Prana, Shiva, Ananda, Dharma and Hanuman. Prana is marked "upper" in AnamayOS but is booked with the lower half.
- **An upper-deck Independent** (Dr Sanaa Jaman) holds Casita, Bali, Garuda, Jungle, Lotus and Anahata.
- **The 2026 team sheet** "AR - RES 2026" (1VpjayaNcCrBgjiINCq2si_V_faDlVBR6nlKffKv63Ak) has a year summary tab confirming every 2026 week. Colynn Cespedes and Colynn Vosburgh are the same person (Cespedes from 2026).
- **Contacts for Private and Independent weeks:** taken from WeTravel payers. 21 of 29 upcoming weeks have one. The 8 without (Kate Hunt, Megan McAllister, Jill Foltz, Selena Magram, Megan Bettis, Jennifer Cueto, Carrie Gale, Pedro & Sumer Luna) are the same 8 with no WeTravel payment, and they appear in no other AnamayOS payment record.

## Done 2026-Dec-02, second pass (data fixes, no code)

- **Private and Independent weeks imported:** 29 new retreat rows (Independent or Private), hidden from the public site (not public, marked private retreat, never pushed to Retreat Guru). Each carries the category tag Independent or Private, the leader where a WeTravel payer matched, and a note with the Retreat Guru block name, the rooms held, contacts and WeTravel total paid. The 4 "we help book" weeks (Awakened Heart, Awakening Awareness, Sundara, Mystic Rapture) already existed as public retreats, so they got the class note instead of a second row.
- **WeTravel payments linked:** 70 rental payments now point at their week (the WeTravel re-import doesn't overwrite this link). Steve Johnson's in-house security deposit is linked to Sacred Resonance, not to Dana Fields' week.
- **Hero images:** every upcoming public retreat now has one (9 filled from the live page or Retreat Guru; promo graphics with text on them were skipped).
- **Website slug** filled for the 10 upcoming retreats that lacked one.
- **Leaders on past retreats:** 33 links added where a leader profile already existed.
- **Trash:** 14 rows moved to the Trash list (reversible): test programs, 3 hotel-discount weeks, Anamaya Hotel Bookings, Cookbook Membership, Spark Your Life 2027, and 4 hand-made copies of Retreat Guru retreats. Spark 2027 and the copies are also switched off so they can't reach the public retreat feed.

## Still to do (agent work, no info needed)
- Some leader names on new weeks are the WeTravel payer's business name (Dana Fields shows "Meta Yoga LLC", Courtney and Lorin show "Simple Celiac Life", Out on a Limb shows "Andrew Zutell").
- Merge leader duplicates (Colynn ×2, Karen Love ×2, Carolyn McMakin ×2, Joseph Mikrut ×4, Esther Hamar ×2). Each duplicate has its OWN live leader page on the new website (e.g. /retreat-leaders/karen-love/ and /karen-love-2/), so a merge needs website redirects plus moving `ao_person_id` on the website's page overrides. Not done yet for that reason.

## Rooms: regular vs max occupancy, and the Avail column (2026-Dec-03)
- Each room has **Regular** occupancy (how many we normally book) and **Max** (emergencies or families), e.g. Garuda 2 / 4. Starting Regular values = guest lines per room in the "AR - RES 2027" sheet. Edit them in Rooms > (room) > Edit.
- Prana moved to the lower group (it's booked with the lower half everywhere).
- Retreats list **Avail** = guest spots still for sale at Regular occupancy, so it counts people like **Booked**. Open rooms come from the live Retreat Guru check; Casita and Gaia sell by the bed.
- Open slots: each week has an upper and a lower half (rooms + yoga deck). Empty halves show as **Available** rows. Retreats can carry `resort_half` (upper/lower/whole); status can be **tentative**.

## Rooms master list (2026-Dec-03)
- Top of /dashboard/rooms. Order = the team sheet's (drag the grab handle to change). Edit beds (admins) edits room name, Regular/Max, Occupancy Type, and each bed's Bed Code, type and Used/Extra; add or delete beds.
- **Bed Name and Bed Code are separate columns** (Geoff, 2026-Dec-06): name = words ("Jungle Loft"), code = short token ("J3"), unique within a room.
- **Occupancy Type**: dropdown of Luxury Dorm, Double, Single Queen, Single King, Double Queen, Double King, Triple (Geoff). First guess from the sheet codes: SB Single King, SD Single Queen, D Double, T Triple, DO Luxury Dorm.
- **Extra** beds are not booked normally, only for emergencies or families. Beds on file beyond the sheet's lines were marked Extra, not deleted (room diagrams use them).
- **Sharing pairs** (Geoff, 2026-Dec-06): Sharing column on the Rooms list. Type two bed codes (e.g. "AH1 AH2") to say a couple or two friends can book them as one bed. Two Queen Half beds = **Queen Shared** (a real queen, can't be split); any other two = **Split King** (two beds pushed together). Stored in `bed_pairs` by bed id (a bed is in at most one pair; deleting a bed removes its pair). The layout diagram only offers to join beds that are a Split King pair. **Not yet used by booking availability** (next step: booking one bed of a pair as shared occupies both).
- **A queen is ONE bed** (Geoff, 2026-Dec-06): a Queen Shared pair (two Queen Half beds, e.g. S1+S2) is drawn and placed as a single queen in every diagram (the first bed stands for the queen; code shows "S1+S2"). Booking still sees two spots. Kings are different: a Split King is two real beds, moved separately. Shiva, Mantra and Prana were paired this way.
- In edit mode, click a pair's "Split King" / "Queen Shared" label to switch it; switching to Queen Shared sets both beds to Queen Half (Geoff, 2026-Dec-06; Dharma D1+D2 set this way).
- **Bed sizes** (Geoff): Bali Day Bed = 1 m x 2 m mattress, same as Single Long (2026-Dec-07). Queen Half = half a queen; a Queen Shared pair is drawn as one queen.
- **Room cards** (Geoff, 2026-Dec-07): each card's footer shows the Rooms list's data (half, occupancy type, Regular/Max, beds as "[code]-[name]" with type and Extra, sharing pairs, tags) from the same rows, and updates live as the list is edited. Snapshot is the live diagram (150 x 216 px). Give the card `occupiedBedIds` for one retreat and taken beds turn terra cotta (buttons + diagram). Booking pages hide Extra beds. **Not yet fed** by any retreat's bookings.
- **Retreat page Rooms & beds** (Geoff, 2026-Dec-07): room cards with that retreat's guests in beds. `fetchRetreatOccupancy` (src/modules/rooms/retreat-occupancy.ts): real `booking_bed_assignments` win; otherwise beds are filled from each booking's room (two people booked together take a sharing pair, then next regular bed by code, then Extra) and marked estimated. Small snapshots hide bed text; the Details panel shows bed name, code and guest in light text on terra cotta. Click a guest (bed button or diagram) for their details: retreat, dates, booked-with (parent booking group), age (date of birth or booking answer), gender, dietary (booking answer + participant + guest profile), room request.
- **Retreat Schedule** (Geoff, 2026-Dec-08): each retreat page shows the Experience Planner for that retreat only (below Rooms & beds), stored in `experience_plans`, saved automatically. A retreat with no schedule starts from the Basic Template (the standard `planner_templates` row, renamed from "Anamaya Standard Day"). Load template replaces the schedule with a template laid across the retreat dates. Save as template (access level 5+, Admin/Super Admin) saves the whole schedule day by day (template items carry `dayOffset`, 0 = Day 1) as a new template or over an existing one. Templates without `dayOffset` repeat every day.
- **Rooms Allotment** (Geoff, 2026-Dec-08): Edit Retreat panel between Description & Content and Itinerary (src/modules/retreats/panels/room-allotment-panel.tsx, API /api/admin/retreats/[id]/allotment). Table `retreat_room_allotments (retreat_id, room_id)` (migration 00096), AnamayOS's own record, separate from the Retreat Guru `retreat_room_blocks` mirror. Sections: this retreat + up to 3 date-overlapping retreats (Upper-heavy first, then Lower) + Not allotted. Drag a card or use its move menu; saving a room for one retreat removes it from every overlapping retreat. Unsaved retreats show the class default (`defaultRoomGroup`: Private = all, Independent = lower, others = upper) with a "Keep these rooms" button. Diagrams show booked beds (any of those retreats' bookings), no names. Next: populate upcoming retreats from existing assignments (likely retreat_room_blocks).
- **Retreat page shows only its rooms** (Geoff, 2026-Dec-08): `fetchAllottedRoomIds` (src/modules/retreats/retreat-room-allotment.ts): saved allotment, else class default minus rooms other same-date retreats saved; rooms with this retreat's guests always included. Group headings use the large (2x) label.
- **Schedule grid 5 AM to 1 AM** (Geoff, 2026-Dec-08): planner grid starts at 5 AM and ends 1 AM next night (`GRID_START_MIN` 300 to `GRID_END_MIN` 1500; times past midnight are stored above 1440). Opens scrolled to the first scheduled item.

### Rooms dropdown and panel order (2026-Dec-08, v2.5.183)
- The Rooms Allotment panel has a Rooms dropdown: Whole resort, Upper rooms, Lower rooms. Picking one gives this retreat exactly that set (taking those rooms from other retreats on the same dates; rooms it had outside the set become Not allotted). Moving single cards afterwards shows Custom.
- This retreat's section is always first, titled "This Retreat - <name>"; other retreats follow (Upper-heavy first), then Not allotted.
- The Rooms Group shown on the retreats list and retreat page now comes from the saved allotment (Whole resort / Upper / Lower / Custom (n rooms)), falling back to rooms_held, then resort_half / class default. Saving an allotment also writes resort_half so the calendar's open-slot logic agrees.

### Queen Half and Queen Shared (2026-Dec-08, v2.5.185)
- A Queen Half is one person's side of a queen. Pick it in the Rooms table bed-type dropdown; pair two halves in the Sharing column and the pair is Queen Shared, drawn as ONE queen at the first bed's spot (Mantra, Prana, Garuda Loft GT3+GT4).
- The Sharing column has a dropdown (Split King / Queen Shared). Queen Shared turns both beds into Queen Halves; Split King turns Queen Halves back into Single Long.
- Changing a paired bed's type keeps the pair in step: both halves = Queen Shared, anything else = Split King.
- (v2.5.184 briefly removed Queen Half from the pickers; Geoff wanted to set it directly, so it's back.)
- (v2.5.186) Occupancy Type labels read bed first: Queen Single, Queen Double, King Single, King Double (stored values unchanged). Ganesh GN1+GN2 set to Queen Shared. Every bed type is selectable; nothing blocks a choice.

### Edit Retreat: Media panel (2026-Dec-09)
- Media now sits under Rooms Allotment. Description & Content text boxes start at 3 lines and grow to show all their text.
- **Primary Image (3:2)** and **Hero Banner (4:1)**: upload the original (kept untouched, `retreat_media.source_url`), then drag / +- / scroll-wheel it into the frame (`src/components/shared/image-framer.tsx`). About a second after the last move the frame (`retreat_media.crop`) is sent to `/api/admin/retreat-media/frame`, which cuts it out of the original with sharp as **WebP** (1800x1200 / 2400x600) and stores it as `retreats.feature_image_url` / `retreats.banner_image_url`.
- Gallery uploads are converted to WebP on upload.
- **Video URLs**: list on the retreat (`retreats.video_urls`; the first is also kept in `video_url`).
- Public feed `/api/public/upcoming-retreats` now returns `banner_image` and `videos`, and uses an AO-framed Primary Image ahead of Retreat Guru's picture.
- Previews below the images draw the /calendar2 row and the /retreat3 week card from the form as typed (`site-preview.tsx`, palette in `site-preview-theme.ts`), laid out at the site's width and scaled to fit.

## Retreat editor size and stacked preview (2026-Dec-09, v2.5.217)
- The Edit and Create Retreat pages are drawn 20% larger (text, controls, spacing) in a column 20% wider. The scale lives in one place: `--ao-editor-scale` in src/styles/tokens.css (class `ao-editor-page` / `ao-editor-scaled`).
- Media panel previews: the /calendar2 row spans the full width; below it, the /retreat3 card stacked (photo on top, details below) on the left and the /retreat3 week card on the right. On phones they stack.

## Public retreat photos feed (2026-Dec-12, v2.5.234)
- `GET /api/public/retreat-photos` lists every public, active retreat that ended no more than 2 weeks ago, with its main picture (the AO-framed Primary Image first, else Retreat Guru's), dates and booking link. No people data.
- anamaya.com/calendar2 (worker in /Users/geoffreymccabe/anamaya-calendar2) reads it so the calendar shows the pictures set in AO's Media panel, matched by booking link, then name and start date.
