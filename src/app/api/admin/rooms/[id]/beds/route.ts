import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { dbError } from '@/lib/api-utils';

/** Same sizes as the room builder's bed presets. */
const BED_SIZES: Record<string, { capacity: number; width: number; length: number }> = {
  single: { capacity: 1, width: 1.0, length: 1.9 },
  single_long: { capacity: 1, width: 1.0, length: 2.0 },
  bunk_bottom: { capacity: 1, width: 1.0, length: 1.9 },
  bunk_top: { capacity: 1, width: 1.0, length: 1.9 },
  double: { capacity: 2, width: 1.35, length: 2.0 },
  queen: { capacity: 2, width: 1.52, length: 2.0 },
  king: { capacity: 2, width: 2.0, length: 2.0 },
  queen_half: { capacity: 1, width: 0.76, length: 2.0 },
  bali_sofa: { capacity: 1, width: 1.0, length: 2.0 }, // 1 m x 2 m mattress, same as Single Long (Geoff, 2026-Dec-07)
};

/**
 * POST /api/admin/rooms/[id]/beds — Add a bed to a room
 * DELETE /api/admin/rooms/[id]/beds?bedId=xxx — Remove a bed
 */

/**
 * GET /api/admin/rooms/[id]/beds — The room's active beds, for the layout editor's live sync
 * (so changes made on the Rooms list show up in an open diagram).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 3) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { id } = await params;
  const supabase = createServiceClient();
  const { data, error } = await supabase
    .from('beds')
    .select('id, label, code, bed_type, capacity, width_m, length_m, is_active, sort_order')
    .eq('room_id', id)
    .order('sort_order');
  if (error) return dbError(error);
  const { data: pairs } = await supabase.from('bed_pairs').select('kind, bed_a, bed_b').eq('room_id', id);
  const partner = new Map<string, string>();
  const queenWith = new Map<string, string>();
  for (const p of pairs ?? []) {
    if (p.kind === 'split_king') { partner.set(p.bed_a, p.bed_b); partner.set(p.bed_b, p.bed_a); }
    else queenWith.set(p.bed_a, p.bed_b);
  }
  const beds = (data ?? []).filter((b) => b.is_active !== false).map((b) => ({
    id: b.id, label: b.label, code: b.code ?? null, splitKingWith: partner.get(b.id) ?? null, queenWith: queenWith.get(b.id) ?? null, bedType: b.bed_type,
    capacity: b.capacity ?? 1, widthM: b.width_m ?? null, lengthM: b.length_m ?? null,
  }));
  return NextResponse.json({ beds }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const { id: roomId } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { label, bed_type, capacity, width_m, length_m } = body as Record<string, unknown>;
  if (!label || typeof label !== 'string') {
    return NextResponse.json({ error: 'label is required' }, { status: 400 });
  }

  const supabase = createServiceClient();

  // Get next sort_order
  const { data: existing } = await supabase
    .from('beds')
    .select('sort_order')
    .eq('room_id', roomId)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextSort = ((existing?.[0] as Record<string, unknown>)?.sort_order as number ?? 0) + 1;

  const { data, error } = await supabase
    .from('beds')
    .insert({
      room_id: roomId,
      label,
      bed_type: bed_type ?? 'single',
      capacity: capacity ?? 1,
      width_m: width_m ?? 1.0,
      length_m: length_m ?? 1.9,
      sort_order: nextSort,
    })
    .select('id, label, bed_type, capacity, width_m, length_m')
    .single();

  if (error) return dbError(error);

  return NextResponse.json({ bed: data });
}

/**
 * PUT /api/admin/rooms/[id]/beds — Update a bed's label, type and/or code
 */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  await params; // consume params

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { bedId, label, bed_type, code, is_extra } = body as Record<string, unknown>;
  if (!bedId || typeof bedId !== 'string') {
    return NextResponse.json({ error: 'bedId is required' }, { status: 400 });
  }

  const supabase = createServiceClient();
  const update: Record<string, unknown> = {};
  if (label !== undefined) {
    if (typeof label !== 'string' || !label.trim()) return NextResponse.json({ error: 'label is required' }, { status: 400 });
    update.label = label.trim();
  }
  if (bed_type !== undefined) {
    const preset = BED_SIZES[bed_type as string];
    if (!preset) return NextResponse.json({ error: 'unknown bed type' }, { status: 400 });
    // Keep size and sleeps in step with the type, as the room builder does.
    Object.assign(update, { bed_type, capacity: preset.capacity, width_m: preset.width, length_m: preset.length });
  }
  if (is_extra !== undefined) {
    if (typeof is_extra !== 'boolean') return NextResponse.json({ error: 'is_extra must be true or false' }, { status: 400 });
    update.is_extra = is_extra;
  }
  if (code !== undefined) {
    // Short code like J3 or GT1, unique within the room (Bed Name holds the words). Empty clears it.
    const c = typeof code === 'string' ? code.trim().toUpperCase() : '';
    if (c && !/^[A-Z0-9-]{1,12}$/.test(c)) return NextResponse.json({ error: 'invalid code' }, { status: 400 });
    update.code = c || null;
  }

  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
  }

  const { error } = await supabase.from('beds').update(update).eq('id', bedId);
  if (error?.code === '23505') return NextResponse.json({ error: 'code_taken' }, { status: 409 });
  if (error) return dbError(error);

  // Keep a sharing pair's kind in step with its beds: two Queen Halves = Queen Shared, anything else = Split King
  let pairKind: { pairId: string; kind: 'split_king' | 'queen_shared' } | null = null;
  if (bed_type !== undefined) {
    const { data: pair } = await supabase.from('bed_pairs').select('id, kind, bed_a, bed_b').or(`bed_a.eq.${bedId},bed_b.eq.${bedId}`).maybeSingle();
    if (pair) {
      const { data: both } = await supabase.from('beds').select('bed_type').in('id', [pair.bed_a, pair.bed_b]);
      const kind = (both ?? []).length === 2 && (both ?? []).every((b) => b.bed_type === 'queen_half') ? 'queen_shared' : 'split_king';
      if (kind !== pair.kind) await supabase.from('bed_pairs').update({ kind }).eq('id', pair.id);
      pairKind = { pairId: pair.id as string, kind };
    }
  }

  return NextResponse.json({ success: true, pairKind });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const url = new URL(request.url);
  const bedId = url.searchParams.get('bedId');
  if (!bedId) {
    return NextResponse.json({ error: 'bedId is required' }, { status: 400 });
  }

  const supabase = createServiceClient();

  const { error } = await supabase
    .from('beds')
    .delete()
    .eq('id', bedId);

  if (error) return dbError(error);

  return NextResponse.json({ success: true });
}
