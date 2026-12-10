import type { WebFields } from '@/modules/experiences';
import type { SectionSlug } from './config';

export type Ownership = 'house' | 'consignment';

/** Receptionist commission: % of what Anamaya keeps, or a fixed amount per unit. */
export interface Commission {
  percent: number | null;
  fixed: number | null;
}

/** A way to buy the item (product_variants): what the Sales App offers and the website card lists. */
export interface AdminVariant {
  id: string | null;
  name: string;
  price: number;
}

export interface AdminOption {
  id: string;
  name: string;
}

export interface AdminItem {
  /** Product id. */
  id: string;
  /** Spa only: the service_catalog row the Sales App books from. */
  serviceId: string | null;
  name: string;
  sku: string | null;
  price: number | null;
  /** Gift shop: what we pay. Tours / transport: the provider's price. Spa: therapist share. */
  cost: number | null;
  /** Spa: treatment length. Other sections: length shown on the website card. */
  minutes: number | null;
  ownership: Ownership | null;
  supplierId: string | null;
  categoryId: string | null;
  isActive: boolean;
  /** This item's own receptionist commission; null = the section's. */
  commission: Commission | null;
  /** Seven Suite sales history, all imported periods. */
  soldQty: number;
  soldGross: number;
  /** Website card fields (not for the gift shop). */
  web: WebFields | null;
  /** Active price options (not spa: spa lengths are separate treatments). */
  variants: AdminVariant[];
}

export interface ItemAdminData {
  section: SectionSlug;
  items: AdminItem[];
  suppliers: AdminOption[];
  categories: AdminOption[];
  sectionCommission: Commission | null;
}

export interface AdminItemInput {
  id: string | null;
  name: string;
  sku: string | null;
  price: number | null;
  cost: number | null;
  minutes: number | null;
  ownership: Ownership | null;
  supplierId: string | null;
  categoryId: string | null;
  isActive: boolean;
  commission: Commission | null;
  web: Omit<WebFields, 'code'> | null;
  variants: AdminVariant[];
}
