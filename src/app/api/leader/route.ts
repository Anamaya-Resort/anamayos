import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { leaderRetreatFor } from '@/lib/leader-access';
import { addLeaderGuest, moveLeaderGuest, removeLeaderGuest } from '@/lib/leader-guests';

const id = z.string().uuid();
const money = z.number().finite().min(0).max(1_000_000);
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('addGuest'), retreatId: id, fullName: z.string().trim().min(1).max(200), email: z.string().trim().email().max(200), phone: z.string().max(40).nullable().optional(), bedId: id, price: money.nullable().optional() }),
  z.object({ action: z.literal('moveGuest'), retreatId: id, bookingId: id, bedId: id }),
  z.object({ action: z.literal('removeGuest'), retreatId: id, bookingId: id }),
  z.object({ action: z.literal('setPrice'), retreatId: id, bookingId: id, price: money.nullable() }),
  z.object({ action: z.literal('addPayment'), retreatId: id, bookingId: id, amount: z.number().finite().min(-1_000_000).max(1_000_000).refine((n) => n !== 0), paidOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), kind: z.enum(['deposit', 'balance', 'other']), note: z.string().max(300).nullable().optional() }),
  z.object({ action: z.literal('deletePayment'), retreatId: id, paymentId: id }),
]);

/**
 * POST /api/leader: everything a Private / Independent retreat leader does in the
 * portal. Allowed only for that retreat's leader or a superadmin (leaderRetreatFor);
 * admins and staff can't reach the leader's money through here.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Not signed in' }, { status: 401 });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await request.json()); } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const supabase = createServiceClient();
  const retreat = await leaderRetreatFor(supabase, session, body.retreatId);
  if (!retreat) return Response.json({ error: 'Not your retreat' }, { status: 403 });

  // A booking named in the request must belong to this retreat.
  if ('bookingId' in body) {
    const { data: bk } = await supabase.from('bookings').select('id').eq('id', body.bookingId).eq('retreat_id', retreat.id).maybeSingle();
    if (!bk) return Response.json({ error: 'Guest not on this retreat' }, { status: 400 });
  }

  try {
    switch (body.action) {
      case 'addGuest':
        await addLeaderGuest(supabase, retreat, { fullName: body.fullName, email: body.email, phone: body.phone ?? null, bedId: body.bedId, price: body.price ?? null }, session.personId, true);
        break;
      case 'moveGuest':
        await moveLeaderGuest(supabase, retreat, body.bookingId, body.bedId, session.personId);
        break;
      case 'removeGuest':
        await removeLeaderGuest(supabase, body.bookingId);
        break;
      case 'setPrice':
        if (body.price == null) await supabase.from('leader_guest_prices').delete().eq('booking_id', body.bookingId);
        else await supabase.from('leader_guest_prices').upsert({ booking_id: body.bookingId, retreat_id: retreat.id, price: body.price, updated_at: new Date().toISOString() });
        break;
      case 'addPayment': {
        const { error } = await supabase.from('leader_guest_payments').insert({ retreat_id: retreat.id, booking_id: body.bookingId, amount: body.amount, paid_on: body.paidOn, kind: body.kind, note: body.note ?? null, created_by: session.personId });
        if (error) throw new Error(error.message);
        break;
      }
      case 'deletePayment': {
        const { error } = await supabase.from('leader_guest_payments').delete().eq('id', body.paymentId).eq('retreat_id', retreat.id);
        if (error) throw new Error(error.message);
        break;
      }
    }
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 400 });
  }
  return Response.json({ ok: true });
}
