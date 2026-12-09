import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createWalkIn, listDeskGuests, requireDeskStaff } from '@/modules/desk/server';
import { serverError, validationError } from '@/lib/api-utils';

export const dynamic = 'force-dynamic';

/** GET /api/desk/guests?q= : in-house guests, or a name/email search. */
export async function GET(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  const q = (new URL(request.url).searchParams.get('q') ?? '').slice(0, 80);
  try {
    return NextResponse.json(await listDeskGuests(q));
  } catch (e) {
    return serverError(e);
  }
}

const walkInSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200).nullable().default(null),
  phone: z.string().trim().max(40).nullable().default(null),
});

/** POST /api/desk/guests : create a walk-in guest with a same-day folio. */
export async function POST(request: Request) {
  const auth = await requireDeskStaff();
  if ('error' in auth) return auth.error;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 }); }
  const parsed = walkInSchema.safeParse(body);
  if (!parsed.success) return validationError(parsed.error.issues);
  try {
    return NextResponse.json(await createWalkIn(parsed.data));
  } catch (e) {
    return serverError(e);
  }
}
