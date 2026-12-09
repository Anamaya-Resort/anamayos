// ============================================================
// Room Builder — Layout JSON types
// ============================================================

/** Shape type in the room layout */
export type LayoutShapeType = 'room' | 'bathroom' | 'deck' | 'loft';

/** Geometric shape of the room */
export type LayoutShapeGeometry = 'rectangle' | 'circle' | 'semicircle' | 'quarter';

/** C-Room (geometry 'quarter'): which corner of its box is the right angle. The two walls meeting
 *  there are straight; one curved wall joins their far ends. [ and ] turn it 90° (Geoff, 2026-Dec-06). */
export type QuarterCorner = 'bl' | 'tl' | 'tr' | 'br';

/** A drawn shape (rectangle, circle, or semicircle, possibly with curved walls) */
export interface LayoutShape {
  id: string;
  type: LayoutShapeType;
  x: number;          // meters from origin (top-left of bounding box)
  y: number;
  width: number;      // meters (bounding box width; for circles = diameter)
  depth: number;      // meters (bounding box depth; for circles = diameter)
  rotation: number;   // degrees
  curve: { controlX: number; controlY: number } | null;
  /** Geometric shape — defaults to 'rectangle' for backward compatibility */
  geometry?: LayoutShapeGeometry;
  /** C-Room only: the right-angle corner (default 'bl') */
  quarterCorner?: QuarterCorner;
  /** Per-wall arc: offset = perpendicular distance (meters), along = 0-1 position on wall (0.5 = center/symmetric) */
  wallCurves?: Record<string, { offset: number; along: number } | number>;
  /** Title text rendered at center of shape */
  titleText?: string;
  /** Title offset from center as fraction of shape dimensions (-0.5 to 0.5) */
  titleOffsetX?: number;
  titleOffsetY?: number;
  /** Title size in meters; defaults to the resort's title size. Changed with +/- (Geoff, 2026-Dec-06). */
  titleFontSize?: number;
  /** Title rotation in degrees, turned 45° at a time with [ and ]. */
  titleRotation?: number;
  /** Straight walls taken away with the Wall Remover; the floor stays. Rectangles only. */
  removedWalls?: WallSide[];
}

/** The four walls of a rectangle shape */
export type WallSide = 'top' | 'right' | 'bottom' | 'left';

/** A bed placed on the canvas */
export interface LayoutBedPlacement {
  id: string;
  bedId: string;       // FK to beds.id
  x: number;           // meters
  y: number;
  rotation: number;    // degrees
  splitKingPairId: string | null;  // id of paired LayoutBedPlacement
  /** Bed name text: extra rotation (degrees, on top of the bed's own) and size multiplier (1 = normal). */
  labelRotation?: number;
  labelScale?: number;
}

/** A text label on the canvas (info text) */
export interface LayoutLabel {
  id: string;
  text: string;
  x: number;           // meters (absolute)
  y: number;
  rotation: number;
  fontSize: number;    // meters (scaled with zoom)
}

/** A furniture item placed on the canvas */
export interface LayoutFurniture {
  id: string;
  type: string;        // 'desk' | 'nightstand' | 'shelves' | 'planter'
  shape: 'rectangle' | 'circle' | 'semicircle';
  label: string;
  x: number;           // meters
  y: number;
  width: number;       // meters
  depth: number;       // meters
  rotation: number;
  color?: string;      // custom fill color (default #f0ebe4)
  labelRotation?: number;  // degrees, independent rotation for the text label
  /** Label moved away from the item's centre, meters in the item's own frame (Geoff, 2026-Dec-06) */
  labelOffsetX?: number;
  labelOffsetY?: number;
}

/** A standalone wall segment (not part of a room shape) */
export interface LayoutWall {
  id: string;
  x1: number; y1: number;   // start point (meters)
  x2: number; y2: number;   // end point (meters)
  thickness: number;         // meters (default WALL_THICKNESS_M)
}

/** An arrow annotation */
export interface LayoutArrow {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
}

/** A door or window opening drawn on a wall */
export interface LayoutOpening {
  id: string;
  type: 'door' | 'window';
  x1: number;          // start point (meters)
  y1: number;
  x2: number;          // end point (meters)
  y2: number;
  /** The wall segment this opening is on (for constraining adjustments) */
  wallX1?: number; wallY1?: number; wallX2?: number; wallY2?: number;
  /** For circle/semicircle openings: the arc center + radius for projection */
  arcCx?: number; arcCy?: number; arcR?: number;
}

/** Resort-level config for fonts and sizes */
/** Per-text-type styling */
export interface TextStyle {
  fontFamily: string;
  fontSize: number;       // meters
  fontStyle: 'normal' | 'bold' | 'italic' | 'bold italic';
  color: string;          // hex
}

