import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientKey } from '@/lib/rate-limit';
import { WAIVER_VERSION } from '@/config/waiver';

const Body = z.object({
  token: z.string().min(10).max(100),
  name: z.string().trim().min(2).max(200),
  language: z.enum(['en', 'es']),
});

/** POST /api/waiver: a guest signs their waiver from the private link (no sign-in). */
export async function POST(request: Request) {
  const key = getClientKey(request);
  if (!checkRateLimit(`waiver:${key}`, { limit: 10, windowSeconds: 60 })) {
    return Response.json({ error: 'Too many requests' }, { status: 429 });
  }
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await request.json()); } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const supabase = createServiceClient();
  const { data: row } = await supabase.from('waiver_signatures').select('token, signed_at').eq('token', body.token).maybeSingle();
  if (!row) return Response.json({ error: 'Not found' }, { status: 404 });
  if (row.signed_at) return Response.json({ ok: true, signedAt: row.signed_at });
  const signedAt = new Date().toISOString();
  const { error } = await supabase.from('waiver_signatures').update({
    signed_name: body.name,
    language: body.language,
    version: WAIVER_VERSION,
    signed_at: signedAt,
    ip: (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 64) || null,
    user_agent: (request.headers.get('user-agent') ?? '').slice(0, 300) || null,
  }).eq('token', body.token).is('signed_at', null);
  if (error) return Response.json({ error: 'Could not save' }, { status: 500 });
  return Response.json({ ok: true, signedAt });
}
