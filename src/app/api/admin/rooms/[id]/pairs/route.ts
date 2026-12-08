import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { dbError } from '@/lib/api-utils';

/**
 * Sharing pairs for a room (Geoff, 2026-Dec-06): two beds a couple or two friends can book as one.
 * Two Queen Half beds make a "Queen Shared"; any other two beds make a "Split King".
 *
 * POST   { codes: "AH1 AH2" } (space and/or comma between) → creates the pair
 * PATCH  { pairId, kind }                               → switch Split King / Queen Shared
 *        (Queen Shared also sets both beds to Queen Half: a queen is one bed, two spots)
 * DELETE ?pairId=…                                       → removes it
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { id: roomId } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const raw = (body as { codes?: unknown }).codes;
  if (typeof raw !== 'string') return NextResponse.json({ error: 'codes required' }, { status: 400 });
  const codes = raw.split(/[\s,+]+/).map((c) => c.trim().toUpperCase()).filter(Boolean);
  if (codes.length !== 2 || codes[0] === codes[1]) return NextResponse.json({ error: 'need_two' }, { status: 400 });

  const supabase = createServiceClient();
  const { data: beds, error } = await supabase.from('beds').select('id, code, bed_type').eq('room_id', roomId).in('code', codes);
  if (error) return dbError(error);
  const a = beds?.find((b) => b.code === codes[0]);
  const b = beds?.find((x) => x.code === codes[1]);
  if (!a || !b) return NextResponse.json({ error: 'unknown_code' }, { status: 400 });

  const kind = a.bed_type === 'queen_half' && b.bed_type === 'queen_half' ? 'queen_shared' : 'split_king';
  const { data: pair, error: insErr } = await supabase
    .from('bed_pairs')
    .insert({ room_id: roomId, kind, bed_a: a.id, bed_b: b.id })
    .select('id, kind, bed_a, bed_b')
    .single();
  if (insErr?.code === '23505') return NextResponse.json({ error: 'already_paired' }, { status: 409 });
  if (insErr) return dbError(insErr);
  return NextResponse.json({ pair });
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { id: roomId } = await params;
  const pairId = new URL(request.url).searchParams.get('pairId');
  if (!pairId) return NextResponse.json({ error: 'pairId required' }, { status: 400 });
  const supabase = createServiceClient();
  const { error } = await supabase.from('bed_pairs').delete().eq('id', pairId).eq('room_id', roomId);
  if (error) return dbError(error);
  return NextResponse.json({ success: true });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  const { id: roomId } = await params;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const { pairId, kind } = body as { pairId?: unknown; kind?: unknown };
  if (typeof pairId !== 'string' || (kind !== 'split_king' && kind !== 'queen_shared')) {
    return NextResponse.json({ error: 'pairId and kind required' }, { status: 400 });
  }
  const supabase = createServiceClient();
  const { data: pair, error } = await supabase.from('bed_pairs').update({ kind }).eq('id', pairId).eq('room_id', roomId).select('bed_a, bed_b').single();
  if (error) return dbError(error);
  if (kind === 'queen_shared') {
    const { error: bErr } = await supabase.from('beds')
      .update({ bed_type: 'queen_half', capacity: 1, width_m: 0.76, length_m: 2.0 })
      .in('id', [pair.bed_a, pair.bed_b]);
    if (bErr) return dbError(bErr);
  } else {
    // A Split King is two separate beds: halves of a queen become Single Long
    const { error: bErr } = await supabase.from('beds')
      .update({ bed_type: 'single_long', capacity: 1, width_m: 1.0, length_m: 2.0 })
      .in('id', [pair.bed_a, pair.bed_b]).eq('bed_type', 'queen_half');
    if (bErr) return dbError(bErr);
  }
  return NextResponse.json({ success: true });
}
