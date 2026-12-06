/**
 * Queen Shared (Geoff, 2026-Dec-06): a queen is ONE physical bed, stored as two Queen Half beds
 * (two codes, e.g. S1 and S2) so it can be booked by one person or shared by a couple.
 * In every diagram the pair is drawn as a single queen: the first bed of the pair stands for
 * the whole queen (labelled "S1+S2"), and the second bed isn't drawn or placed on its own.
 * Split King pairs are different: two real beds, drawn and moved separately.
 */

interface BedLike { id: string; label: string; bedType: string; code?: string | null }

/** Merge Queen Shared pairs given as [firstBedId, secondBedId] into one queen each. */
export function mergeQueenPairs<B extends BedLike>(beds: B[], queenPairs: Array<[string, string]> | undefined): B[] {
  if (!queenPairs?.length) return beds;
  const second = new Map<string, string>(); // second bed id -> first
  const first = new Map<string, string>();  // first bed id -> second
  for (const [a, b] of queenPairs) { first.set(a, b); second.set(b, a); }
  return beds
    .filter((b) => !second.has(b.id))
    .map((b) => {
      const partnerId = first.get(b.id);
      if (!partnerId) return b;
      const partner = beds.find((x) => x.id === partnerId);
      const code = [b.code, partner?.code].filter(Boolean).join('+') || null;
      return { ...b, bedType: 'queen', code };
    });
}

/** Ids of the second beds of Queen Shared pairs (never placed on their own). */
export function queenSecondIds(queenPairs: Array<[string, string]> | undefined): Set<string> {
  return new Set((queenPairs ?? []).map(([, b]) => b));
}