export interface ResortConfig {
  title: TextStyle;       // Room title text
  info: TextStyle;        // Info text (T tool labels)
  furniture: TextStyle;   // Furniture labels
  wallColor?: string;     // hex (defaults to WALL_COLOR from colors.ts)
  doorColor?: string;     // hex (defaults to DOOR_COLOR from colors.ts)
  windowColor?: string;   // hex (defaults to WINDOW_COLOR from colors.ts)
}

export const DEFAULT_RESORT_CONFIG: ResortConfig = {
  title:     { fontFamily: 'Arial', fontSize: 0.3,  fontStyle: 'bold',   color: '#44403c' },
  info:      { fontFamily: 'Arial', fontSize: 0.2,  fontStyle: 'normal', color: '#44403c' },
  furniture: { fontFamily: 'Arial', fontSize: 0.15, fontStyle: 'normal', color: '#78716c' },
};

/** The full layout JSON stored in room_layouts.layout_json */
export interface LayoutJson {
  shapes: LayoutShape[];
  beds: LayoutBedPlacement[];
  labels: LayoutLabel[];
  furniture?: LayoutFurniture[];
  openings?: LayoutOpening[];
  arrows?: LayoutArrow[];
  walls?: LayoutWall[];
  resortConfig?: ResortConfig;
  thumbnail?: string;           // base64 data URL (webp)
}

/** Display unit for the builder */
export type LayoutUnit = 'meters' | 'feet';

/** Room layout DB row */
export interface RoomLayout {
  id: string;
  room_id: string;
  layout_json: LayoutJson;
  unit: LayoutUnit;
  created_at: string;
  updated_at: string;
}

// ============================================================
// Bed preset dimensions (always in meters)
// ============================================================

export interface BedPreset {
  type: string;
  label: string;
  width: number;       // meters
  length: number;      // meters
  capacity: number;
  pillows: number;     // 1 or 2
}

export const BED_PRESETS: BedPreset[] = [
  { type: 'single',      label: 'Single',      width: 1.00, length: 1.90, capacity: 1, pillows: 1 },
  { type: 'single_long', label: 'Single Long',  width: 1.00, length: 2.00, capacity: 1, pillows: 1 },
  { type: 'bunk_bottom', label: 'Bunk Bottom',  width: 1.00, length: 1.90, capacity: 1, pillows: 1 },
  { type: 'bunk_top',    label: 'Bunk Top',     width: 1.00, length: 1.90, capacity: 1, pillows: 1 },
  { type: 'double',      label: 'Double',       width: 1.35, length: 2.00, capacity: 2, pillows: 2 },
  { type: 'queen',       label: 'Queen',        width: 1.52, length: 2.00, capacity: 2, pillows: 2 },
  { type: 'king',        label: 'King',         width: 2.00, length: 2.00, capacity: 2, pillows: 2 },
  // One side of a queen (one person's spot). Paired as Queen Shared it's drawn as ONE queen (Geoff, 2026-Dec-06).
  { type: 'queen_half',  label: 'Queen Half',   width: 0.76, length: 2.00, capacity: 1, pillows: 1 },
  // Bali-style sofa daybed (Geoff, 2026-Dec-03). Size is a guess.
  { type: 'bali_sofa',   label: 'Bali Day Bed', width: 1.00, length: 2.00, capacity: 1, pillows: 1 },
];

// ============================================================
// Furniture presets
// ============================================================

export interface FurniturePreset {
  type: string;
  label: string;
  shape: 'rectangle' | 'circle' | 'semicircle';
  width: number;       // meters (default)
  depth: number;       // meters (default)
}

export const FURNITURE_PRESETS: FurniturePreset[] = [
  { type: 'desk',        label: 'Desk',        shape: 'rectangle', width: 1.20, depth: 0.60 },
  { type: 'table',       label: 'Table',       shape: 'rectangle', width: 1.20, depth: 0.80 },
  { type: 'nightstand',  label: 'Nightstand',  shape: 'rectangle', width: 0.50, depth: 0.50 },
  { type: 'shelves',     label: 'Shelves',     shape: 'rectangle', width: 1.00, depth: 0.30 },
  { type: 'planter',     label: 'Planter',     shape: 'circle',    width: 0.40, depth: 0.40 },
  { type: 'semicircle', label: 'Semi',        shape: 'semicircle', width: 0.60, depth: 0.30 },
];

// ============================================================
// Constants
// ============================================================

/** Pixels per meter at zoom=1 */
export const BASE_SCALE = 80;

/** Meters to feet conversion */
export const M_TO_FT = 3.28084;
export const FT_TO_M = 1 / M_TO_FT;

/** Available font families */
export const FONT_FAMILIES = [
  // System fonts
  'Arial', 'Helvetica', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana',
  // Google Fonts (loaded on demand)
  'Inter', 'Roboto', 'Lato', 'Playfair Display', 'Merriweather',
  'Open Sans', 'Montserrat', 'Source Code Pro', 'Raleway', 'Nunito',
];
