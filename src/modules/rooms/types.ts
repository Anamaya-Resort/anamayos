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

/** A guest staying in a room during one retreat (Geoff, 2026-Dec-07) */
export interface GuestInfo {
  bookingId: string;
  name: string;
  retreatName: string;
  startDate: string | null;
  endDate: string | null;
  /** Others booked with them (partner / friend group) */
  party: string[];
  age: number | null;
  gender: string | null;
  dietary: string | null;
  roomRequest: string | null;
}

/** Which bed a guest is in. estimated = filled in from the booking's room (no bed chosen yet). */
export interface Occupant {
  bedId: string;
  estimated: boolean;
  guest: GuestInfo;
}
