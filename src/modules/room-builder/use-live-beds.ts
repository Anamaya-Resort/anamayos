'use client';

import { useCallback, useEffect } from 'react';
import type { RoomBed } from './room-builder-shell';
import type { LayoutBedPlacement } from './types';

/** Channel the Rooms list posts on after any bed change, so open diagrams refresh at once. */
export const BEDS_CHANNEL = 'room-beds-changed';

/** Tell open layout editors that a room's beds changed (call after a successful save). */
export function announceBedsChanged(roomId: string) {
  if (typeof BroadcastChannel === 'undefined') return;
  try {
    const ch = new BroadcastChannel(BEDS_CHANNEL);
    ch.postMessage({ roomId });
    ch.close();
  } catch { /* non-fatal */ }
}

const POLL_MS = 5000;

const same = (a: RoomBed, b: RoomBed) =>
  a.label === b.label && a.bedType === b.bedType && (a.code ?? null) === (b.code ?? null)
  && (a.splitKingWith ?? null) === (b.splitKingWith ?? null) && (a.queenWith ?? null) === (b.queenWith ?? null)
  && a.capacity === b.capacity && a.widthM === b.widthM && a.lengthM === b.lengthM;

interface Args<S extends { beds: RoomBed[]; bedPlacements: LayoutBedPlacement[] }> {
  roomId: string;
  stateRef: React.RefObject<S>;
  setState: React.Dispatch<React.SetStateAction<S>>;
  savedBedsRef: React.RefObject<RoomBed[]>;
  setSavedSnapshot: React.Dispatch<React.SetStateAction<string>>;
  isInternalUpdateRef: React.RefObject<boolean>;
}

/**
 * Keeps the layout editor's beds in step with the database (Geoff, 2026-Dec-06): beds added,
 * deleted or changed on the Rooms list appear in an open diagram straight away (instant in the
 * same browser via BroadcastChannel; otherwise within 5 seconds, and on returning to the tab).
 * Beds edited here but not yet saved keep their local edits; a bed deleted elsewhere also
 * leaves the diagram.
 */
export function useLiveBeds<S extends { beds: RoomBed[]; bedPlacements: LayoutBedPlacement[] }>({
  roomId, stateRef, setState, savedBedsRef, setSavedSnapshot, isInternalUpdateRef,
}: Args<S>) {
  const refresh = useCallback(async () => {
    let server: RoomBed[];
    try {
      const res = await fetch(`/api/admin/rooms/${roomId}/beds`, { cache: 'no-store' });
      if (!res.ok) return;
      server = ((await res.json()) as { beds: RoomBed[] }).beds;
    } catch { return; }

    const current = stateRef.current;
    if (!current) return;
    const saved = savedBedsRef.current ?? [];
    const savedById = new Map(saved.map((b) => [b.id, b]));
    const localById = new Map(current.beds.map((b) => [b.id, b]));
    const serverIds = new Set(server.map((b) => b.id));

    // Server order and values, except beds with unsaved local edits; keep unsaved new beds.
    // A bed removed here but not saved yet stays removed.
    const removedHere = (id: string) => savedById.has(id) && !localById.has(id);
    const merged: RoomBed[] = server.filter((sb) => !removedHere(sb.id)).map((sb) => {
      const local = localById.get(sb.id);
      const base = savedById.get(sb.id);
      const locallyEdited = local && base && !same(local, base);
      return locallyEdited ? { ...local, code: sb.code ?? null, splitKingWith: sb.splitKingWith ?? null, queenWith: sb.queenWith ?? null } : sb;
    });
    for (const b of current.beds) if (!serverIds.has(b.id) && !savedById.has(b.id)) merged.push(b);

    const bedsChanged = merged.length !== current.beds.length || merged.some((b, i) => current.beds[i]?.id !== b.id || !same(b, current.beds[i]));
    const placements = current.bedPlacements.filter((p) => merged.some((b) => b.id === p.bedId));
    const placementsChanged = placements.length !== current.bedPlacements.length;
    // The database is the new "last saved" list; beds removed here are still in it, so Save deletes them.
    savedBedsRef.current = server;
    if (!bedsChanged && !placementsChanged) return;

    isInternalUpdateRef.current = true; // not an undo step
    setState((prev) => ({ ...prev, beds: merged, bedPlacements: placements }));
    // Bed edits made elsewhere are already saved, so they don't count as unsaved changes here.
    if (!placementsChanged) {
      setSavedSnapshot((snap) => {
        try { return JSON.stringify({ ...JSON.parse(snap), beds: merged }); } catch { return snap; }
      });
    }
  }, [roomId, stateRef, setState, savedBedsRef, setSavedSnapshot, isInternalUpdateRef]);

  useEffect(() => {
    const timer = window.setInterval(refresh, POLL_MS);
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    let ch: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(BEDS_CHANNEL);
      ch.onmessage = (e: MessageEvent<{ roomId?: string }>) => { if (!e.data?.roomId || e.data.roomId === roomId) void refresh(); };
    }
    return () => { window.clearInterval(timer); window.removeEventListener('focus', onFocus); ch?.close(); };
  }, [refresh, roomId]);
}
