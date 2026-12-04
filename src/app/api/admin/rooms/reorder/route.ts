import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { dbError } from '@/lib/api-utils';

/**
 * POST /api/admin/rooms/reorder — Save the room order from the Rooms page list.
 * Body: { ids: string[] } in the new order; each room's sort_order becomes its position (1-based).
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const ids = (body as { ids?: unknown }).ids;
  if (!Array.isArray(ids) || ids.length === 0 || ids.length > 200 || !ids.every((x) => typeof x === 'string')) {
    return NextResponse.json({ error: 'ids must be a list of room ids' }, { status: 400 });
  }
  const supabase = createServiceClient();
  for (let i = 0; i < ids.length; i++) {
    const { error } = await supabase.from('rooms').update({ sort_order: i + 1 }).eq('id', ids[i]);
    if (error) return dbError(error);
  }
  return NextResponse.json({ success: true });
}
