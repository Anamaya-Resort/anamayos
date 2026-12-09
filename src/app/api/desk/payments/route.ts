import { NextResponse } from 'next/server';
import { z } from 'zod';
import { listPayments, requireDeskStaff, takePayment } from '@/modules/desk/server';
import { serverError, validationError } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

const uuid = z.string().uuid();
const createSchema = z.object({
  bookingId: uuid,
  amount: z.number().positive().max(100000),
  method: z.enum(['cash_usd', 'card']),
});

/** GET /api/desk/payments?bookingId= : payments taken at the desk. */
export async function GET(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  const id = uuid.safeParse(new URL(request.url).searchParams.get('bookingId'));
  if (!id.success) return validationError(id.error.issues);
  try {
    return NextResponse.json(await listPayments(id.data));
  } catch (e) {
    return serverError(e);
  }
}

/** POST /api/desk/payments : record a cash or card payment. */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    const id = await takePayment({ ...parsed.data, receivedBy: auth.session.personId ?? null });
    return NextResponse.json({ id });
  } catch (e) {
    if (e instanceof Error && e.message === 'not_found') return NextResponse.json({ error: 'not_found' }, { status: 404 });
    return serverError(e);
  }
}
