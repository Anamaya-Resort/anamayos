import type { ExperienceSection } from './config';

import type { PresentationMode, Slide, SlideType } from '@/modules/presentation';

/** Card photos/videos are a presentation (src/modules/presentation); these names are kept for existing code. */
export type MediaType = SlideType;
export type MediaItem = Slide;
export type MediaMode = PresentationMode;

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
