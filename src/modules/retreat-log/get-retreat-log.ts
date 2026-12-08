import type { SupabaseClient } from '@supabase/supabase-js';
import { formatDate } from '@/lib/format-date';
import type { Locale } from '@/config/app';
import type { LogEntry, LogField, LogViewer } from './types';

/** Tables a retreat leader may see in their log (no Anamaya-internal notes, folios or pricing). */
const LEADER_TABLES = ['bookings', 'booking_participants', 'booking_bed_assignments', 'waiver_signatures', 'leader_guest_payments', 'leader_guest_prices', 'persons'];
/** Fields a leader may see, per table (bookings carry Anamaya's own notes and prices; profiles carry passports). */
const LEADER_FIELDS: Record<string, string[]> = {
  bookings: ['status', 'check_in', 'check_out', 'room_id', 'person_id', 'num_guests', 'reference_code', 'retreat_id'],
  persons: ['full_name', 'email', 'phone', 'whatsapp_number'],
};
const MONEY = /(^|_)(amount|price|total|subtotal|charge|credit)(_|$)/;
/** Never shown as a field: internal keys and timestamps. */
const HIDDEN = new Set(['id', 'created_at', 'updated_at', 'retreat_id', 'booking_id', 'token', 'ip', 'user_agent', 'auth_user_id', 'raw', 'questions', 'structured_data', 'lodging_availability', 'availability_checked_at']);
/** Columns holding a link to another row, shown by name. */
const REF: Record<string, 'persons' | 'beds' | 'rooms' | 'products' | 'retreats'> = {
  person_id: 'persons', guest_person_id: 'persons', author_person_id: 'persons', leader_person_id: 'persons', assigned_by: 'persons',
  approved_by: 'persons', approved_by_person_id: 'persons', booked_by_person_id: 'persons', created_by: 'persons',
  bed_id: 'beds', room_id: 'rooms', product_id: 'products', retreat_id: 'retreats',
};
const LIMIT = 1000;

interface Row {
  id: number; at: string; table_name: string; action: 'insert' | 'update' | 'delete';
  retreat_id: string | null; prev_retreat_id: string | null; booking_id: string | null; person_id: string | null;
  actor_name: string | null; actor_kind: 'user' | 'system' | 'database'; source: string | null;
  changes: Record<string, [unknown, unknown]> | null; old_row: Record<string, unknown> | null; new_row: Record<string, unknown> | null;
}

const COLS = 'id, at, table_name, action, retreat_id, prev_retreat_id, booking_id, person_id, actor_name, actor_kind, source, changes, old_row, new_row';

/** Costa Rica date and time, e.g. "2026-Dec-07 8:14 PM". */
function crTime(iso: string, locale: Locale): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Costa_Rica', hour: 'numeric', minute: '2-digit' }).format(d);
  return `${formatDate(day, locale)} ${time}`;
}

