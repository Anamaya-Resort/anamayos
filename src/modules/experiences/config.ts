import type { SectionSlug } from '@/modules/item-admin';

/**
 * Website experiences: Incidentals items shown as cards on anamaya.com or anywhere else.
 * Each item gets a short code, prefix by section + number (TO-03), so Geoff can say
 * "put TO-03 and AC-02 on the yoga page". Codes never change once given.
 */
export const EXPERIENCE_CODE_PREFIX: Record<Exclude<SectionSlug, 'giftshop'>, string> = {
  restaurant: 'RE',
  transportation: 'TR',
  spa: 'SP',
  tours: 'TO',
  activities: 'AC',
};

export type ExperienceSection = keyof typeof EXPERIENCE_CODE_PREFIX;
export const EXPERIENCE_SECTIONS = Object.keys(EXPERIENCE_CODE_PREFIX) as ExperienceSection[];
export const isExperienceSection = (s: string): s is ExperienceSection => s in EXPERIENCE_CODE_PREFIX;

/** Card tag when an item has none of its own (public cards are English, like the website). */
export const SECTION_TAG: Record<ExperienceSection, string> = {
  restaurant: 'Restaurant',
  transportation: 'Transportation',
  spa: 'Spa',
  tours: 'Tour',
  activities: 'At Anamaya',
};

/** "$90 / person": wording after the price, by products.price_unit. */
export const PRICE_UNIT_TEXT: Record<string, string> = {
  person: 'person',
  group: 'group',
  boat: 'boat',
  vehicle: 'vehicle',
  item: 'each',
  class: 'class',
};

/** Slideshow timing on the card (ms). */
export const SLIDE_EVERY_MS = 4500;

/** Biggest video file staff can upload for a card. */
export const MAX_VIDEO_MB = 200;

/** Words on the public card (the website is English). */
export const CARD_TEXT = {
  askUs: 'Ask us',
  free: 'Free',
  moreDetails: 'More details',
  lessDetails: 'Fewer details',
  length: 'Length',
  schedule: 'When',
  includes: 'Includes',
  meetingPoint: 'Meeting point',
  whatToBring: 'Bring',
  previous: 'Previous photo',
  next: 'Next photo',
} as const;
