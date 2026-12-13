// Presentation module: the one builder + player for groups of photos, videos and slideshows.
// See docs/presentation.md. Server-only upload step: '@/modules/presentation/server/upload'.
export { PresentationEditor } from './components/presentation-editor';
export { PresentationPlayer } from './components/presentation-player';
export { routeUploader } from './uploader';
export { EMPTY_PRESENTATION, MAX_VIDEO_MB, PHOTO_SIZE, PLAYER_TEXT, SLIDE_EVERY_MS } from './config';
export { featured, firstVideo, parseMode, parsePresentation, parseSlides, photos, youtubeId } from './media';
export type { PlayerText, Presentation, PresentationMode, PresentationUploader, Slide, SlideType } from './types';
