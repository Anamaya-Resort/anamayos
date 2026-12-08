import { randomBytes } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { WAIVER_VERSION } from '@/config/waiver';
import type { LeaderRetreat } from '@/lib/leader-access';

/**
 * Leader portal guests (Geoff, 2026-Dec-07). Every guest of a Private /
 * Independent retreat is a normal AnamayOS booking ($0 to Anamaya, the leader
 * pays the rental), so they show on the room chart, the Bookings list and the
 * retreat's guest list, get a folio for extras paid at the end, and a waiver.
 * The leader's own price and the payments guests make to the leader live in
 * leader_guest_prices / leader_guest_payments, never on the booking.
 */

export interface BedOption { id: string; code: string | null; label: string | null; room_id: string; room: string; taken: boolean }
export interface LeaderGuest {
  booking_id: string;
  reference_code: string;
  person_id: string | null;
  full_name: string;
  email: string | null;
  phone: string | null;
  room: string | null;
  bed: string | null;
  bed_id: string | null;
  waiver_token: string | null;
  waiver_signed_at: string | null;
  price: number | null;
  paid: number;
}
export interface LeaderPayment { id: string; booking_id: string; amount: number; paid_on: string; kind: string; note: string | null }

const INACTIVE = ['cancelled', 'no_show'];

/** Rooms the retreat holds: its own list, else its Retreat Guru room block, else every active room. */
async function retreatRoomIds(supabase: SupabaseClient, r: LeaderRetreat): Promise<string[] | null> {
  if (r.rooms_held?.length) return r.rooms_held;
  const { data } = await supabase.from('retreat_room_blocks').select('retreat_room_block_rooms(room_id)').eq('retreat_id', r.id);
  const ids = (data ?? []).flatMap((b) => (b.retreat_room_block_rooms as Array<{ room_id: string }> | null) ?? []).map((x) => x.room_id);
  return ids.length ? [...new Set(ids)] : null;
}

/** Beds in the retreat's rooms, each marked taken if another active booking holds it on overlapping dates. */
export async function retreatBeds(supabase: SupabaseClient, r: LeaderRetreat): Promise<BedOption[]> {
  const roomIds = await retreatRoomIds(supabase, r);
  let q = supabase.from('beds').select('id, code, label, room_id, sort_order, rooms!inner(name, is_active)').eq('is_active', true).eq('rooms.is_active', true);
  if (roomIds) q = q.in('room_id', roomIds);
  const { data: beds } = await q;
  const ids = (beds ?? []).map((b) => b.id as string);
  const taken = new Set<string>();
  if (ids.length && r.start_date && r.end_date) {
    const { data: held } = await supabase.from('booking_bed_assignments')
      .select('bed_id, status, bookings!inner(check_in, check_out, status)')
      .in('bed_id', ids).neq('status', 'declined');
    for (const a of (held ?? []) as unknown as Array<{ bed_id: string; bookings: { check_in: string; check_out: string; status: string } }>) {
      const b = a.bookings;
      if (!INACTIVE.includes(b.status) && b.check_in < r.end_date && b.check_out > r.start_date) taken.add(a.bed_id);
    }
  }
  type B = { id: string; code: string | null; label: string | null; room_id: string; sort_order: number | null; rooms: { name: string } };
  return ((beds ?? []) as unknown as B[])
    .map((b) => ({ id: b.id, code: b.code, label: b.label, room_id: b.room_id, room: b.rooms.name, taken: taken.has(b.id), sort: b.sort_order ?? 0 }))
    .sort((a, b) => a.room.localeCompare(b.room) || a.sort - b.sort)
    .map((b) => ({ id: b.id, code: b.code, label: b.label, room_id: b.room_id, room: b.room, taken: b.taken }));
}

/** The retreat's guests. Money columns are filled only when withMoney (leader or superadmin). */
export async function leaderGuests(supabase: SupabaseClient, retreatId: string, withMoney: boolean): Promise<{ guests: LeaderGuest[]; payments: LeaderPayment[] }> {
  const { data: bks } = await supabase.from('bookings')
    .select('id, reference_code, person_id, status, persons(full_name, email, phone), rooms(name), booking_bed_assignments(bed_id, status, beds(code, label))')
    .eq('retreat_id', retreatId).not('status', 'in', '("cancelled","no_show")').order('created_at');
  type Bk = { id: string; reference_code: string; person_id: string | null; persons: { full_name: string | null; email: string | null; phone: string | null } | null; rooms: { name: string } | null; booking_bed_assignments: Array<{ bed_id: string; status: string; beds: { code: string | null; label: string | null } | null }> };
  const rows = (bks ?? []) as unknown as Bk[];
  const ids = rows.map((b) => b.id);
  const [{ data: waivers }, prices, pays] = await Promise.all([
    ids.length ? supabase.from('waiver_signatures').select('booking_id, token, signed_at').in('booking_id', ids) : Promise.resolve({ data: [] as Array<{ booking_id: string; token: string; signed_at: string | null }> }),
    withMoney && ids.length ? supabase.from('leader_guest_prices').select('booking_id, price').eq('retreat_id', retreatId) : Promise.resolve({ data: [] as Array<{ booking_id: string; price: number }> }),
    withMoney ? supabase.from('leader_guest_payments').select('id, booking_id, amount, paid_on, kind, note').eq('retreat_id', retreatId).order('paid_on') : Promise.resolve({ data: [] as LeaderPayment[] }),
  ]);
  const w = new Map((waivers ?? []).map((x) => [x.booking_id as string, x]));
  const price = new Map((prices.data ?? []).map((x) => [x.booking_id as string, Number(x.price)]));
  const payments = ((pays.data ?? []) as LeaderPayment[]).map((p) => ({ ...p, amount: Number(p.amount) }));
  const paid = new Map<string, number>();
  for (const p of payments) paid.set(p.booking_id, (paid.get(p.booking_id) ?? 0) + p.amount);

  const guests = rows.map((b) => {
    const bed = b.booking_bed_assignments.find((a) => a.status !== 'declined');
    const wv = w.get(b.id);
    return {
      booking_id: b.id,
      reference_code: b.reference_code,
      person_id: b.person_id,
      full_name: b.persons?.full_name ?? '',
      email: b.persons?.email ?? null,
      phone: b.persons?.phone ?? null,
      room: b.rooms?.name ?? null,
      bed: bed?.beds ? (bed.beds.code ?? bed.beds.label) : null,
      bed_id: bed?.bed_id ?? null,
      waiver_token: (wv?.token as string | undefined) ?? null,
      waiver_signed_at: (wv?.signed_at as string | null | undefined) ?? null,
      price: withMoney ? price.get(b.id) ?? null : null,
      paid: withMoney ? paid.get(b.id) ?? 0 : 0,
    };
  });
  return { guests, payments: withMoney ? payments : [] };
}

