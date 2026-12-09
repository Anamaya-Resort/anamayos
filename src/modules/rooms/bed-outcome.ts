import type { RoomData, Occupant } from './types';

/**
 * What each bed really is for the guests in it (Geoff, 2026-Dec-08). The bed's own type is what
 * was booked and paid for; this is what the guest ends up sleeping in, and what staff set up.
 *
 * Queen Shared (two Queen Halves = one queen bed):
 *   both halves taken -> each guest has a Queen Half (two people share the queen)
 *   one half taken    -> that guest has the whole Queen; the other half is part of it
 * Split King (two Single Longs that can be pushed together):
 *   both taken        -> each guest keeps a Single Long
 *   one taken         -> booked a Single Long; if the partner bed is still free when the retreat
 *                        starts, staff push the two together and the guest gets a King.
 *                        Before the start date it is only a possibility ("King if X stays free").
 * Beds outside a pair keep their own type.
 */
export type BedOutcome =
  | { kind: 'own' }                                   // show the bed's own type
  | { kind: 'queen' }                                 // one guest, whole queen
  | { kind: 'queen_part'; ofCode: string }            // empty half of someone's queen
  | { kind: 'king' }                                  // upgraded: pushed together
  | { kind: 'king_if_free'; partnerCode: string }     // may become a king at the start date
  | { kind: 'king_part'; ofCode: string };            // empty bed pushed into someone's king

export interface PairOutcome { pairId: string; push: 'now' | 'if_free' | null }

/** Today's date in Costa Rica, YYYY-MM-DD. */
export function crToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Costa_Rica', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function bedOutcomes(room: RoomData, occupants: Occupant[] | undefined, today = crToday()): { beds: Map<string, BedOutcome>; pairs: PairOutcome[] } {
  const beds = new Map<string, BedOutcome>();
  const pairs: PairOutcome[] = [];
  if (!occupants?.length) return { beds, pairs };
  const occ = new Map(occupants.map((o) => [o.bedId, o]));
  const code = (id: string) => room.beds.find((b) => b.id === id)?.code ?? '?';

  for (const p of room.pairs ?? []) {
    const a = occ.get(p.bedA), b = occ.get(p.bedB);
    if ((a && b) || (!a && !b)) { pairs.push({ pairId: p.id, push: null }); continue; }  // both taken or both free: beds as booked
    const [takenId, freeId, guest] = a ? [p.bedA, p.bedB, a] : [p.bedB, p.bedA, b!];
    if (p.kind === 'queen_shared') {
      beds.set(takenId, { kind: 'queen' });
      beds.set(freeId, { kind: 'queen_part', ofCode: code(takenId) });
      pairs.push({ pairId: p.id, push: null });
    } else {
      const started = !!guest.guest.startDate && guest.guest.startDate <= today;
      if (started) {
        beds.set(takenId, { kind: 'king' });
        beds.set(freeId, { kind: 'king_part', ofCode: code(takenId) });
      } else {
        beds.set(takenId, { kind: 'king_if_free', partnerCode: code(freeId) });
      }
      pairs.push({ pairId: p.id, push: started ? 'now' : 'if_free' });
    }
  }
  return { beds, pairs };
}
