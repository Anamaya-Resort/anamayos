import type { PlayerText } from './types';

/** Slideshow timing (ms). */
export const SLIDE_EVERY_MS = 4500;

/** Biggest video file staff can upload. */
export const MAX_VIDEO_MB = 200;

/** Photos are stored 3:2 at this size, as WebP. */
export const PHOTO_SIZE = { width: 1800, height: 1200 } as const;

export const PLAYER_TEXT: PlayerText = { previous: 'Previous photo', next: 'Next photo' };

export const EMPTY_PRESENTATION = { mode: 'image', slides: [] } as const;
