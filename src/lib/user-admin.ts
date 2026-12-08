import { randomBytes } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Users screen logic (Geoff, 2026-Dec-07): give or take away roles, and make
 * one-time sign-up links. Nobody can grant a role above their own level.
 */

const today = () => new Date().toISOString().split('T')[0];

async function roleBySlug(supabase: SupabaseClient, slug: string) {
  const { data } = await supabase.from('roles').select('id, slug, access_level').eq('slug', slug).eq('is_active', true).maybeSingle();
  return data as { id: string; slug: string; access_level: number } | null;
}

/** Give a role. Giving any real role takes away the automatic "guest" role. */
export async function addRole(supabase: SupabaseClient, actorLevel: number, personId: string, slug: string): Promise<void> {
  const role = await roleBySlug(supabase, slug);
  if (!role) throw new Error('Unknown role');
  if (role.access_level > actorLevel) throw new Error('You cannot give a role above your own level');
  const { error } = await supabase.from('person_roles').upsert(
    { person_id: personId, role_id: role.id, status: 'active', starts_at: today(), ends_at: null },
    { onConflict: 'person_id,role_id' },
  );
  if (error) throw new Error(error.message);
  if (slug !== 'guest') {
    const guest = await roleBySlug(supabase, 'guest');
    if (guest) await supabase.from('person_roles').delete().eq('person_id', personId).eq('role_id', guest.id);
  }
}

/** Take a role away (only roles at or below the actor's level). */
export async function removeRole(supabase: SupabaseClient, actorLevel: number, personId: string, slug: string): Promise<void> {
  const role = await roleBySlug(supabase, slug);
  if (!role) throw new Error('Unknown role');
  if (role.access_level > actorLevel) throw new Error('You cannot remove a role above your own level');
  const { error } = await supabase.from('person_roles').delete().eq('person_id', personId).eq('role_id', role.id);
  if (error) throw new Error(error.message);
}

/** A one-time sign-up link token for a role, optionally tied to an existing person. */
export async function createInvite(supabase: SupabaseClient, actor: { personId: string; accessLevel: number }, slug: string, personId: string | null, label: string | null): Promise<string> {
  const role = await roleBySlug(supabase, slug);
  if (!role) throw new Error('Unknown role');
  if (role.access_level > actor.accessLevel) throw new Error('You cannot invite to a role above your own level');
  const token = randomBytes(24).toString('base64url');
  const { error } = await supabase.from('user_invites').insert({ token, role_slug: slug, person_id: personId, label, created_by: actor.personId });
  if (error) throw new Error(error.message);
  return token;
}

export type ClaimResult = { ok: true } | { ok: false; reason: 'invalid' | 'used' | 'expired' | 'taken' };

/**
 * The signed-in person uses an invite. If the invite names an existing person
 * (say a leader already in AnamayOS from WeTravel) and the login was just
 * created as an empty person, the login moves onto the named person and the
 * empty one is removed. Then the role is given and the invite is used up.
 */
export async function claimInvite(supabase: SupabaseClient, token: string, session: { personId: string; userId: string }): Promise<ClaimResult> {
  const { data: inv } = await supabase.from('user_invites').select('*').eq('token', token).maybeSingle();
  if (!inv || inv.revoked_at) return { ok: false, reason: 'invalid' };
  if (inv.used_at) return { ok: false, reason: 'used' };
  if (Date.parse(inv.expires_at) < Date.now()) return { ok: false, reason: 'expired' };

  let personId = session.personId;
  if (inv.person_id && inv.person_id !== session.personId) {
    const { data: target } = await supabase.from('persons').select('id, auth_user_id').eq('id', inv.person_id).maybeSingle();
    if (!target) return { ok: false, reason: 'invalid' };
    if (target.auth_user_id && target.auth_user_id !== session.userId) return { ok: false, reason: 'taken' };
    // Is the current person just the empty record made at first sign-in?
    const [{ count: bk }, { count: tx }] = await Promise.all([
      supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('person_id', session.personId),
      supabase.from('transactions').select('id', { count: 'exact', head: true }).eq('person_id', session.personId),
    ]);
    const empty = (bk ?? 0) === 0 && (tx ?? 0) === 0;
    await supabase.from('persons').update({ auth_user_id: null }).eq('id', session.personId);
    const { error } = await supabase.from('persons').update({ auth_user_id: session.userId }).eq('id', inv.person_id);
    if (error) {
      await supabase.from('persons').update({ auth_user_id: session.userId }).eq('id', session.personId);
      return { ok: false, reason: 'invalid' };
    }
    if (empty) await supabase.from('persons').delete().eq('id', session.personId);
    personId = inv.person_id;
  }

  const role = await roleBySlug(supabase, inv.role_slug);
  if (role) {
    await supabase.from('person_roles').upsert({ person_id: personId, role_id: role.id, status: 'active', starts_at: today(), ends_at: null }, { onConflict: 'person_id,role_id' });
    if (inv.role_slug !== 'guest') {
      const guest = await roleBySlug(supabase, 'guest');
      if (guest) await supabase.from('person_roles').delete().eq('person_id', personId).eq('role_id', guest.id);
    }
  }
  await supabase.from('user_invites').update({ used_at: new Date().toISOString(), used_by: personId }).eq('token', token);
  return { ok: true };
}
