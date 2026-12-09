import { createServiceClient } from '@/lib/supabase/server';
import type { Occupant, GuestInfo } from './types';

/**
 * Who is in which bed for one retreat (Geoff, 2026-Dec-07).
 * A real bed assignment (booking_bed_assignments) always wins. Otherwise each booking only knows its room,
 * so beds are filled in: a couple / friends booked together in one room take a sharing pair first
 * (Split King or Queen Shared), then everyone takes the next regular bed by code, then Extra beds.
 * Those are marked estimated.
 * Returns roomId → occupants.
 */
export async function fetchRetreatOccupancy(retreatId: string): Promise<Map<string, Occupant[]>> {
  const supabase = createServiceClient();
  const { data: retreat } = await supabase.from('retreats').select('name, start_date, end_date').eq('id', retreatId).single();
  const { data: bookingsRaw } = await supabase
    .from('bookings')
    .select('id, room_id, person_id, rg_parent_booking_id, parent_booking_id, questions, persons(full_name, date_of_birth, gender)')
    .eq('retreat_id', retreatId)
    .not('status', 'in', '("cancelled","no_show")')
    .not('room_id', 'is', null);
  const bookings = (bookingsRaw ?? []) as Array<Record<string, unknown>>;
  const result = new Map<string, Occupant[]>();
  if (bookings.length === 0) return result;

  const ids = bookings.map((b) => b.id as string);
  const roomIds = [...new Set(bookings.map((b) => b.room_id as string))];
  const [assignRes, partRes, bedsRes, pairsRes] = await Promise.all([
    supabase.from('booking_bed_assignments').select('booking_id, bed_id, status').in('booking_id', ids),
    supabase.from('booking_participants').select('booking_id, dietary_requirements').in('booking_id', ids).eq('is_primary', true),
    supabase.from('beds').select('id, room_id, code, is_extra, is_active, sort_order').in('room_id', roomIds),
    supabase.from('bed_pairs').select('room_id, kind, bed_a, bed_b').in('room_id', roomIds),
  ]);
  const assigned = new Map<string, string>();
  for (const a of assignRes.data ?? []) if (a.status !== 'cancelled' && a.status !== 'rejected') assigned.set(a.booking_id, a.bed_id);
  const partDiet = new Map((partRes.data ?? []).map((p) => [p.booking_id as string, p.dietary_requirements as string | null]));

  // Guest diet from the guest profile (guest_details via the guest role)
  const personIds = bookings.map((b) => b.person_id as string).filter(Boolean);
  const profileDiet = new Map<string, string>();
  if (personIds.length) {
    const { data: role } = await supabase.from('roles').select('id').eq('slug', 'guest').single();
    if (role) {
      const { data: prs } = await supabase.from('person_roles').select('id, person_id').in('person_id', personIds).eq('role_id', role.id);
      const prIds = (prs ?? []).map((p) => p.id as string);
      if (prIds.length) {
        const { data: gds } = await supabase.from('guest_details').select('person_role_id, dietary_restrictions, dietary_preferences, allergies').in('person_role_id', prIds);
        const roleToPerson = new Map((prs ?? []).map((p) => [p.id as string, p.person_id as string]));
        for (const g of gds ?? []) {
          const txt = [g.dietary_restrictions, g.dietary_preferences, g.allergies && `Allergies: ${g.allergies}`].filter(Boolean).join('; ');
          const pid = roleToPerson.get(g.person_role_id as string);
          if (pid && txt) profileDiet.set(pid, txt);
        }
      }
    }
  }

  // Party = the parent booking (or itself)
  const partyOf = (b: Record<string, unknown>) => (b.rg_parent_booking_id as string) ?? (b.parent_booking_id as string) ?? (b.id as string);
  const nameOf = (b: Record<string, unknown>) => ((b.persons as Record<string, unknown> | null)?.full_name as string) ?? 'Guest';
  const start = (retreat?.start_date as string | null) ?? null;

  const guestOf = (b: Record<string, unknown>): GuestInfo => {
    const p = (b.persons as Record<string, unknown> | null) ?? {};
    const q = (b.questions && typeof b.questions === 'object' ? b.questions : {}) as Record<string, unknown>;
    const dob = p.date_of_birth as string | null;
    let age: number | null = null;
    if (dob) {
      const ref = new Date(start ?? Date.now()), d = new Date(dob);
      age = ref.getFullYear() - d.getFullYear() - (ref < new Date(ref.getFullYear(), d.getMonth(), d.getDate()) ? 1 : 0);
    } else if (q.age !== undefined && q.age !== '' && !isNaN(Number(q.age))) age = Number(q.age);
    const diets = [q.diet_notes as string, partDiet.get(b.id as string), profileDiet.get(b.person_id as string)]
      .map((x) => (typeof x === 'string' ? x.trim() : '')).filter((x) => x && !/^(none|no|n\/a|-)$/i.test(x));
    const party = bookings.filter((o) => o.id !== b.id && partyOf(o) === partyOf(b)).map(nameOf);
    return {
      bookingId: b.id as string, name: nameOf(b), retreatName: (retreat?.name as string) ?? '',
      startDate: start, endDate: (retreat?.end_date as string | null) ?? null, party,
      age, gender: (p.gender as string) ?? ((q.gender as string) || null),
      dietary: [...new Set(diets)].join('; ') || null,
      roomRequest: ((q.roommate as string) || '').trim() || null,
    };
  };

  for (const roomId of roomIds) {
    const roomBeds = (bedsRes.data ?? []).filter((b) => b.room_id === roomId && b.is_active !== false)
      .sort((a, b) => Number(a.is_extra) - Number(b.is_extra) || (a.sort_order ?? 0) - (b.sort_order ?? 0) || String(a.code).localeCompare(String(b.code)));
    const pairs = (pairsRes.data ?? []).filter((p) => p.room_id === roomId);
    const inRoom = bookings.filter((b) => b.room_id === roomId);
    const taken = new Set<string>();
    const occ: Occupant[] = [];
    // 1. Real assignments
    for (const b of inRoom) {
      const bed = assigned.get(b.id as string);
      if (bed && roomBeds.some((x) => x.id === bed)) { taken.add(bed); occ.push({ bedId: bed, estimated: false, guest: guestOf(b) }); }
    }
    const waiting = inRoom.filter((b) => !occ.some((o) => o.guest.bookingId === b.id));
    // 2. Two people booked together → a free sharing pair
    const parties = new Map<string, Array<Record<string, unknown>>>();
    for (const b of waiting) { const k = partyOf(b); parties.set(k, [...(parties.get(k) ?? []), b]); }
    const placed = new Set<string>();
    for (const group of parties.values()) {
      if (group.length !== 2) continue;
      const pair = pairs.find((p) => !taken.has(p.bed_a) && !taken.has(p.bed_b));
      if (!pair) continue;
      [pair.bed_a, pair.bed_b].forEach((bedId, i) => { taken.add(bedId); placed.add(group[i].id as string); occ.push({ bedId, estimated: true, guest: guestOf(group[i]) }); });
    }
    // 3. Everyone else: next free bed (regular first, then Extra). A queen is one bed: a guest on
    //    their own never goes on a queen half whose other half is taken (no strangers sharing a
    //    queen), and the first guest in a room with a queen gets it (Geoff, 2026-Dec-09).
    const partner = new Map<string, string>();
    for (const p of pairs) if (p.kind === 'queen_shared') { partner.set(p.bed_a, p.bed_b); partner.set(p.bed_b, p.bed_a); }
    const queenFirst = new Set(pairs.filter((p) => p.kind === 'queen_shared').map((p) => p.bed_a));
    const solo = [...roomBeds].sort((x, y) => Number(x.is_extra) - Number(y.is_extra) || Number(queenFirst.has(y.id)) - Number(queenFirst.has(x.id)));
    for (const b of waiting) {
      if (placed.has(b.id as string)) continue;
      const bed = solo.find((x) => !taken.has(x.id) && !(partner.has(x.id) && taken.has(partner.get(x.id)!)));
      if (!bed) continue;
      taken.add(bed.id); occ.push({ bedId: bed.id, estimated: true, guest: guestOf(b) });
    }
    result.set(roomId, occ);
  }
  return result;
}
