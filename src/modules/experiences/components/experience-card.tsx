'use client';

import { useEffect, useState } from 'react';
import { CARD_TEXT, SECTION_TAG, SLIDE_EVERY_MS } from '../config';
import { siteFontVars } from '../fonts';
import { featured, firstVideo, lengthText, money, photos, unitText, youtubeId } from '../media';
import type { Experience } from '../types';
import s from './experience-card.module.css';

const Chevron = ({ flip }: { flip?: boolean }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={flip ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
  </svg>
);

/** The card's 3:2 picture: featured photo, crossfading slideshow, uploaded video or YouTube. */
function Media({ e }: { e: Experience }) {
  const pics = photos(e.media);
  const video = e.mediaMode === 'video' ? firstVideo(e.media) : null;
  const slideshow = e.mediaMode === 'slideshow' && pics.length > 1;
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!slideshow) return;
    const t = setInterval(() => setI((n) => (n + 1) % pics.length), SLIDE_EVERY_MS);
    return () => clearInterval(t);
  }, [slideshow, pics.length, i]);

  if (video?.type === 'youtube') {
    const id = youtubeId(video.url);
    if (id) {
      return (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&modestbranding=1&playsinline=1&rel=0`}
          title={e.name} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen loading="lazy"
        />
      );
    }
  }
  if (video?.type === 'video') {
    return <video src={video.url} poster={featured(e.media) ?? undefined} autoPlay muted loop playsInline preload="metadata" />;
  }
  if (slideshow) {
    const step = (d: number) => setI((n) => (n + d + pics.length) % pics.length);
    return (
      <>
        {pics.map((p, n) => (
          // eslint-disable-next-line @next/next/no-img-element -- photos live on Supabase storage at their final size
          <img key={p.url} src={p.url} alt={n === i ? e.name : ''} className={`${s.slide} ${n === i ? s.on : ''}`} loading={n === 0 ? 'eager' : 'lazy'} />
        ))}
        <button type="button" className={`${s.nav} ${s.prev}`} onClick={() => step(-1)} aria-label={CARD_TEXT.previous}><Chevron /></button>
        <button type="button" className={`${s.nav} ${s.next}`} onClick={() => step(1)} aria-label={CARD_TEXT.next}><Chevron flip /></button>
      </>
    );
  }
  const photo = featured(e.media);
  // eslint-disable-next-line @next/next/no-img-element -- see above
  return photo ? <img src={photo} alt={e.name} loading="lazy" /> : null;
}

function Price({ e }: { e: Experience }) {
  if (e.priceTiers.length) {
    return (
      <div className={s.plist}>
        {e.priceTiers.map((t) => (
          <div key={t.label} className={s.row}>
            <span className={s.lbl}>{t.label}</span>
            <span className={s.amt}>{money(t.price)}{t.note ? <small> {t.note}</small> : null}</span>
          </div>
        ))}
      </div>
    );
  }
  const cue = e.note ?? lengthText(e.minutes);
  return (
    <div className={s.foot}>
      <span className={s.rate}>
        {e.price == null ? CARD_TEXT.askUs : e.price === 0 ? CARD_TEXT.free : money(e.price)}
        {e.price ? <small> {unitText(e)}</small> : null}
      </span>
      {cue && <span className={s.cue}>{cue}</span>}
    </div>
  );
}

/** One experience as it appears on anamaya.com (or anywhere it's embedded). */
export function ExperienceCard({ e }: { e: Experience }) {
  const [open, setOpen] = useState(false);
  const details: [string, string | null][] = [
    [CARD_TEXT.length, e.priceTiers.length || e.note ? lengthText(e.minutes) : null],
    [CARD_TEXT.schedule, e.schedule],
    [CARD_TEXT.includes, e.includes],
    [CARD_TEXT.meetingPoint, e.meetingPoint],
    [CARD_TEXT.whatToBring, e.whatToBring],
  ];
  const shown = details.filter(([, v]) => v);
  const longText = e.short && e.description ? e.description : null;
  return (
    <article className={s.card} data-code={e.code}>
      <div className={s.media}>
        <Media e={e} />
        <span className={s.tag}>{e.label ?? SECTION_TAG[e.section]}</span>
      </div>
      <div className={s.body}>
        <h3 className={s.title}>{e.name}</h3>
        {(e.short ?? e.description) && <p className={s.short}>{e.short ?? e.description}</p>}
        {(longText || shown.length > 0) && (
          <>
            {open && (
              <div className={s.details}>
                {longText && <p>{longText}</p>}
                {shown.length > 0 && (
                  <dl className={s.details}>
                    {shown.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                  </dl>
                )}
              </div>
            )}
            <button type="button" className={s.more} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
              {open ? CARD_TEXT.lessDetails : CARD_TEXT.moreDetails}
            </button>
          </>
        )}
        <span className={s.spacer} />
        <Price e={e} />
      </div>
    </article>
  );
}

/** Website card look (fonts + tokens) around one card or a grid of them. */
export function SiteCardScope({ children, grid, embed }: { children: React.ReactNode; grid?: boolean; embed?: boolean }) {
  return (
    <div data-site-card data-site-embed={embed || undefined} className={`${siteFontVars} ${s.root} ${embed ? s.frame : ''}`}>
      {grid ? <div className={s.grid}>{children}</div> : children}
    </div>
  );
}
