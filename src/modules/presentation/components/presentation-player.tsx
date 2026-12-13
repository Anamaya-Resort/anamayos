'use client';

import { useEffect, useState } from 'react';
import { PLAYER_TEXT, SLIDE_EVERY_MS } from '../config';
import { featured, firstVideo, photos, youtubeId } from '../media';
import type { PlayerText, Presentation } from '../types';
import s from './presentation-player.module.css';

const Chevron = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={flip ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
  </svg>
);

/**
 * Shows a presentation: the featured photo, a crossfading slideshow, an uploaded video or YouTube.
 * It fills its parent, so the parent decides the shape (e.g. 3:2) and anything laid on top (tags).
 */
export function PresentationPlayer({ presentation, alt, text = PLAYER_TEXT }: { presentation: Presentation; alt: string; text?: PlayerText }) {
  const { mode, slides } = presentation;
  const pics = photos(slides);
  const video = mode === 'video' ? firstVideo(slides) : null;
  const slideshow = mode === 'slideshow' && pics.length > 1;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!slideshow) return;
    const t = setInterval(() => setI((n) => (n + 1) % pics.length), SLIDE_EVERY_MS);
    return () => clearInterval(t);
  }, [slideshow, pics.length, i]);

  let inner: React.ReactNode = null;
  const ytId = video?.type === 'youtube' ? youtubeId(video.url) : null;
  if (ytId) {
    inner = (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&controls=0&modestbranding=1&playsinline=1&rel=0`}
        title={alt} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy"
      />
    );
  } else if (video?.type === 'video') {
    inner = <video src={video.url} poster={featured(slides) ?? undefined} autoPlay muted loop playsInline preload="metadata" />;
  } else if (slideshow) {
    const n0 = i % pics.length;
    const step = (d: number) => setI((n) => (n + d + pics.length) % pics.length);
    inner = (
      <>
        {pics.map((p, n) => (
          // eslint-disable-next-line @next/next/no-img-element -- photos live on Supabase storage at their final size
          <img key={`${p.url}-${n}`} src={p.url} alt={n === n0 ? alt : ''} className={`${s.slide} ${n === n0 ? s.on : ''}`} loading={n === 0 ? 'eager' : 'lazy'} />
        ))}
        <button type="button" className={`${s.nav} ${s.prev}`} onClick={() => step(-1)} aria-label={text.previous}><Chevron /></button>
        <button type="button" className={`${s.nav} ${s.next}`} onClick={() => step(1)} aria-label={text.next}><Chevron flip /></button>
      </>
    );
  } else {
    const photo = featured(slides);
    // eslint-disable-next-line @next/next/no-img-element -- see above
    inner = photo ? <img src={photo} alt={alt} loading="lazy" /> : null;
  }
  return <div className={s.stage}>{inner}</div>;
}
