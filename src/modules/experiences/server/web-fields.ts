import 'server-only';
import type { MediaItem, MediaMode, PriceTier, WebFields } from '../types';
import { featured } from '../media';

/** products columns behind WebFields. */
export const WEB_COLUMNS = 'code, web_label, web_note, short_description, description, schedule, includes, meeting_point, what_to_bring, price_unit, price_tiers, media, media_mode';

type Row = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

export function rowToWeb(r: Row): WebFields {
  return {
    code: str(r.code), label: str(r.web_label), note: str(r.web_note), short: str(r.short_description),
    description: str(r.description), schedule: str(r.schedule), includes: str(r.includes),
    meetingPoint: str(r.meeting_point), whatToBring: str(r.what_to_bring), priceUnit: str(r.price_unit),
    priceTiers: arr<PriceTier>(r.price_tiers), media: arr<MediaItem>(r.media),
    mediaMode: (str(r.media_mode) as MediaMode | null) ?? 'image',
  };
}

/** Columns to save. The code is never written here (given once by nextCode). images.url mirrors the featured photo for older readers. */
export function webToRow(w: Omit<WebFields, 'code'>) {
  const photo = featured(w.media);
  return {
    web_label: w.label, web_note: w.note, short_description: w.short, description: w.description,
    schedule: w.schedule, includes: w.includes, meeting_point: w.meetingPoint, what_to_bring: w.whatToBring,
    price_unit: w.priceUnit, price_tiers: w.priceTiers, media: w.media, media_mode: w.mediaMode,
    images: photo ? { url: photo } : [],
  };
}
