import { z } from 'zod';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { claimInvite } from '@/lib/user-admin';

/**
 * POST /api/invite { token }: the signed-in person uses a one-time invite link.
 * On success the session cookie is cleared so the next sign-in (instant, the
 * person is still signed in at the SSO portal) picks up the new role.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: 'Not signed in' }, { status: 401 });
  let token: string;
  try { token = z.object({ token: z.string().min(10).max(100) }).parse(await request.json()).token; } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const result = await claimInvite(createServiceClient(), token, { personId: session.personId, userId: session.user.id });
  if (!result.ok) return Response.json({ ok: false, reason: result.reason }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set('ao_session', '', { path: '/', maxAge: 0 });
  return res;
}
