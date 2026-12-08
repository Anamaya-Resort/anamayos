import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
// Direct imports: the rooms barrel also carries the Konva diagram components, which can't load in a route
import { fetchRoomData } from '@/modules/rooms/fetch-rooms';
import { fetchRetreatOccupancy } from '@/modules/rooms/retreat-occupancy';
import { retreatClass } from '@/modules/retreats/retreat-class';

/**
 * Rooms Allotment for one retreat (Geoff, 2026-Dec-08).
 * GET: this retreat + up to 3 retreats overlapping its dates, every room (with diagram), who holds each room,
 *      and which beds are booked (bookings of any of those retreats; no guest names).
 * PUT { sets: [{ retreatId, roomIds }] }: each listed retreat now holds exactly those rooms; a room given to
 *      one retreat is taken off every other retreat whose dates overlap.
 */
const UUID = z.string().uuid();
const putSchema = z.object({ sets: z.array(z.object({ retreatId: UUID, roomIds: z.array(UUID).max(100) })).min(1).max(5) });
const RETREAT_COLS = 'id, name, start_date, end_date, status, retreat_type_custom, categories, persons!retreats_leader_person_id_fkey(full_name)';

type Row = Record<string, unknown>;

async function overlapping(supabase: ReturnType<typeof createServiceClient>, start: string, end: string, excludeId: string) {
  const { data } = await supabase.from('retreats').select(RETREAT_COLS)
    .lt('start_date', end).gt('end_date', start).neq('id', excludeId).neq('status', 'cancelled')
    .order('start_date');
  return (data ?? []) as Row[];
}

function shape(r: Row) {
  const leader = r.persons as { full_name?: string } | null;
  return {
    id: r.id as string,
    name: r.name as string,
    startDate: r.start_date as string | null,
    endDate: r.end_date as string | null,
    leader: leader?.full_name ?? null,
    klass: retreatClass(r),
  };
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 3) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  const { id } = await params;
  if (!UUID.safeParse(id).success) return Response.json({ error: 'Bad id' }, { status: 400 });

  const supabase = createServiceClient();
  const { data: me } = await supabase.from('retreats').select(RETREAT_COLS).eq('id', id).single();
  if (!me) return Response.json({ error: 'Not found' }, { status: 404 });
  const meRow = me as Row;
  const others = meRow.start_date && meRow.end_date
    ? (await overlapping(supabase, meRow.start_date as string, meRow.end_date as string, id)).slice(0, 3)
    : [];
  const retreats = [shape(meRow), ...others.map(shape)];
  const ids = retreats.map((r) => r.id);

  const [rooms, allotRes, ...occ] = await Promise.all([
    fetchRoomData(),
    supabase.from('retreat_room_allotments').select('retreat_id, room_id').in('retreat_id', ids),
    ...ids.map((rid) => fetchRetreatOccupancy(rid)),
  ]);

  const booked: Record<string, string[]> = {};
  for (const m of occ) for (const [roomId, list] of m) booked[roomId] = [...(booked[roomId] ?? []), ...list.map((o) => o.bedId)];
  const allotments = ((allotRes.data ?? []) as Array<{ retreat_id: string; room_id: string }>).map((a) => ({ retreatId: a.retreat_id, roomId: a.room_id }));

  return Response.json({ retreats, rooms, allotments, booked });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 3) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  const { id } = await params;
  let body: unknown;
  try { body = await req.json(); } catch { return Response.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = putSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: 'Invalid input' }, { status: 400 });

  const supabase = createServiceClient();
  const { data: me } = await supabase.from('retreats').select('id, start_date, end_date').eq('id', id).single();
  if (!me) return Response.json({ error: 'Not found' }, { status: 404 });
  // Only this retreat and retreats overlapping it may be changed from its page
  const allowed = new Set([id]);
  if (me.start_date && me.end_date) for (const r of await overlapping(supabase, me.start_date, me.end_date, id)) allowed.add(r.id as string);

  for (const set of parsed.data.sets) {
    if (!allowed.has(set.retreatId)) return Response.json({ error: 'Retreat not in range' }, { status: 400 });
    const { data: tr } = await supabase.from('retreats').select('start_date, end_date').eq('id', set.retreatId).single();
    const del = await supabase.from('retreat_room_allotments').delete().eq('retreat_id', set.retreatId);
    if (del.error) return Response.json({ error: del.error.message }, { status: 500 });
    if (set.roomIds.length === 0) continue;
    const ins = await supabase.from('retreat_room_allotments')
      .insert(set.roomIds.map((roomId) => ({ retreat_id: set.retreatId, room_id: roomId, created_by: session.personId ?? null })));
    if (ins.error) return Response.json({ error: ins.error.message }, { status: 500 });
    // One retreat per room at a time: take these rooms off any other retreat on the same dates
    if (tr?.start_date && tr?.end_date) {
      const clash = (await overlapping(supabase, tr.start_date, tr.end_date, set.retreatId)).map((r) => r.id as string);
      if (clash.length) {
        const rm = await supabase.from('retreat_room_allotments').delete().in('retreat_id', clash).in('room_id', set.roomIds);
        if (rm.error) return Response.json({ error: rm.error.message }, { status: 500 });
      }
    }
  }
  // Keep the retreat's Rooms Group (resort_half) in step with its rooms, for the list and calendar slots
  const { data: roomRows } = await supabase.from('rooms').select('id, room_group');
  const groupOf = new Map((roomRows ?? []).map((r) => [r.id as string, r.room_group as string]));
  for (const set of parsed.data.sets) {
    const up = set.roomIds.filter((r) => groupOf.get(r) === 'upper').length;
    const low = set.roomIds.length - up;
    const half = set.roomIds.length === 0 ? null : set.roomIds.length === groupOf.size ? 'whole' : up >= low ? 'upper' : 'lower';
    await supabase.from('retreats').update({ resort_half: half }).eq('id', set.retreatId);
  }
  return Response.json({ ok: true });
}
