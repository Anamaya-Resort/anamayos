import type { Presentation, PresentationMode, Slide, SlideType } from './types';

/** YouTube video id from any normal YouTube link (watch, youtu.be, shorts, embed), else null. */
export function youtubeId(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export const photos = (slides: Slide[]) => slides.filter((m) => m.type === 'image');
/** The featured photo: the first photo in the list. */
export const featured = (slides: Slide[]) => photos(slides)[0]?.url ?? null;
export const firstVideo = (slides: Slide[]) => slides.find((m) => m.type === 'video' || m.type === 'youtube') ?? null;

const TYPES: SlideType[] = ['image', 'video', 'youtube'];
const MODES: PresentationMode[] = ['image', 'slideshow', 'video'];

/** Clean slides read from the database or a request: keeps only well-formed http(s) entries. */
export function parseSlides(v: unknown): Slide[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((s) => {
    if (!s || typeof s !== 'object') return [];
    const { type, url } = s as Record<string, unknown>;
    if (!TYPES.includes(type as SlideType) || typeof url !== 'string' || !/^https?:\/\//.test(url) || url.length > 2000) return [];
    return [{ type: type as SlideType, url }];
  }).slice(0, 60);
}

export const parseMode = (v: unknown): PresentationMode => (MODES.includes(v as PresentationMode) ? (v as PresentationMode) : 'image');

/** A whole presentation from the database or a request, always valid. */
export function parsePresentation(v: unknown): Presentation {
  const o = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  return { mode: parseMode(o.mode), slides: parseSlides(o.slides) };
}
