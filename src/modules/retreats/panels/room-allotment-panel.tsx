'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, ChevronDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { LayoutViewer } from '@/modules/room-builder';
// Direct imports: the rooms barrel also exports server-only data loaders
import { queenPairsOf } from '@/modules/rooms/room-facts';
import type { RoomData } from '@/modules/rooms/types';
import { defaultRoomGroup, type RetreatClass } from '../retreat-class';
import { getDictionary } from '@/i18n';
import { useAuth } from '@/modules/auth/auth-provider';

/**
 * Rooms Allotment (Geoff, 2026-Dec-08): every room as a card with its diagram, in one section per retreat
 * running on these dates (this one + up to 3 overlapping). This retreat is always on top, the others below it
 * (Upper-room retreats before Lower). The Rooms dropdown sets this retreat to the whole resort, the Upper
 * or the Lower rooms in one go; moving single cards after that makes it Custom.
 * Drag a card (or use its move menu on a phone) to give the room to another retreat.
 * Diagrams show booked beds in terra cotta, never guest names.
 * A retreat with nothing saved shows its class default (Private = all rooms, Independent = Lower,
 * Special / In-House = Upper) until the first change, which saves it.
 */
interface RetreatInfo { id: string; name: string; startDate: string | null; endDate: string | null; leader: string | null; klass: RetreatClass }
interface Payload { retreats: RetreatInfo[]; rooms: RoomData[]; allotments: Array<{ retreatId: string; roomId: string }>; booked: Record<string, string[]> }

const OPEN = '__open__';

