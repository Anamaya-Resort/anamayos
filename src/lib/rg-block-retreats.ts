import type { SupabaseClient } from '@supabase/supabase-js';
import { allRows } from '@/lib/supabase/all-rows';

/**
 * Private and Independent weeks live in Retreat Guru only as ROOM BLOCKS
 * (the team's internal calendar: "Sierra Schrieber Private", "Lindsey Siehda
 * Independant"). They're never public programs, so the program import never
 * sees them. This step, run after the room-block import, makes sure each such
 * block has an AnamayOS retreat: it links the block to an existing Private /
 * Independent retreat on the same week, or creates one. retreat_room_blocks.
 * retreat_id records the link, so a block is only ever handled once and a
 * retreat staff have renamed or edited is never touched again.
 */

type Cls = 'Private' | 'Independent';

/** The class a block name states. "Independant upgraded to Private" is Private. Null for anything else (YTT, Maintenance, Special...). */
export function blockClass(name: string): Cls | null {
  const n = name.toLowerCase();
  if (/private/.test(n)) return 'Private';
  if (/independ[ae]nt|^\s*ind\b/.test(n)) return 'Independent';
  return null;
}

/** Leader name(s) left over once class words, "retreat" and dates are taken out. */
function leaderFrom(name: string): string {
  return name
    .replace(/&amp;/g, '&')
    .replace(/\b(private|independ[ae]nt|ind|retreats?|upgraded to|ytt|with|w|upper|lower|section|\d+)\b/gi, ' ')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\s*\d{1,2}(\s*-\s*\d{1,2})?\b/gi, ' ')
    .replace(/[-–(),]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(and|&)(\s+|$)|(^|\s+)(and|&)$/gi, '')
    .trim();
}

const STOP = new Set(['and', 'the', 'retreat', 'private', 'independent', 'independant', 'yoga', 'with']);
function words(s: string | null | undefined): Set<string> {
  return new Set(((s ?? '').toLowerCase().match(/[a-z]{3,}/g) ?? []).filter((w) => !STOP.has(w)));
}

/** Whole resort = 14 guest rooms; Independent = the 8 lower rooms. */
function isNormalHold(cls: Cls, rooms: number): boolean {
  return cls === 'Private' ? rooms >= 14 : rooms === 8;
}

const DAY = 86_400_000;
const near = (a: string | null, b: string) => !!a && Math.abs(Date.parse(a) - Date.parse(b)) / DAY <= 1;

interface Block { id: string; name: string; start_date: string; end_date: string; retreat_id: string | null; retreat_room_block_rooms: Array<{ room_id: string }> }
interface Ret { id: string; name: string; start_date: string | null; end_date: string | null; retreat_type_custom: string | null; status: string | null }

export async function linkBlockRetreats(supabase: SupabaseClient): Promise<{ linked: number; created: number; errors: string[] }> {
  const [blocks, retreats] = await Promise.all([
    allRows<Block>((f, t) => supabase.from('retreat_room_blocks').select('id, name, start_date, end_date, retreat_id, retreat_room_block_rooms(room_id)').is('retreat_id', null).order('id').range(f, t)),
    allRows<Ret>((f, t) => supabase.from('retreats').select('id, name, start_date, end_date, retreat_type_custom, status').order('id').range(f, t)),
  ]);
  const live = retreats.filter((r) => r.status !== 'cancelled');
  const rental = retreats.filter((r) => r.status !== 'cancelled' && /^(private|independent)$/i.test(r.retreat_type_custom ?? ''));
  let linked = 0;
  let created = 0;
  const errors: string[] = [];

  for (const b of blocks) {
    const cls = blockClass(b.name);
    if (!cls) continue;
    // Same week already has a Private/Independent retreat (often imported from WeTravel): link it.
    const same = rental.filter((r) => near(r.start_date, b.start_date) && near(r.end_date, b.end_date));
    // Or a public retreat that week run by the same leader ("we help them book" weeks such as
    // "Pura Vida Yoga Retreat - Carole Kee" for block "Private Retreat with Carole Frey").
    const leader = leaderFrom(b.name);
    if (/^tba$/i.test(leader)) continue; // placeholder hold, nobody booked
    const lw = words(leader);
    const byLeader = live.filter((r) => near(r.start_date, b.start_date) && near(r.end_date, b.end_date) && [...words(r.name)].some((w) => lw.has(w)));
    // A block with no leader name ("Independant upgraded to Private") belongs to whatever retreat runs that week.
    const weekOnly = lw.size === 0 ? live.filter((r) => near(r.start_date, b.start_date) && near(r.end_date, b.end_date)) : [];
    const pick = same.find((r) => (r.retreat_type_custom ?? '').toLowerCase() === cls.toLowerCase()) ?? same[0]
      ?? (byLeader.length === 1 ? byLeader[0] : undefined) ?? weekOnly[0];
    let retreatId = pick?.id ?? null;
    if (retreatId) {
      linked++;
    } else {
      const { data, error } = await supabase.from('retreats').insert({
        name: leader ? `${cls} - ${leader}` : `${cls} retreat`,
        start_date: b.start_date,
        end_date: b.end_date,
        status: 'confirmed',
        retreat_type: 'custom',
        retreat_type_custom: cls,
        categories: [cls],
        is_public: false,
        is_private_retreat: true,
        rg_push_enabled: false,
        // Only an unusual hold is stored as a room list; the normal one for the class (whole resort
        // for Private, the 8 lower rooms for Independent) reads as All / Lower in Rooms Group.
        rooms_held: isNormalHold(cls, b.retreat_room_block_rooms.length) ? [] : b.retreat_room_block_rooms.map((r) => r.room_id),
        notes: `Class: ${cls}.\nRetreat Guru room block: "${b.name.replace(/&amp;/g, '&').trim()}"`,
      }).select('id, name, start_date, end_date, retreat_type_custom, status').single();
      if (error || !data) { errors.push(`${b.name}: ${error?.message ?? 'insert failed'}`); continue; }
      retreatId = data.id;
      rental.push(data as Ret);
      created++;
    }
    const { error } = await supabase.from('retreat_room_blocks').update({ retreat_id: retreatId }).eq('id', b.id);
    if (error) errors.push(`${b.name}: ${error.message}`);
  }
  return { linked, created, errors };
}
