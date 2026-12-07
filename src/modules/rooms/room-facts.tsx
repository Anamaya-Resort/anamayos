'use client';

import { occTypeLabel } from './bed-field-editors';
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
            return (
              <span
                key={b.id}
                data-bed-id={b.id}
                data-occupied={occ ? true : undefined}
                className={`inline-flex flex-col rounded-sm border px-1.5 py-0.5 leading-tight ${
                  occ ? 'border-brand-btn bg-brand-btn text-brand-btn-text'
                    : b.isExtra ? 'border-dashed border-warning text-foreground'
                    : 'border-primary/30 bg-primary/10 text-primary'
                }`}
              >
                <span className="font-medium">{b.code ? `${b.code}-${b.label}` : b.label}</span>
                <span className={`text-[10px] ${occ ? '' : 'text-muted-foreground'}`}>
                  {label(`bedType_${b.bedType}`) ?? b.bedType}{b.isExtra ? ` · ${t.bedExtra}` : ''}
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
          {pairs.map((p) => (
            <span key={p.id}>
              <span className="text-muted-foreground">{p.kind === 'queen_shared' ? t.queenShared : t.splitKing}</span>{' '}
              <span className="font-mono">{code(p.bedA)}+{code(p.bedB)}</span>
            </span>
          ))}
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

/** Diagram occupancy: a Queen Shared pair shows taken (first bed) if either half is taken. */
export function diagramOccupancy(room: RoomData, occupants: Occupant[] | undefined) {
  const qp = queenPairsOf(room);
  const map = new Map<string, string[]>();
  for (const o of occupants ?? []) {
    const id = qp.find(([, b]) => b === o.bedId)?.[0] ?? o.bedId;
    map.set(id, [...(map.get(id) ?? []), o.guest.name]);
  }
  return [...map].map(([bedId, names]) => ({ bedId, guestName: names.join(' + ') }));
}
