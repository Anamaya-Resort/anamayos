import { PRICE_UNIT_TEXT } from './config';
import type { Experience, MediaItem } from './types';

/** YouTube video id from any normal YouTube link (watch, youtu.be, shorts, embed), else null. */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export const photos = (media: MediaItem[]) => media.filter((m) => m.type === 'image');
/** The featured photo: the first photo in the list. */
export const featured = (media: MediaItem[]) => photos(media)[0]?.url ?? null;
export const firstVideo = (media: MediaItem[]) => media.find((m) => m.type === 'video' || m.type === 'youtube') ?? null;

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
