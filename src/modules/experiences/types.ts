import type { ExperienceSection } from './config';

export type MediaType = 'image' | 'video' | 'youtube';
export interface MediaItem {
  type: MediaType;
  /** Image / video file URL, or the YouTube link. */
  url: string;
}
export type MediaMode = 'image' | 'slideshow' | 'video';

/** One way to buy it, e.g. "Private lesson $120". Products: their active product_variants (what the Sales App sells). Spa: each length of the treatment. */
export interface PriceOption {
  label: string;
  price: number;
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
  media: MediaItem[];
  mediaMode: MediaMode;
}

/** One experience as the public card sees it: never costs, suppliers or internal notes. */
export interface Experience extends Omit<WebFields, 'code'> {
  code: string;
  section: ExperienceSection;
  name: string;
  /** null = no set price: the card says "Ask us" (no price, open price or price on request). */
  price: number | null;
  priceOptions: PriceOption[];
  minutes: number | null;
}
