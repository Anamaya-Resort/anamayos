/**
 * One presentation: an ordered list of slides plus what to show (one photo, a slideshow or a video).
 * The same shape is used everywhere a group of photos/videos is presented (experiences, retreats, and
 * later any other group), so a new slide kind (e.g. styled text) is added here once and works everywhere.
 */
export type SlideType = 'image' | 'video' | 'youtube';

export interface Slide {
  type: SlideType;
  /** Image / video file URL, or the YouTube link. */
  url: string;
}

export type PresentationMode = 'image' | 'slideshow' | 'video';

export interface Presentation {
  mode: PresentationMode;
  slides: Slide[];
}

/** Sends a picked file to storage and returns its public URL. Each owner (item, retreat, ...) supplies its own. */
export interface PresentationUploader {
  photo: (file: File) => Promise<string>;
  video: (file: File) => Promise<string>;
}

/** Words on the public player (the website is English). */
export interface PlayerText {
  previous: string;
  next: string;
}
