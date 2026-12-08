import type { SupabaseClient } from '@supabase/supabase-js';
import { retreatClass } from '@/modules/retreats/retreat-class';

/**
 * Who may see what in the leader portal (Geoff, 2026-Dec-07).
 * - A leader sees only their own Private / Independent retreats: the ones where
 *   they are the leader or a listed teacher.
 * - The leader's own money (what each guest owes / paid THEM) is for that leader
 *   and superadmins only. Admins and staff see the guests, never those figures.
 */

export const SUPERADMIN_LEVEL = 7;

interface SessionLike { personId?: string | null; accessLevel?: number | null }

export function isSuperadmin(s: SessionLike | null | undefined): boolean {
  return (s?.accessLevel ?? 0) >= SUPERADMIN_LEVEL;
}

export interface LeaderRetreat {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: string | null;
  retreat_type_custom: string | null;
  categories: string[] | null;
  rooms_held: string[] | null;
  resort_half: string | null;
}

const COLS = 'id, name, start_date, end_date, status, retreat_type_custom, categories, rooms_held, resort_half';

/** The Private / Independent retreats this person leads or teaches, newest first. */
export async function leaderRetreats(supabase: SupabaseClient, personId: string): Promise<LeaderRetreat[]> {
  const [{ data: led }, { data: taught }] = await Promise.all([
    supabase.from('retreats').select(COLS).eq('leader_person_id', personId),
    supabase.from('retreat_teachers').select(`retreats(${COLS})`).eq('person_id', personId),
  ]);
  const all = new Map<string, LeaderRetreat>();
  for (const r of (led ?? []) as LeaderRetreat[]) all.set(r.id, r);
  for (const t of (taught ?? []) as unknown as Array<{ retreats: LeaderRetreat | null }>) if (t.retreats) all.set(t.retreats.id, t.retreats);
  return [...all.values()]
    .filter((r) => r.status !== 'cancelled')
    .filter((r) => { const c = retreatClass(r as unknown as Record<string, unknown>); return c === 'private' || c === 'independent'; })
    .sort((a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''));
}

/** The retreat if this session may manage it in the leader portal (its leader, or a superadmin), else null. */
export async function leaderRetreatFor(supabase: SupabaseClient, session: SessionLike | null, retreatId: string): Promise<LeaderRetreat | null> {
  if (!session?.personId) return null;
  if (isSuperadmin(session)) {
    const { data } = await supabase.from('retreats').select(COLS).eq('id', retreatId).maybeSingle();
    return (data as LeaderRetreat | null) ?? null;
  }
  return (await leaderRetreats(supabase, session.personId)).find((r) => r.id === retreatId) ?? null;
}