export async function fetchRetreatLog(supabase: SupabaseClient, retreatId: string, viewer: LogViewer, locale: Locale): Promise<LogEntry[]> {
  const { data: bks } = await supabase.from('bookings').select('id, person_id, reference_code').eq('retreat_id', retreatId);
  const guestIds = [...new Set((bks ?? []).map((b) => b.person_id).filter(Boolean))] as string[];

  let q = supabase.from('audit_log').select(COLS).or(`retreat_id.eq.${retreatId},prev_retreat_id.eq.${retreatId}`).order('id', { ascending: false }).limit(LIMIT);
  if (viewer === 'staff') q = q.eq('private', false);
  if (viewer === 'leader') q = q.in('table_name', LEADER_TABLES);
  const { data: main } = await q;
  const { data: people } = guestIds.length
    ? await supabase.from('audit_log').select(COLS).eq('table_name', 'persons').in('person_id', guestIds).order('id', { ascending: false }).limit(LIMIT)
    : { data: [] };
  const rows = ([...(main ?? []), ...(people ?? [])] as Row[]).sort((a, b) => b.id - a.id).slice(0, LIMIT);

  // Gather every linked id so we can show names instead of codes
  const ids: Record<string, Set<string>> = { persons: new Set(guestIds), beds: new Set(), rooms: new Set(), products: new Set(), retreats: new Set() };
  const refCode = new Map<string, string>((bks ?? []).map((b) => [b.id as string, b.reference_code as string]));
  const bookingPerson = new Map<string, string>((bks ?? []).filter((b) => b.person_id).map((b) => [b.id as string, b.person_id as string]));
  for (const r of rows) {
    if (r.person_id) ids.persons.add(r.person_id);
    if (r.table_name === 'bookings') {
      const b = r.new_row ?? r.old_row;
      if (b?.reference_code && r.booking_id) refCode.set(r.booking_id, String(b.reference_code));
      if (b?.person_id && r.booking_id && !bookingPerson.has(r.booking_id)) bookingPerson.set(r.booking_id, String(b.person_id));
    }
    for (const src of [r.new_row, r.old_row]) for (const [k, v] of Object.entries(src ?? {})) if (REF[k] && typeof v === 'string') ids[REF[k]].add(v);
  }
  const names = new Map<string, string>();
  // A person deleted since: use the name the log itself last saw
  for (const r of rows) if (r.table_name === 'persons' && r.person_id) {
    const n = (r.new_row ?? r.old_row)?.full_name;
    if (typeof n === 'string' && !names.has(r.person_id)) names.set(r.person_id, n);
  }
  const nameCol = { persons: 'full_name', beds: 'code', rooms: 'name', products: 'name', retreats: 'name' } as const;
  await Promise.all(Object.entries(ids).map(async ([table, set]) => {
    if (!set.size) return;
    if (table === 'beds') {  // "Bali · B1", the same way the bed pickers show it
      const { data } = await supabase.from('beds').select('id, code, rooms(name)').in('id', [...set]);
      for (const d of (data ?? []) as unknown as { id: string; code: string; rooms: { name: string } | null }[]) names.set(d.id, d.rooms ? `${d.rooms.name} · ${d.code}` : d.code);
      return;
    }
    const col = nameCol[table as keyof typeof nameCol];
    const { data } = await supabase.from(table).select(`id, ${col}`).in('id', [...set]);
    for (const d of (data ?? []) as unknown as Record<string, string>[]) names.set(d.id, d[col]);
  }));

  const show = (k: string, v: unknown, cur?: unknown): string | null => {
    if (v === null || v === undefined || v === '') return null;
    if (MONEY.test(k) && (typeof v === 'number' || (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v)))) {
      try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: typeof cur === 'string' && cur ? cur : 'USD' }).format(Number(v)); } catch { return String(v); }
    }
    if (REF[k] && typeof v === 'string') return names.get(v) ?? v;
    if (typeof v === 'boolean') return v ? '✓' : '✗';
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return formatDate(v, locale);
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return crTime(v, locale);
    if (typeof v === 'object') { const s = JSON.stringify(v); return s.length > 160 ? `${s.slice(0, 157)}...` : s; }
    return String(v);
  };
  const leaderPerson = (r: Row, k: string) => viewer !== 'leader' || !LEADER_FIELDS[r.table_name] || LEADER_FIELDS[r.table_name].includes(k);

  return rows.flatMap((r): LogEntry[] => {
    let fields: LogField[];
    if (r.action === 'update') {
      fields = Object.entries(r.changes ?? {}).filter(([k]) => !HIDDEN.has(k) || k === 'retreat_id').filter(([k]) => leaderPerson(r, k))
        .map(([k, [a, b]]) => ({ field: k, before: show(k, a, r.old_row?.currency), after: show(k, b, r.new_row?.currency) }));
      if (!fields.length) return [];
    } else {
      const src = (r.action === 'insert' ? r.new_row : r.old_row) ?? {};
      fields = Object.entries(src).filter(([k]) => !HIDDEN.has(k) && leaderPerson(r, k))
        .map(([k, v]) => ({ field: k, before: r.action === 'delete' ? show(k, v, src.currency) : null, after: r.action === 'insert' ? show(k, v, src.currency) : null }))
        .filter((f) => f.before !== null || f.after !== null);
    }
    const guestId = r.table_name === 'persons' ? r.person_id : (r.booking_id && bookingPerson.get(r.booking_id)) || r.person_id;
    return [{
      id: r.id, at: crTime(r.at, locale), table: r.table_name, action: r.action,
      ...(r.actor_kind === 'system' && r.source?.startsWith('/api/waiver') && guestId && names.get(guestId)
        ? { actor: names.get(guestId) ?? null, actorKind: 'guest' as const }
        : { actor: r.actor_name, actorKind: r.actor_kind }),
      source: r.source,
      guestId: guestId ?? null, guest: guestId ? names.get(guestId) ?? null : null,
      bookingRef: r.booking_id ? refCode.get(r.booking_id) ?? null : null,
      movedOut: r.prev_retreat_id === retreatId && r.retreat_id !== retreatId,
      fields,
    }];
  });
}
