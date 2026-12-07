import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { setTripRetreat } from '@/lib/wetravel-trips';

const Body = z.object({
  tripUuid: z.string().min(1).max(100),
  retreatId: z.string().uuid().nullable(),
  notRetreat: z.boolean().optional(),
});

/** POST /api/admin/wetravel-trips: staff pick of which retreat a WeTravel trip belongs to (admins). */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session?.accessLevel || session.accessLevel < 5) {
    return Response.json({ error: 'Unauthorized' }, { status: 403 });
  }
  let parsed;
  try { parsed = Body.parse(await request.json()); } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  try {
    await setTripRetreat(createServiceClient(), parsed.tripUuid, parsed.retreatId, parsed.notRetreat ?? false);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 500 });
  }
  return Response.json({ ok: true });
}