export function RoomAllotmentPanel({ retreatId }: { retreatId: string }) {
  const { locale } = useAuth();
  const t = getDictionary(locale).retreatAllotment;
  const [data, setData] = useState<Payload | null>(null);
  const [holder, setHolder] = useState<Map<string, string>>(new Map()); // roomId → retreatId (absent = open)
  const [savedMine, setSavedMine] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dragRoom, setDragRoom] = useState<string | null>(null);
  const [overSection, setOverSection] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/retreats/${retreatId}/allotment`);
    if (!res.ok) { setFailed(true); return; }
    const p = (await res.json()) as Payload;
    const map = new Map(p.allotments.map((a) => [a.roomId, a.retreatId]));
    const mineSaved = p.allotments.some((a) => a.retreatId === retreatId);
    if (!mineSaved) {
      // Class default for this retreat, leaving rooms other retreats already hold
      const me = p.retreats.find((r) => r.id === retreatId);
      const group = me ? defaultRoomGroup(me.klass) : 'upper';
      for (const room of p.rooms) {
        if (map.has(room.id)) continue;
        if (group === 'all' || room.roomGroup === group) map.set(room.id, retreatId);
      }
    }
    setSavedMine(mineSaved);
    setHolder(map);
    setData(p);
  }, [retreatId]);
  // Data fetch on mount: state is set after the request resolves, not synchronously
  useEffect(() => { void load(); }, [load]); // eslint-disable-line react-hooks/set-state-in-effect

  // Sections: retreats ordered Upper-heavy first, then Lower; open rooms last
  const sections = useMemo(() => {
    if (!data) return [];
    const roomsOf = (rid: string) => data.rooms.filter((r) => (holder.get(r.id) ?? OPEN) === rid);
    const upperShare = (rid: string) => {
      const list = roomsOf(rid);
      return list.length ? list.filter((r) => r.roomGroup === 'upper').length / list.length : 0.5;
    };
    const me = data.retreats.filter((r) => r.id === retreatId);
    const others = data.retreats.filter((r) => r.id !== retreatId).sort((a, b) => upperShare(b.id) - upperShare(a.id));
    const retreats = [...me, ...others];
    return [
      ...retreats.map((r) => ({ id: r.id, retreat: r as RetreatInfo | null, rooms: roomsOf(r.id) })),
      { id: OPEN, retreat: null, rooms: roomsOf(OPEN) },
    ];
  }, [data, holder, retreatId]);

  async function move(roomId: string, to: string) {
    if (!data || (holder.get(roomId) ?? OPEN) === to) return;
    const from = holder.get(roomId) ?? OPEN;
    const next = new Map(holder);
    if (to === OPEN) next.delete(roomId); else next.set(roomId, to);
    setHolder(next);
    // Save every retreat whose rooms changed (and this retreat's default the first time)
    const touched = new Set([from, to].filter((x) => x !== OPEN));
    if (!savedMine) touched.add(retreatId);
    await saveSets(next, touched);
  }

  /** Give this retreat exactly one standard set of rooms; rooms it had outside the set become Not allotted. */
  async function applyPlan(plan: 'whole' | 'upper' | 'lower') {
    if (!data) return;
    const next = new Map(holder);
    const touched = new Set([retreatId]);
    for (const room of data.rooms) {
      const want = plan === 'whole' || room.roomGroup === plan;
      const cur = next.get(room.id);
      if (want) {
        if (cur && cur !== retreatId) touched.add(cur);
        next.set(room.id, retreatId);
      } else if (cur === retreatId) next.delete(room.id);
    }
    setHolder(next);
    await saveSets(next, touched);
  }

  async function saveSets(next: Map<string, string>, touched: Set<string>) {
    if (!data) return;
    const prev = holder;
    const sets = [...touched].map((rid) => ({ retreatId: rid, roomIds: data.rooms.filter((r) => next.get(r.id) === rid).map((r) => r.id) }));
    setSaving(true); setFailed(false);
    const res = await fetch(`/api/admin/retreats/${retreatId}/allotment`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sets }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) { setFailed(true); setHolder(prev); return; }
    setSavedMine(true);
  }

  async function keepDefault() {
    if (!data) return;
    setSaving(true); setFailed(false);
    const roomIds = data.rooms.filter((r) => holder.get(r.id) === retreatId).map((r) => r.id);
    const res = await fetch(`/api/admin/retreats/${retreatId}/allotment`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sets: [{ retreatId, roomIds }] }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) setSavedMine(true); else setFailed(true);
  }

  if (!data) {
    return failed
      ? <p className="text-sm text-destructive">{t.loadFailed}</p>
      : <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{t.loading}</p>;
  }

  const groupLabel = (rooms: RoomData[]) => {
    if (rooms.length === 0) return '';
    if (rooms.length === data.rooms.length) return t.wholeResort;
    const up = rooms.filter((r) => r.roomGroup === 'upper').length;
    return up === rooms.length ? t.upper : up === 0 ? t.lower : t.mixed;
  };

  const mine = data.rooms.filter((r) => holder.get(r.id) === retreatId);
  const exactly = (list: RoomData[]) => list.length === mine.length && list.every((r) => holder.get(r.id) === retreatId);
  const plan = exactly(data.rooms) ? 'whole' : exactly(data.rooms.filter((r) => r.roomGroup === 'upper')) ? 'upper'
    : exactly(data.rooms.filter((r) => r.roomGroup === 'lower')) ? 'lower' : 'custom';
  const myName = data.retreats.find((r) => r.id === retreatId)?.name ?? '';
  const thisLabel = t.thisRetreat.replace('{name}', myName);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="text-sm font-medium text-foreground">{t.planLabel}</span>
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-sm text-foreground hover:bg-muted" disabled={saving}>
            {t[`plan_${plan}`]}<ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {(['whole', 'upper', 'lower'] as const).map((p) => (
              <DropdownMenuItem key={p} onClick={() => void applyPlan(p)}>{t[`plan_${p}`]}</DropdownMenuItem>
            ))}
            <DropdownMenuItem disabled>{t.plan_custom}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <span className="flex-1" />
        {saving && <span className="flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />{t.saving}</span>}
        {failed && <span className="text-destructive">{t.saveFailed}</span>}
        {!savedMine && (
          <>
            <span className="rounded-full border border-warning px-2 py-0.5 text-warning">{t.defaultNotSaved}</span>
            <Button size="sm" variant="outline" onClick={keepDefault} disabled={saving}>{t.keepDefault}</Button>
          </>
        )}
      </div>

      {sections.map((s) => (
        <section key={s.id}
          onDragOver={(e) => { if (dragRoom) { e.preventDefault(); setOverSection(s.id); } }}
          onDragLeave={() => setOverSection((o) => (o === s.id ? null : o))}
          onDrop={(e) => { e.preventDefault(); setOverSection(null); if (dragRoom) void move(dragRoom, s.id); setDragRoom(null); }}
          className={`rounded-lg border p-3 transition-colors ${overSection === s.id ? 'border-primary bg-primary/5' : s.retreat?.id === retreatId ? 'border-brand-btn/50' : 'border-border'} ${s.retreat ? '' : 'border-dashed'}`}>
          <header className="mb-2 flex flex-wrap items-baseline gap-x-2">
            <h3 className="text-sm font-semibold">
              {s.retreat ? (s.retreat.id === retreatId ? thisLabel : s.retreat.name) : t.openRooms}
            </h3>
            {s.retreat && <span className="rounded-full bg-muted px-2 text-[11px] text-muted-foreground">{t[`class_${s.retreat.klass}`]}</span>}
            {s.retreat?.leader && s.retreat.id !== retreatId && <span className="text-xs text-muted-foreground">{s.retreat.leader}</span>}
            <span className="text-xs text-muted-foreground">{groupLabel(s.rooms)}{s.rooms.length ? ` · ${t.roomsCount.replace('{n}', String(s.rooms.length))}` : ''}</span>
          </header>
          {s.rooms.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">{t.dropHere}</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {s.rooms.map((room) => (
                <AllotmentCard key={room.id} room={room} booked={data.booked[room.id] ?? []}
                  holderRetreat={s.retreat && s.retreat.id !== retreatId ? s.retreat : null}
                  targets={sections.filter((x) => x.id !== s.id).map((x) => ({ id: x.id, label: x.retreat ? (x.retreat.id === retreatId ? thisLabel : x.retreat.name) : t.openRooms }))}
                  moveLabel={t.moveTo}
                  countLabel={(b, k) => (k ? t.bedsBooked.replace('{b}', String(b)).replace('{k}', String(k)) : t.bedsOnly.replace('{b}', String(b)))}
                  dragging={dragRoom === room.id}
                  onDragStart={() => setDragRoom(room.id)}
                  onDragEnd={() => { setDragRoom(null); setOverSection(null); }}
                  onMove={(to) => void move(room.id, to)} />
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

function AllotmentCard({ room, booked, holderRetreat, targets, moveLabel, countLabel, dragging, onDragStart, onDragEnd, onMove }: {
  room: RoomData;
  booked: string[];
  holderRetreat: RetreatInfo | null;
  targets: Array<{ id: string; label: string }>;
  moveLabel: string;
  countLabel: (beds: number, booked: number) => string;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onMove: (to: string) => void;
}) {
  const qp = queenPairsOf(room);
  const occupancy = [...new Set(booked.map((b) => qp.find(([, second]) => second === b)?.[0] ?? b))].map((bedId) => ({ bedId }));
  const hasLayout = !!room.layoutJson && ((room.layoutJson.shapes?.length ?? 0) > 0 || (room.layoutJson.beds?.length ?? 0) > 0);
  const beds = room.beds.filter((b) => !b.isExtra).length;
  return (
    <div draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', room.id); onDragStart(); }}
      onDragEnd={onDragEnd}
      data-room-id={room.id}
      className={`flex cursor-grab flex-col rounded-md border bg-card p-2 active:cursor-grabbing ${dragging ? 'opacity-40' : ''}`}>
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{room.name}</p>
          <p className="text-[11px] text-muted-foreground">{countLabel(beds, new Set(booked).size)}</p>
          {holderRetreat && (
            <>
              <p className="truncate text-[11px] font-medium text-brand-btn">{holderRetreat.name}</p>
              {holderRetreat.leader && <p className="truncate text-[11px] text-muted-foreground">{holderRetreat.leader}</p>}
            </>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={moveLabel} className="rounded p-1 text-muted-foreground hover:bg-muted">
            <ArrowRightLeft className="h-3.5 w-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {targets.map((x) => <DropdownMenuItem key={x.id} onClick={() => onMove(x.id)}>{moveLabel} {x.label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="mt-1 flex h-28 items-center justify-center overflow-hidden rounded">
        {hasLayout ? (
          <LayoutViewer layoutJson={room.layoutJson!} unit="meters"
            beds={room.beds.map((b) => ({ id: b.id, label: b.label, bedType: b.bedType, capacity: b.capacity, code: b.code }))}
            queenPairs={qp} occupancy={occupancy} occupiedTone="brand" textless
            minHeight={112} maxHeight={112} />
        ) : room.layoutThumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={room.layoutThumbnail} alt={room.name} className="max-h-full max-w-full object-contain" />
        ) : null}
      </div>
    </div>
  );
}
