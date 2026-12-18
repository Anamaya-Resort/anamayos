/**
 * Payment codes. Every plan has one; it goes into the WeTravel payment link
 * (trip_id and the end of the title) and into reminder emails, so a payment can
 * be matched to exactly who paid, for what, which retreat, room and bed.
 *
 *   /booking2 bookings  AN-261212-YOG-BALI-2-F-K7QD   (src/lib/booking2/code.ts)
 *   Retreat Guru stays  AN-261212-RG-12345           (the RG registration id)
 *   Added by staff      AN-261212-SPC-K7QD           (kind: STY SPC MEL EXT SEC OTH)
 */
import type { PlanKind } from './types';

const KIND_CODE: Record<PlanKind, string> = {
  stay: 'STY', space_fee: 'SPC', meal_plan: 'MEL', extras: 'EXT', security_deposit: 'SEC', other: 'OTH',
};
// No 0/O or 1/I, so a code can be read out over the phone.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const ymd = (start: string | null) => (start ?? '').slice(2, 10).replace(/-/g, '') || '000000';
const random4 = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => ALPHABET[b % ALPHABET.length]).join('');

export const rgPlanCode = (start: string | null, rgId: number | string) => `AN-${ymd(start)}-RG-${rgId}`;
export const manualPlanCode = (start: string | null, kind: PlanKind) => `AN-${ymd(start)}-${KIND_CODE[kind]}-${random4()}`;

/** Every code-looking token in a text (a WeTravel title, trip id, PayPal note ...), upper-cased. */
export function codesIn(text: string | null | undefined): string[] {
  return Array.from((text ?? '').toUpperCase().matchAll(/\bAN-\d{6}(?:-[A-Z0-9]{1,8}){2,6}\b/g), (m) => m[0]);
}
