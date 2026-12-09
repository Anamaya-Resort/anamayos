/**
 * Booking code: one readable string that says what was bought, sent to WeTravel as
 * the payment link's trip_id AND at the end of its title, so a payment can be traced
 * back to the retreat, room, party and plan even without our own records.
 *
 *   AN-261212-YOG-BALI-2-F-K7QD
 *   |  |      |   |    | | └ random, makes it unique
 *   |  |      |   |    | └ plan: F full, D deposit, P parts
 *   |  |      |   |    └ guests: 1, 2, 3, or C (couple)
 *   |  |      |   └ room: first word of the room name, up to 6 letters
 *   |  |      └ retreat look: TYPE_CODES in src/config/booking.ts
 *   |  └ retreat start date, YYMMDD
 *   └ Anamaya
 */
import { TYPE_CODES, type BookingType } from '@/config/booking';
import type { Party, Plan } from './pricing';

const PLAN_CODE: Record<Plan, string> = { full: 'F', deposit: 'D', parts: 'P' };
// No 0/O or 1/I, so the code can be read over the phone.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function bookingCode(p: { start: string; type: BookingType; room: string; party: Party; plan: Plan }): string {
  const date = p.start.slice(2, 10).replace(/-/g, '');
  const room = (p.room.split(/[\s,]/)[0] ?? 'ROOM').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6) || 'ROOM';
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ALPHABET[b % ALPHABET.length]).join('');
  return ['AN', date, TYPE_CODES[p.type], room, p.party === 'couple' ? 'C' : p.party, PLAN_CODE[p.plan], rnd].join('-');
}

/** Read a code back into its parts (null if it is not one of ours). */
export function parseBookingCode(code: string) {
  const m = /^AN-(\d{6})-([A-Z]{2,3})-([A-Z]{1,6})-([123C])-([FDP])-([A-Z2-9]{4})$/.exec(code.trim().toUpperCase());
  if (!m) return null;
  const type = (Object.entries(TYPE_CODES).find(([, c]) => c === m[2])?.[0] ?? null) as BookingType | null;
  const plan = (Object.entries(PLAN_CODE).find(([, c]) => c === m[5])?.[0] ?? null) as Plan | null;
  return { start: `20${m[1].slice(0, 2)}-${m[1].slice(2, 4)}-${m[1].slice(4, 6)}`, type, room: m[3], party: m[4] === 'C' ? 'couple' : m[4], plan, id: m[6] };
}
