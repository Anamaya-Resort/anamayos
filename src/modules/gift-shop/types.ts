export type Ownership = 'house' | 'consignment';

export interface GiftMaker {
  id: string;
  name: string;
  /** Maker's share of the price (%) when an item has no cost of its own. */
  consignmentPercent: number | null;
}

export interface GiftItem {
  id: string;
  name: string;
  sku: string | null;
  price: number | null;
  /** What Anamaya pays per unit (stock cost, or what the maker gets). */
  cost: number | null;
  ownership: Ownership | null;
  makerId: string | null;
  isActive: boolean;
  /** Seven Suite sales history, all imported periods. */
  soldQty: number;
  soldGross: number;
}

export interface GiftShopData {
  items: GiftItem[];
  makers: GiftMaker[];
}
