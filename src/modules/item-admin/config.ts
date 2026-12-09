import type { DeskTile } from '@/modules/desk';

interface SectionConfig {
  /** Sales App tile these items appear on. */
  tile: DeskTile;
  /** Supplier list: suppliers with this kind; null = any supplier except gift shop makers; false = no supplier field. */
  supplierKind: string | null | false;
  /** Anamaya stock vs consignment (gift shop only). */
  ownership: boolean;
  /** Receptionist commission applies (Geoff: none on gift shop or restaurant). */
  commission: boolean;
}

/**
 * Incidentals admin sections, in Sales App order. Keyed by URL slug
 * (/dashboard/incidentals/<slug>). Items edited here are what the Sales App sells.
 */
export const ITEM_SECTIONS = {
  restaurant: { tile: 'snacks', supplierKind: false, ownership: false, commission: false },
  giftshop: { tile: 'shop', supplierKind: 'gift_shop', ownership: true, commission: false },
  transportation: { tile: 'transport', supplierKind: 'transport', ownership: false, commission: true },
  spa: { tile: 'spa', supplierKind: false, ownership: false, commission: true },
  tours: { tile: 'excursions', supplierKind: 'excursions', ownership: false, commission: true },
  activities: { tile: 'activities', supplierKind: null, ownership: false, commission: true },
} as const satisfies Record<string, SectionConfig>;

export type SectionSlug = keyof typeof ITEM_SECTIONS;
export const isSectionSlug = (s: string): s is SectionSlug => s in ITEM_SECTIONS;
