import { z } from 'zod';
import { getSession } from '@/lib/session';
import { createServiceClient } from '@/lib/supabase/server';
import { addRole, removeRole, createInvite } from '@/lib/user-admin';

const ADMIN = 5;

const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('addRole'), personId: z.string().uuid(), roleSlug: z.string().min(1).max(60) }),
  z.object({ action: z.literal('removeRole'), personId: z.string().uuid(), roleSlug: z.string().min(1).max(60) }),
  z.object({ action: z.literal('createInvite'), roleSlug: z.string().min(1).max(60), personId: z.string().uuid().nullable(), label: z.string().max(200).nullable() }),
  z.object({ action: z.literal('revokeInvite'), token: z.string().min(10).max(100) }),
]);

/** GET /api/admin/users?q=: people search for tying an invite to an existing person (admins). */
export async function GET(request: Request) {
  const session = await getSession();
  if (!session || session.accessLevel < ADMIN) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  const q = (new URL(request.url).searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return Response.json({ people: [] });
  const like = `%${q.replace(/[%_,()]/g, ' ')}%`;
  const { data } = await createServiceClient()
    .from('persons').select('id, full_name, email, auth_user_id')
    .or(`full_name.ilike.${like},email.ilike.${like}`)
    .order('full_name').limit(12);
  return Response.json({ people: (data ?? []).map((p) => ({ id: p.id, full_name: p.full_name, email: p.email, hasLogin: !!p.auth_user_id })) });
}

/** POST /api/admin/users: role changes and invite links (admins). */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.accessLevel < ADMIN) return Response.json({ error: 'Unauthorized' }, { status: 403 });
  let body: z.infer<typeof Body>;
  try { body = Body.parse(await request.json()); } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const supabase = createServiceClient();
  try {
    if (body.action === 'addRole') await addRole(supabase, session.accessLevel, body.personId, body.roleSlug);
    else if (body.action === 'removeRole') await removeRole(supabase, session.accessLevel, body.personId, body.roleSlug);
    else if (body.action === 'createInvite') {
      const token = await createInvite(supabase, { personId: session.personId, accessLevel: session.accessLevel }, body.roleSlug, body.personId, body.label);
      return Response.json({ ok: true, token });
    } else {
      const { error } = await supabase.from('user_invites').update({ revoked_at: new Date().toISOString() }).eq('token', body.token).is('used_at', null);
      if (error) throw new Error(error.message);
    }
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Failed' }, { status: 400 });
  }
  return Response.json({ ok: true });
}
