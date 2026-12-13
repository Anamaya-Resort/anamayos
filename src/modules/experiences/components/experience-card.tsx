'use client';

import { useState } from 'react';
import { PresentationPlayer } from '@/modules/presentation';
import { CARD_TEXT, SECTION_TAG } from '../config';
import { siteFontVars } from '../fonts';
import { lengthText, money, unitText } from '../media';
import type { Experience } from '../types';
import s from './experience-card.module.css';

function Price({ e }: { e: Experience }) {
  if (e.priceOptions.length) {
    return (
      <div className={s.plist}>
        {e.priceOptions.map((t) => (
          <div key={t.label} className={s.row}>
            <span className={s.lbl}>{t.label}</span>
            <span className={s.amt}>{t.price === 0 ? CARD_TEXT.free : money(t.price)}</span>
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
    [CARD_TEXT.length, e.priceOptions.length || e.note ? lengthText(e.minutes) : null],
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
        <PresentationPlayer presentation={{ mode: e.mediaMode, slides: e.media }} alt={e.name} />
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
