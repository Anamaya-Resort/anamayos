import { PRICE_UNIT_TEXT } from './config';
import type { Experience } from './types';

export { featured, firstVideo, photos, youtubeId } from '@/modules/presentation/media';

export const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

/** "/ person" after a single price, or '' when the unit has no wording. */
export const unitText = (e: Pick<Experience, 'priceUnit'>) => {
  const u = e.priceUnit ? PRICE_UNIT_TEXT[e.priceUnit] : null;
  return u ? `/ ${u}` : '';
};

/** "~2.5 hours", "1 hour", "45 min". */
export function lengthText(minutes: number | null): string | null {
  if (!minutes) return null;
  if (minutes < 60) return `${minutes} min`;
  const h = minutes / 60;
  if (Number.isInteger(h)) return `${h} hour${h > 1 ? 's' : ''}`;
  return `~${Math.round(h * 2) / 2} hours`;
}
