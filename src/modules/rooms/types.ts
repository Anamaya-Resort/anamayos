/** Room data for display and selection */
export interface RoomData {
  id: string;
  name: string;
  maxOccupancy: number;
  /** How many we normally book; maxOccupancy is the emergency/family limit. */
  regularOccupancy: number;
  isShared: boolean;
  ratePerNight: number | null;
  currency: string;
  roomGroup: string;
  category: string;
  description: string | null;
  longDescription: string | null;
  heroImage: string | null;
  galleryImages: string[];
  features: string[];
  /** Short tags for the master list (Ocean View, Bathtub, AC...). */
  tags: string[];
  /** Occupancy type: luxury_dorm, double, single_queen, single_king, double_queen, double_king or triple. */
  sheetType: string | null;
  beds: Array<{ id: string; code: string | null; isExtra: boolean; label: string; bedType: string; capacity: number; widthM: number | null; lengthM: number | null }>;
  /** Sharing pairs: two beds bookable as one (Split King = two beds pushed together; Queen Shared = two Queen Halves). */
  pairs?: Array<{ id: string; kind: 'split_king' | 'queen_shared'; bedA: string; bedB: string }>;
  /** Saved room diagram (without its picture), for the live snapshot on room cards */
  layoutJson?: import('@/modules/room-builder/types').LayoutJson | null;
  layoutThumbnail?: string | null;
}

/** Room card display mode */
export type RoomCardMode = 'display' | 'select';

/** Bed availability for date-aware selection */
export interface BedAvailability {
  bedId: string;
  isAvailable: boolean;
}
