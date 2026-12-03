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
- **Private and Independent weeks:** none are in AnamayOS yet. There are 21 upcoming Independent and 12 upcoming Private weeks. Four Private weeks in 2028 exist only in WeTravel.

## Follow-ups

1. **Bring Private and Independent weeks into AnamayOS.** Give each a class, a leader, the rooms held and the WeTravel payments linked to it. Hide them from the public website and show them on the internal calendar.
2. **Inquiry flow for "we help them book" retreats (Geoff, 2026-Dec-02).**
   - Today INQUIRE HERE drops the guest on our basic form with nothing filled in, which creates friction and confusion.
   - Build an inquiry form that already shows the retreat's name (and its dates and leader).
   - Route the lead to the leader automatically, and track it through to the leader's booking.
   - Record the 20% commission owed on the leader's price.
3. **The 20% commission on any booking we make for a Private or Independent leader:** record the leader's price, the guests we booked and the amount owed, and track that we've been paid.
4. **Fix WeTravel group size:** every trip says 18, a placeholder. Set the real maximum per retreat.
5. **Remove the junk rows from the retreat list:** test entries, Cookbook Membership, old hotel weeks, and Spark Your Life 2027.
