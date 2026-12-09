import { describe, it, expect } from 'vitest';
import { placesOf, bedSummary } from '@/modules/rooms/places';
import { roomOptions, ratesFor, type RoomShape, type Option } from './pricing';

/**
 * Queens are one bed (Geoff, 2026-Dec-09): sold as Queen Single (one guest, whole bed) or Queen
 * Double (two guests together), never as half. Room shapes mirror the live AnamayOS data.
 */
type Bed = { id: string; code: string | null; isExtra: boolean; label: string; bedType: string; capacity: number; widthM: number | null; lengthM: number | null };
const bed = (id: string, bedType: string, isExtra = false): Bed => ({ id, code: id, isExtra, label: id, bedType, capacity: 1, widthM: null, lengthM: null });
const queen = (a: string, b: string) => ({ id: `${a}${b}`, kind: 'queen_shared' as const, bedA: a, bedB: b });
const king = (a: string, b: string) => ({ id: `${a}${b}`, kind: 'split_king' as const, bedA: a, bedB: b });

const ROOMS = {
  Shiva: { beds: [bed('S1', 'queen_half'), bed('S2', 'queen_half')], pairs: [queen('S1', 'S2')] },
  Hanuman: { beds: [bed('H1', 'single_long'), bed('H2', 'single_long'), bed('H3', 'queen_half'), bed('H4', 'queen_half', true)], pairs: [king('H1', 'H2'), queen('H3', 'H4')] },
  Bali: { beds: [bed('B1', 'single_long'), bed('B2', 'single_long')], pairs: [king('B1', 'B2')] },
};
const rates = ratesFor('2027-02-06', 0);
function shape(name: keyof typeof ROOMS, takenBeds: string[] = []): RoomShape {
  const r = ROOMS[name], places = placesOf(r);
  return {
    id: name, name, beds: places.map((p) => ({ id: p.id, bedType: p.bedType })),
    occupied: new Set(places.filter((p) => p.bedIds.some((b) => takenBeds.includes(b))).map((p) => p.id)),
  };
}
const list = (o: Option) => ('unavailable' in o ? o.unavailable : o.choices.map((c) => `${c.category} ${c.total}`));

describe('queen beds', () => {
  it('a queen is one place, never two halves', () => {
    expect(placesOf(ROOMS.Shiva)).toHaveLength(1);
    expect(bedSummary(ROOMS.Shiva)).toBe('1 queen bed');
    expect(placesOf(ROOMS.Hanuman).map((p) => p.bedType)).toEqual(['single_long', 'single_long', 'queen']);
  });
  it('Shiva: Queen Single for one, Queen Double for two, nothing for three', () => {
    const o = roomOptions(shape('Shiva'), rates, true);
    expect(list(o['1'])).toEqual(['Queen Single 2295']);
    expect(list(o['2'])).toEqual(['Queen Double 3190']);
    expect(list(o['3'])).toBe('too_small');
    expect(list(o.couple)).toEqual(['Queen Double 3190']);
  });
  it('Shiva with one guest in either half is fully taken', () => {
    for (const half of ['S1', 'S2']) {
      const o = roomOptions(shape('Shiva', [half]), rates, true);
      expect(list(o['1'])).toBe('full');
      expect(list(o.couple)).toBe('hidden');
    }
  });
  it('Hanuman sells 3 places (2 singles + the whole queen); the Extra half is never sold', () => {
    const o = roomOptions(shape('Hanuman'), rates, true);
    expect(list(o['3'])).toEqual(['Triple 4635']);
    const one = roomOptions(shape('Hanuman', ['H3']), rates, true);
    expect(list(one['2'])).toEqual(['Triple 3090']); // the two singles left
    expect(list(one['3'])).toBe('full');
    const both = roomOptions(shape('Hanuman', ['H3', 'H4']), rates, true); // four friends, set by hand
    expect(list(both['1'])).toEqual(['Triple 1545']);
  });
  it('Bali (king split): King Single or King Double', () => {
    const o = roomOptions(shape('Bali'), rates, true);
    expect(list(o['1'])).toEqual(['King Single 2595']);
    expect(list(o['2'])).toEqual(['King Double 3790']);
    expect(bedSummary(ROOMS.Bali)).toBe('King or 2 singles');
  });
});
