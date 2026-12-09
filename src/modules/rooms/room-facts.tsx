'use client';

import { occTypeLabel } from './bed-field-editors';
import { bedOutcomes, type BedOutcome } from './bed-outcome';
import type { RoomData, Occupant, GuestInfo } from './types';
import type { TranslationKeys } from '@/i18n/en';

/**
 * The Rooms list's facts for one room (Geoff, 2026-Dec-07), shared by the card footer and the details panel:
 * half · occupancy type · Regular/Max, beds as "[code]-[name]" (type, Extra), sharing pairs, tags.
 * With occupants (one retreat), taken beds turn terra cotta and show the guest; click the guest for details.
 */
export function RoomFacts({ room, dict, occupants, hideExtra, onGuestClick, size = 'sm' }: {
  room: RoomData;
  dict: TranslationKeys;
  occupants?: Occupant[];
  hideExtra?: boolean;
  onGuestClick?: (g: GuestInfo) => void;
  size?: 'sm' | 'md';
}) {
  const t = dict.rooms;
  const label = (k: string) => (t as unknown as Record<string, string | undefined>)[k];
  const byBed = new Map((occupants ?? []).map((o) => [o.bedId, o]));
  const beds = hideExtra ? room.beds.filter((b) => !b.isExtra || byBed.has(b.id)) : room.beds;
  const code = (bedId: string) => room.beds.find((b) => b.id === bedId)?.code ?? '?';
  const pairs = room.pairs ?? [];
  // With guests: what each bed really is (whole queen, upgraded king...), see bed-outcome.ts
  const outcome = bedOutcomes(room, occupants);
  const typeText = (bedType: string, o: BedOutcome | undefined) => {
    switch (o?.kind) {
      case 'queen': return t.bedQueenWhole;
      case 'queen_part': return t.bedQueenPart.replace('{code}', o.ofCode);
      case 'king': return t.bedKingUpgraded;
      case 'king_if_free': return `${label(`bedType_${bedType}`) ?? bedType} · ${t.bedKingIfFree.replace('{code}', o.partnerCode)}`;
      case 'king_part': return t.bedKingPart.replace('{code}', o.ofCode);
      default: return label(`bedType_${bedType}`) ?? bedType;
    }
  };
  const facts = [
    label(`group_${room.roomGroup}`) ?? room.roomGroup,
    room.sheetType ? occTypeLabel(t as unknown as Record<string, unknown>, room.sheetType) : null,
    `${t.regular} ${room.regularOccupancy} · ${t.max} ${room.maxOccupancy}`,
  ].filter(Boolean);
  const text = size === 'md' ? 'text-sm' : 'text-xs';

  return (
    <div className={`flex flex-col gap-1.5 ${text}`}>
      <p className="text-muted-foreground">{facts.join(' · ')}</p>

      {beds.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {beds.map((b) => {
            const occ = byBed.get(b.id);
            const o = outcome.beds.get(b.id);
            const partOfTaken = o?.kind === 'queen_part' || o?.kind === 'king_part';
            return (
              <span
                key={b.id}
                data-bed-id={b.id}
                data-occupied={occ ? true : undefined}
                className={`inline-flex flex-col rounded-sm border px-1.5 py-0.5 leading-tight ${
                  occ ? 'border-brand-btn bg-brand-btn text-brand-btn-text'
                    : partOfTaken ? 'border-dashed border-brand-btn text-brand-btn'
                    : b.isExtra ? 'border-dashed border-warning text-foreground'
                    : 'border-primary/30 bg-primary/10 text-primary'
                }`}
              >
                <span className="font-medium">{b.code ? `${b.code}-${b.label}` : b.label}</span>
                <span className={`text-[10px] ${occ || partOfTaken ? '' : 'text-muted-foreground'}`}>
                  {typeText(b.bedType, o)}{b.isExtra ? ` · ${t.bedExtra}` : ''}
                </span>
                {occ && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); onGuestClick?.(occ.guest); }}
                    className="text-left text-[11px] font-semibold underline decoration-dotted underline-offset-2">
                    {occ.guest.name}
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {pairs.length > 0 && (
        <div className="flex flex-wrap gap-x-3 gap-y-0.5">
          {pairs.map((p) => {
            const push = outcome.pairs.find((x) => x.pairId === p.id)?.push;
            return (
              <span key={p.id} className="inline-flex items-center gap-1">
                <span className="text-muted-foreground">{p.kind === 'queen_shared' ? t.queenShared : t.splitKing}</span>
                <span className="font-mono">{code(p.bedA)}+{code(p.bedB)}</span>
                {/* Tells staff to set up the king: now (retreat started, partner bed free) or only if it stays free */}
                {push === 'now' && <span className="rounded-sm bg-status-warning px-1 font-medium text-status-warning">{t.pushTogetherNow}</span>}
                {push === 'if_free' && <span className="rounded-sm border border-dashed border-border px-1 text-muted-foreground">{t.pushTogetherIfFree}</span>}
              </span>
            );
          })}
        </div>
      )}

      {room.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {room.tags.map((tag) => (
            <span key={tag} className="rounded-full border px-1.5 text-[10px] text-muted-foreground">{tag}</span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Queen Shared pairs as [first, second]; diagrams draw the pair as one queen (its first bed). */
export function queenPairsOf(room: RoomData): Array<[string, string]> {
  return (room.pairs ?? []).filter((p) => p.kind === 'queen_shared').map((p) => [p.bedA, p.bedB] as [string, string]);
}

/**
 * Diagram occupancy. A Queen Shared pair is drawn as one queen (its first bed): one guest = the
 * whole queen with their name; two guests (a Queen Double) = the queen split down the middle with
 * each name on its own side (first bed = left half), so everyone can see where they sleep
 * (Geoff, 2026-Dec-09). A King Double is two real beds, so each name already sits on its own bed.
 */
export function diagramOccupancy(room: RoomData, occupants: Occupant[] | undefined) {
  const qp = queenPairsOf(room);
  const map = new Map<string, { names: string[]; halves: [string, string] }>();
  for (const o of occupants ?? []) {
    const pair = qp.find(([a, b]) => a === o.bedId || b === o.bedId);
    const id = pair?.[0] ?? o.bedId;
    const e = map.get(id) ?? { names: [], halves: ['', ''] as [string, string] };
    e.names.push(o.guest.name);
    if (pair) e.halves[pair[0] === o.bedId ? 0 : 1] = o.guest.name;
    map.set(id, e);
  }
  return [...map].map(([bedId, e]) => ({
    bedId, guestName: e.names.join(' + '),
    halves: e.halves[0] && e.halves[1] ? e.halves : undefined,
  }));
}
