import { createServiceClient } from '@/lib/supabase/server';
import { retreatClass, defaultRoomGroup } from './retreat-class';

/**
 * The rooms a retreat holds (Geoff, 2026-Dec-08), for the retreat page's Rooms & beds cards.
 * Saved Rooms Allotment rows win. With none saved, the class default (Private = all, Independent = Lower,
 * others = Upper) minus rooms another retreat on the same dates has saved, same as the Edit panel shows.
 * Rooms where this retreat already has guests are always included, so no booking is hidden.
 */
export async function fetchAllottedRoomIds(retreatId: string): Promise<Set<string>> {
  const supabase = createServiceClient();
  const [{ data: me }, { data: saved }, { data: booked }] = await Promise.all([
    supabase.from('retreats').select('id, name, start_date, end_date, retreat_type_custom, categories').eq('id', retreatId).single(),
    supabase.from('retreat_room_allotments').select('room_id').eq('retreat_id', retreatId),
    supabase.from('bookings').select('room_id').eq('retreat_id', retreatId).not('status', 'in', '("cancelled","no_show")').not('room_id', 'is', null),
  ]);
  const ids = new Set<string>((booked ?? []).map((b) => b.room_id as string));
  if ((saved ?? []).length > 0) {
    for (const s of saved ?? []) ids.add(s.room_id as string);
    return ids;
  }
  if (!me) return ids;

  const group = defaultRoomGroup(retreatClass(me as Record<string, unknown>));
  let taken = new Set<string>();
  if (me.start_date && me.end_date) {
    const { data: others } = await supabase.from('retreats').select('id')
      .lt('start_date', me.end_date).gt('end_date', me.start_date).neq('id', retreatId).neq('status', 'cancelled');
    const otherIds = (others ?? []).map((o) => o.id as string);
    if (otherIds.length) {
      const { data: held } = await supabase.from('retreat_room_allotments').select('room_id').in('retreat_id', otherIds);
      taken = new Set((held ?? []).map((h) => h.room_id as string));
    }
  }
  const { data: rooms } = await supabase.from('rooms').select('id, room_group').eq('is_active', true);
  for (const r of rooms ?? []) {
    if (taken.has(r.id as string)) continue;
    if (group === 'all' || r.room_group === group) ids.add(r.id as string);
  }
  return ids;
}
