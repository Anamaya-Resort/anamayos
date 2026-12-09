import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { decodeHtml } from '@/lib/decode-html';
import { DESK_CONFIG } from '../config';
import { addDays, todayIn } from '../time';
import type { DeskGuest } from '../types';

const SELECT = `id, check_in, check_out, person_id, parent_booking_id, rg_parent_booking_id,
  persons:person_id ( id, full_name, email, avatar_url ),
  rooms:room_id ( name ),
  retreats:retreat_id ( name )`;

interface Row {
  id: string;
  check_in: string;
  check_out: string;
  person_id: string | null;
  parent_booking_id: string | null;
  rg_parent_booking_id: number | null;
  persons: { id: string; full_name: string | null; email: string | null; avatar_url: string | null } | null;
  rooms: { name: string } | null;
  retreats: { name: string } | null;
}

function toGuest(r: Row, today: string): DeskGuest | null {
  if (!r.persons) return null;
  return {
    bookingId: r.id,
    personId: r.persons.id,
    name: r.persons.full_name?.trim() || r.persons.email || '',
    email: r.persons.email,
    avatarUrl: r.persons.avatar_url,
    room: r.rooms?.name ?? null,
    retreat: r.retreats?.name ? decodeHtml(r.retreats.name) : null,
    checkIn: r.check_in,
    checkOut: r.check_out,
    inHouse: r.check_in <= today && r.check_out >= today,
    plusOneOf: null,
  };
}

/**
 * +1 guests: names of the guests whose bookings they came with, keyed by
 * booking id and by "rg:<Retreat Guru registration id>".
 */
async function parentNames(rows: Row[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.map((r) => r.parent_booking_id).filter(Boolean))] as string[];
  const rgIds = [...new Set(rows.map((r) => r.rg_parent_booking_id).filter((n) => n != null))] as number[];
  const out = new Map<string, string>();
  if (!ids.length && !rgIds.length) return out;
  const supabase = createServiceClient();
  const sel = 'id, rg_id, persons:person_id ( full_name, email )';
  const [{ data: a }, { data: b }] = await Promise.all([
    ids.length ? supabase.from('bookings').select(sel).in('id', ids) : Promise.resolve({ data: [] as never[] }),
    rgIds.length ? supabase.from('bookings').select(sel).in('rg_id', rgIds) : Promise.resolve({ data: [] as never[] }),
  ]);
  for (const r of [...(a ?? []), ...(b ?? [])]) {
    const p = r.persons as unknown as { full_name: string | null; email: string | null } | null;
    const name = p?.full_name?.trim() || p?.email;
    if (!name) continue;
    out.set(r.id as string, name);
    if (r.rg_id != null) out.set(`rg:${r.rg_id}`, name);
  }
  return out;
}

/**
 * No query: everyone staying today. With a query: matching guests whose
 * stay is current or starts within 60 days (so reception can pre-book).
 */
export async function listDeskGuests(query: string): Promise<DeskGuest[]> {
  const supabase = createServiceClient();
  const today = todayIn(DESK_CONFIG.timezone);
  const q = query.trim();

  let req = supabase
    .from('bookings')
    .select(SELECT)
    .in('status', [...DESK_CONFIG.inHouseStatuses])
    .not('person_id', 'is', null)
    .order('check_out', { ascending: true })
    .limit(q ? 40 : 200);

  if (!q) {
    req = req.lte('check_in', today).gte('check_out', today);
  } else {
    const safe = q.replace(/[%,()]/g, ' ').slice(0, 80);
    const { data: people } = await supabase
      .from('persons')
      .select('id')
      .or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%`)
      .limit(100);
    const ids = (people ?? []).map((p) => p.id);
    if (!ids.length) return [];
    req = req.in('person_id', ids).gte('check_out', today).lte('check_in', addDays(today, 60));
  }

  const { data, error } = await req;
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Row[];
  const parents = await parentNames(rows);
  const guests = rows.map((r) => {
    const g = toGuest(r, today);
    if (g) g.plusOneOf = parents.get(r.parent_booking_id ?? '') ?? parents.get(`rg:${r.rg_parent_booking_id}`) ?? null;
    return g;
  }).filter(Boolean) as DeskGuest[];
  return guests.sort((a, b) => Number(b.inHouse) - Number(a.inHouse) || a.name.localeCompare(b.name));
}

/**
 * Walk-in: someone not staying with us. Reuses the person when the email
 * is already known; otherwise creates one (placeholder email if none, like
 * other unclaimed people) and a booking from today to tomorrow that acts as their folio.
 */
export async function createWalkIn(input: { name: string; email: string | null; phone: string | null }): Promise<DeskGuest> {
  const supabase = createServiceClient();
  const today = todayIn(DESK_CONFIG.timezone);
  const email = input.email?.trim().toLowerCase() || null;

  let personId: string | null = null;
  if (email) {
    const { data } = await supabase.from('persons').select('id').ilike('email', email).maybeSingle();
    personId = data?.id ?? null;
  }
  if (!personId) {
    const { data, error } = await supabase.from('persons').insert({
      full_name: input.name.trim(),
      email: email ?? `walkin-${crypto.randomUUID().slice(0, 8)}@placeholder.local`,
      phone: input.phone?.trim() || null,
      notes: 'Walk-in created at the reception desk',
    }).select('id').single();
    if (error || !data) throw new Error(error?.message ?? 'person insert failed');
    personId = data.id as string;
  }

  const { data: booking, error } = await supabase.from('bookings').insert({
    // bookings.check_dates needs check_out > check_in, so a walk-in's folio runs to tomorrow.
    person_id: personId, status: 'checked_in', check_in: today, check_out: addDays(today, 1), num_guests: 1,
    booking_type: 'Walk-in', guest_type: 'walk_in',
  }).select(SELECT).single();
  if (error || !booking) throw new Error(error?.message ?? 'booking insert failed');
  return toGuest(booking as unknown as Row, today)!;
}
