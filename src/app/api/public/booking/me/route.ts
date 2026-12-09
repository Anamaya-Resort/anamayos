import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { corsHeaders, preflight } from '@/lib/booking2/cors';

export const dynamic = 'force-dynamic';

/**
 * GET /api/public/booking/me: the signed-in person's name and email, so step 1 of
 * the booking page fills itself. anamaya.com and ao.anamaya.com are the same site,
 * so the browser sends the AnamayOS session cookie. Signed out = { signedIn: false }.
 */
export async function GET(req: Request) {
  const headers = { ...corsHeaders(req), 'Cache-Control': 'private, no-store' };
  const session = await getSession();
  if (!session) return NextResponse.json({ signedIn: false }, { headers });
  let full = session.user.display_name || '';
  let email = session.user.email || '';
  if (session.personId) {
    const { data } = await createServiceClient().from('persons').select('full_name, email').eq('id', session.personId).maybeSingle();
    if (data?.full_name) full = data.full_name;
    if (data?.email && !data.email.endsWith('@noemail.placeholder')) email = data.email;
  }
  const parts = full.trim().split(/\s+/);
  return NextResponse.json({ signedIn: true, firstName: parts[0] ?? '', lastName: parts.slice(1).join(' '), email }, { headers });
}

export const OPTIONS = preflight;
