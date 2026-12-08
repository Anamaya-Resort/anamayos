import { getDictionary } from '@/i18n';
import { getSessionLocale } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { RetreatsListClient } from '@/modules/retreats/retreats-list-client';
import type { Locale } from '@/config/app';
import type { RoomOcc } from '@/modules/retreats/retreat-class';

export const metadata = { title: 'Retreats — AO Platform' };

export default async function RetreatsPage() {
  const locale = (await getSessionLocale()) as Locale;
  const dict = getDictionary(locale);
  const supabase = createServiceClient();

  // Fetch all retreats including deleted (for trash bin)
  const { data: retreats } = await supabase
    .from('retreats')
    .select('*, persons!retreats_leader_person_id_fkey(full_name), retreat_teachers(role, sort_order, persons(full_name)), bookings(room_id), retreat_room_allotments(room_id)')
    .eq('bookings.status', 'confirmed')
    .order('start_date', { ascending: false })
    .limit(300);
  const { data: rooms } = await supabase.from('rooms').select('id, name, regular_occupancy, max_occupancy, room_group');

  return <RetreatsListClient retreats={(retreats ?? []) as Array<Record<string, unknown>>} rooms={(rooms ?? []) as RoomOcc[]} dict={dict} locale={locale} />;
}
