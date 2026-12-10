import type { ExperienceSection } from './config';

export type MediaType = 'image' | 'video' | 'youtube';
export interface MediaItem {
  type: MediaType;
  /** Image / video file URL, or the YouTube link. */
  url: string;
}
export type MediaMode = 'image' | 'slideshow' | 'video';

export interface PriceTier {
  label: string;
  price: number;
  /** Small text after the price, e.g. "$90 each". */
  note?: string | null;
}

/** The website fields of an Incidentals item (edited on its Website tab). */
export interface WebFields {
  code: string | null;
  label: string | null;
  note: string | null;
  short: string | null;
  description: string | null;
  schedule: string | null;
  includes: string | null;
  meetingPoint: string | null;
  whatToBring: string | null;
  priceUnit: string | null;
  priceTiers: PriceTier[];
  media: MediaItem[];
  mediaMode: MediaMode;
}

/** One experience as the public card sees it: never costs, suppliers or internal notes. */
export interface Experience extends Omit<WebFields, 'code'> {
  code: string;
  section: ExperienceSection;
  name: string;
  price: number | null;
  minutes: number | null;
}
