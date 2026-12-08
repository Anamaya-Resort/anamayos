'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useAuth } from '@/modules/auth';
import { announceBedsChanged } from '@/modules/room-builder';
import { RoomsMasterRow, type BedSave } from './rooms-master-row';

import type { RoomData } from './types';
import type { TranslationKeys } from '@/i18n/en';

interface Props {
  rooms: RoomData[];
  dict: TranslationKeys;
  /** Tells the page every change, so the room cards below show the same data */
  onRoomsChange?: (rooms: RoomData[]) => void;
}

type Bed = RoomData['beds'][number];

/**
 * Master list of every room (Geoff, 2026-Dec-03): grab handle to reorder,
 * half of the resort, name, regular and max occupancy, occupancy type,
 * each bed's name / type / code / Used-Extra on its own line, then tags.
 * "Edit beds" turns the bed columns into fields and adds Add / Delete bed.
 */
export function RoomsMasterTable({ rooms: initial, dict, onRoomsChange }: Props) {
  const t = dict.rooms;
  const { accessLevel } = useAuth();
  const canEdit = accessLevel >= 5;
  const [editing, setEditing] = useState(false);
  const [rooms, setRooms] = useState(initial);
  const [dragId, setDragId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<{ roomId: string; bed: Bed } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onRoomsChange?.(rooms); }, [rooms, onRoomsChange]);

  const saveBed: BedSave = async (roomId, bedId, field, value) => {
    try {
      const body = { bedId, [field]: value };
      const res = await fetch(`/api/admin/rooms/${roomId}/beds`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        // Keep the page's copy in step, so the normal view shows the new value after Done.
        const key = ({ label: 'label', bed_type: 'bedType', code: 'code', is_extra: 'isExtra' } as const)[field];
        const v = field === 'code' && typeof value === 'string' ? (value.trim().toUpperCase() || null) : value;
        const { pairKind } = (await res.json().catch(() => ({}))) as { pairKind?: { pairId: string; kind: 'split_king' | 'queen_shared' } | null };
        setRooms((rs) => rs.map((r) => (r.id !== roomId ? r : {
          ...r,
          beds: r.beds.map((b) => (b.id === bedId ? { ...b, [key]: v } : b)),
          pairs: pairKind ? (r.pairs ?? []).map((p) => (p.id === pairKind.pairId ? { ...p, kind: pairKind.kind } : p)) : r.pairs,
        })));
        announceBedsChanged(roomId); // open layout diagrams refresh
        return 'ok';
      }
      return res.status === 409 ? 'taken' : 'failed';
    } catch {
      return 'failed';
    }
  };

  const saveRoom = async (roomId: string, field: 'name' | 'regular_occupancy' | 'max_occupancy' | 'sheet_type', value: string) => {
    const v = field === 'regular_occupancy' || field === 'max_occupancy' ? Number(value) : value;
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: v }),
      });
      if (!res.ok) return 'failed' as const;
      const key = ({ name: 'name', regular_occupancy: 'regularOccupancy', max_occupancy: 'maxOccupancy', sheet_type: 'sheetType' } as const)[field];
      setRooms((rs) => rs.map((r) => (r.id === roomId ? { ...r, [key]: v } : r)));
      return 'ok' as const;
    } catch {
      return 'failed' as const;
    }
  };

  const addBed = async (roomId: string) => {
    // A unique starter name in this room ("New bed", "New bed 2"...), renamed afterwards.
    const names = new Set(rooms.find((r) => r.id === roomId)?.beds.map((b) => b.label));
    let label = t.newBed;
    for (let n = 2; names.has(label); n++) label = `${t.newBed} ${n}`;
    const res = await fetch(`/api/admin/rooms/${roomId}/beds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label, bed_type: 'single', capacity: 1, width_m: 1.0, length_m: 1.9 }),
    });
    if (!res.ok) return;
    const { bed } = (await res.json()) as { bed: { id: string; label: string; bed_type: string; capacity: number; width_m: number; length_m: number } };
    const added: Bed = { id: bed.id, code: null, isExtra: false, label: bed.label, bedType: bed.bed_type, capacity: bed.capacity, widthM: bed.width_m, lengthM: bed.length_m };
    setRooms((rs) => rs.map((r) => (r.id === roomId ? { ...r, beds: [...r.beds, added] } : r)));
    announceBedsChanged(roomId);
  };

  // Sharing pairs: add from typed codes (returns an error message, or null when added)
  const addPair = async (roomId: string, codes: string): Promise<string | null> => {
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}/pairs`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codes }),
      });
      const j = (await res.json()) as { pair?: { id: string; kind: 'split_king' | 'queen_shared'; bed_a: string; bed_b: string }; error?: string };
      if (!res.ok || !j.pair) {
        return j.error === 'need_two' ? t.pairNeedTwo : j.error === 'unknown_code' ? t.pairUnknownCode : j.error === 'already_paired' ? t.pairAlreadyPaired : t.saveFailed;
      }
      const p = { id: j.pair.id, kind: j.pair.kind, bedA: j.pair.bed_a, bedB: j.pair.bed_b };
      setRooms((rs) => rs.map((r) => (r.id === roomId ? { ...r, pairs: [...(r.pairs ?? []), p] } : r)));
      announceBedsChanged(roomId);
      return null;
    } catch {
      return t.saveFailed;
    }
  };
  const setPairKind = async (roomId: string, pairId: string, kind: 'split_king' | 'queen_shared') => {
    const res = await fetch(`/api/admin/rooms/${roomId}/pairs`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pairId, kind }),
    });
    if (!res.ok) return;
    setRooms((rs) => rs.map((r) => {
      if (r.id !== roomId) return r;
      const pair = (r.pairs ?? []).find((p) => p.id === pairId);
      const both = pair ? new Set([pair.bedA, pair.bedB]) : new Set<string>();
      return {
        ...r,
        pairs: (r.pairs ?? []).map((p) => (p.id === pairId ? { ...p, kind } : p)),
        beds: r.beds.map((b) => (!both.has(b.id) ? b
          : kind === 'queen_shared' ? { ...b, bedType: 'queen_half', capacity: 1, widthM: 0.76, lengthM: 2 }
          : b.bedType === 'queen_half' ? { ...b, bedType: 'single_long', capacity: 1, widthM: 1, lengthM: 2 } : b)),
      };
    }));
    announceBedsChanged(roomId);
  };
  const deletePair = async (roomId: string, pairId: string) => {
    const res = await fetch(`/api/admin/rooms/${roomId}/pairs?pairId=${pairId}`, { method: 'DELETE' });
    if (!res.ok) return;
    setRooms((rs) => rs.map((r) => (r.id === roomId ? { ...r, pairs: (r.pairs ?? []).filter((p) => p.id !== pairId) } : r)));
    announceBedsChanged(roomId);
  };

  const deleteBed = async () => {
    if (!toDelete) return;
    setBusy(true);
    const res = await fetch(`/api/admin/rooms/${toDelete.roomId}/beds?bedId=${toDelete.bed.id}`, { method: 'DELETE' });
    setBusy(false);
    if (res.ok) {
      setRooms((rs) => rs.map((r) => (r.id === toDelete.roomId ? { ...r, beds: r.beds.filter((b) => b.id !== toDelete.bed.id), pairs: (r.pairs ?? []).filter((p) => p.bedA !== toDelete.bed.id && p.bedB !== toDelete.bed.id) } : r)));
      announceBedsChanged(toDelete.roomId);
      setToDelete(null);
    }
  };

  // Drag to reorder: rows move live while dragging; the order is saved on drop.
  const moveOver = (overId: string) => {
    if (!dragId || dragId === overId) return;
    setRooms((rs) => {
      const from = rs.findIndex((r) => r.id === dragId);
      const to = rs.findIndex((r) => r.id === overId);
      if (from < 0 || to < 0) return rs;
      const next = [...rs];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };
  const saveOrder = async () => {
    setDragId(null);
    await fetch('/api/admin/rooms/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: rooms.map((r) => r.id) }),
    });
  };

  return (
    <Card>
      <CardContent className="pt-6">
        {canEdit && (
          <div className="mb-3 flex justify-end">
            <Button variant={editing ? 'default' : 'outline'} size="sm" onClick={() => setEditing(!editing)}>
              {editing ? t.doneEditing : t.editBeds}
            </Button>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left">
                {canEdit && <th rowSpan={2} className="w-6" />}
                <th rowSpan={2} className="w-28 pb-2 pr-4 pl-1 font-medium align-bottom">{t.listGroup}</th>
                <th rowSpan={2} className="w-32 pb-2 pr-4 font-medium align-bottom">{t.room}</th>
                <th colSpan={2} className="pr-4 font-medium text-center">{t.occupancy}</th>
                <th rowSpan={2} className="w-32 pb-2 pr-4 font-medium align-bottom">{t.occType}</th>
                <th rowSpan={2} className="w-32 pb-2 pr-4 font-medium align-bottom">{t.bedName}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedCode}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.bedType}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.sharing}</th>
                <th rowSpan={2} className="pb-2 pr-4 font-medium align-bottom">{t.usedExtra}</th>
                <th rowSpan={2} className="pb-2 pr-2 font-medium align-bottom">{t.tags}</th>
              </tr>
              <tr className="border-b text-left">
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.regular}</th>
                <th className="pb-2 pr-4 font-medium text-xs text-muted-foreground text-center">{t.max}</th>
              </tr>
            </thead>
            <tbody>
              {rooms.map((r) => (
                <RoomsMasterRow key={r.id} room={r} dict={dict} editing={editing} canDrag={canEdit}
                  dragging={dragId === r.id}
                  onDragStart={() => setDragId(r.id)} onDragOver={() => moveOver(r.id)} onDragEnd={saveOrder}
                  saveBed={saveBed} saveRoom={saveRoom}
                  onAddPair={(codes) => addPair(r.id, codes)} onDeletePair={(pid) => deletePair(r.id, pid)} onSetPairKind={(pid, k) => setPairKind(r.id, pid, k)} onAddBed={() => addBed(r.id)} onDeleteBed={(bed) => setToDelete({ roomId: r.id, bed })} />
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>

      <Dialog open={!!toDelete} onOpenChange={(open) => { if (!open) setToDelete(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>{t.deleteBedTitle}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            {toDelete && `${rooms.find((r) => r.id === toDelete.roomId)?.name ?? ''}: ${toDelete.bed.label}${toDelete.bed.code ? ` (${toDelete.bed.code})` : ''}. `}
            {t.deleteBedBody}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>{t.cancel}</Button>
            <Button variant="destructive" onClick={deleteBed} disabled={busy}>{t.deleteBed}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