/** A waiver row with a private link token for a booking (made once; returns the token). */
export async function ensureWaiver(supabase: SupabaseClient, bookingId: string, personId: string | null, retreatId: string | null): Promise<string> {
  const { data: have } = await supabase.from('waiver_signatures').select('token').eq('booking_id', bookingId).maybeSingle();
  if (have) return have.token as string;
  const token = randomBytes(18).toString('base64url');
  const { error } = await supabase.from('waiver_signatures').insert({ token, booking_id: bookingId, person_id: personId, retreat_id: retreatId, version: WAIVER_VERSION });
  if (error) throw new Error(error.message);
  return token;
}

export interface NewGuest { fullName: string; email: string; phone?: string | null; bedId: string; price?: number | null }

/** Register a guest: person (by email), booking for the retreat dates, bed, primary participant, waiver link, optional price. */
export async function addLeaderGuest(supabase: SupabaseClient, r: LeaderRetreat, g: NewGuest, actorPersonId: string, withMoney: boolean): Promise<string> {
  if (!r.start_date || !r.end_date) throw new Error('This retreat has no dates');
  const beds = await retreatBeds(supabase, r);
  const bed = beds.find((b) => b.id === g.bedId);
  if (!bed) throw new Error('That bed is not part of this retreat');
  if (bed.taken) throw new Error('That bed is already taken');

  const email = g.email.toLowerCase().trim();
  const { data: existing } = await supabase.from('persons').select('id').eq('email', email).maybeSingle();
  let personId = existing?.id as string | undefined;
  if (!personId) {
    const { data: created, error } = await supabase.from('persons').insert({ email, full_name: g.fullName.trim(), phone: g.phone?.trim() || null }).select('id').single();
    if (error || !created) throw new Error(error?.message ?? 'Could not save the guest');
    personId = created.id as string;
  }

  const { data: booking, error: bErr } = await supabase.from('bookings').insert({
    person_id: personId, retreat_id: r.id, room_id: bed.room_id, status: 'confirmed',
    check_in: r.start_date, check_out: r.end_date, num_guests: 1,
    booking_type: 'leader_guest', guest_type: 'participant', total_amount: 0, currency: 'USD',
  }).select('id').single();
  if (bErr || !booking) throw new Error(bErr?.message ?? 'Could not save the booking');
  const bookingId = booking.id as string;

  const { error: aErr } = await supabase.from('booking_bed_assignments').insert({ booking_id: bookingId, bed_id: bed.id, status: 'confirmed', assigned_by: actorPersonId });
  if (aErr) { await supabase.from('bookings').delete().eq('id', bookingId); throw new Error(aErr.message); }
  await supabase.from('booking_participants').insert({ booking_id: bookingId, person_id: personId, full_name: g.fullName.trim(), email, phone: g.phone?.trim() || null, is_primary: true });
  await ensureWaiver(supabase, bookingId, personId, r.id);
  if (withMoney && g.price != null) await supabase.from('leader_guest_prices').upsert({ booking_id: bookingId, retreat_id: r.id, price: g.price, updated_at: new Date().toISOString() });
  return bookingId;
}

/** Move a guest to another free bed in the retreat. */
export async function moveLeaderGuest(supabase: SupabaseClient, r: LeaderRetreat, bookingId: string, bedId: string, actorPersonId: string): Promise<void> {
  const beds = await retreatBeds(supabase, r);
  const bed = beds.find((b) => b.id === bedId);
  if (!bed) throw new Error('That bed is not part of this retreat');
  if (bed.taken) throw new Error('That bed is already taken');
  // one bed per guest: the old assignment goes (a booking can't hold the same bed twice, and there is no "cancelled" state)
  await supabase.from('booking_bed_assignments').delete().eq('booking_id', bookingId);
  const { error } = await supabase.from('booking_bed_assignments').insert({ booking_id: bookingId, bed_id: bed.id, status: 'confirmed', assigned_by: actorPersonId });
  if (error) throw new Error(error.message);
  await supabase.from('bookings').update({ room_id: bed.room_id }).eq('id', bookingId);
}

/** Take a guest off the retreat (the booking is cancelled, not erased, so its history stays). */
export async function removeLeaderGuest(supabase: SupabaseClient, bookingId: string): Promise<void> {
  await supabase.from('booking_bed_assignments').delete().eq('booking_id', bookingId);
  const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', bookingId);
  if (error) throw new Error(error.message);
}
