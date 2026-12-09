'use client';

import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { Cormorant_Garamond, Lato } from 'next/font/google';
import { FramedImage, type Frame } from '@/components/shared/image-framer';
import { SITE } from './site-preview-theme';

/**
 * How a retreat will look on the Anamaya site (Geoff, 2026-Dec-09), drawn from the editor's own
 * fields as they're typed: the /calendar2 row and the /retreat3 week card. Both use the 3:2
 * Primary Image with the details to its right. Each is laid out at the site's real width and
 * scaled to fit the panel, so text and picture shrink together on smaller screens.
 */
const serif = Cormorant_Garamond({ subsets: ['latin'], weight: ['500', '600', '700'], display: 'swap' });
const sans = Lato({ subsets: ['latin'], weight: ['400', '700', '900'], style: ['normal', 'italic'], display: 'swap' });

export interface PreviewPhoto { src: string; frame: Frame | null }
export interface PreviewData {
  title: string;
  teacher: string;
  start: string | null; // YYYY-MM-DD
  end: string | null;
  paras: string[];
  photo: PreviewPhoto | null;
  rates: Array<{ name: string; price: string }>;
}

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTH = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
const parts = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return { y, m: m - 1, d: dd }; };

/** "DEC 12 – DEC 19 2026 · 7 NIGHTS", as /calendar2 writes it. */
function calendarDates(start: string | null, end: string | null): string {
  if (!start || !end) return '';
  const a = parts(start), b = parts(end);
  const nights = Math.round((Date.UTC(b.y, b.m, b.d) - Date.UTC(a.y, a.m, a.d)) / 86400000);
  return `${MON[a.m]} ${a.d} – ${MON[b.m]} ${b.d} ${b.y}${nights > 0 ? ` · ${nights} NIGHTS` : ''}`;
}

/** "DECEMBER 12-19, 2026" or "NOVEMBER 28 – DECEMBER 5, 2026", as /retreat3 writes it. */
function weekRange(start: string | null, end: string | null): string {
  if (!start || !end) return '';
  const a = parts(start), b = parts(end);
  if (a.m === b.m && a.y === b.y) return `${MONTH[a.m]} ${a.d}-${b.d}, ${b.y}`;
  return `${MONTH[a.m]} ${a.d} – ${MONTH[b.m]} ${b.d}, ${b.y}`;
}

/** Lays children out at `width` px and scales them down to the space available. */
function Scaled({ width, children }: { width: number; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const o = outer.current, i = inner.current;
    if (!o || !i) return;
    const measure = () => {
      const s = Math.min(1, o.clientWidth / width);
      setScale(s);
      setHeight(i.offsetHeight * s);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(o); ro.observe(i);
    measure();
    return () => ro.disconnect();
  }, [width]);
  return (
    <div ref={outer} className="w-full overflow-hidden" style={{ height }}>
      <div ref={inner} style={{ width, transform: `scale(${scale})`, transformOrigin: 'top left' }}>{children}</div>
    </div>
  );
}

function Photo({ photo, radius }: { photo: PreviewPhoto | null; radius: string }) {
  return (
    <div style={{ position: 'relative', aspectRatio: '3 / 2', overflow: 'hidden', background: SITE.photoBg, borderRadius: radius }}>
      {photo && (photo.frame
        ? <FramedImage src={photo.src} frame={photo.frame} aspect={1.5} />
        // eslint-disable-next-line @next/next/no-img-element
        : <img src={photo.src} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />)}
    </div>
  );
}

const btnBase: CSSProperties = {
  fontWeight: 700, letterSpacing: '.07em', textTransform: 'uppercase', borderRadius: 999,
  border: '1.5px solid transparent', display: 'inline-block', whiteSpace: 'nowrap', lineHeight: 1.2,
};
const ghost: CSSProperties = { ...btnBase, background: '#fff', color: SITE.terraDeep, borderColor: SITE.terra };
const solid: CSSProperties = { ...btnBase, background: SITE.olive, color: '#fff' };

/** The /calendar2 row: photo | dates, name, teacher, description, buttons | per-person rates. */
export function CalendarRowPreview({ data }: { data: PreviewData }) {
  return (
    <Scaled width={1156}>
      <div className={sans.className} style={{ background: SITE.paper, padding: 16, color: SITE.ink, lineHeight: 1.6, fontSize: 16 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '400px minmax(0,1fr) 258px', background: '#fff', border: `1px solid ${SITE.line}`, borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 2px rgba(60,50,30,.04)' }}>
          <div style={{ alignSelf: 'start' }}><Photo photo={data.photo} radius="11px 0 0 0" /></div>
          <div style={{ padding: '22px 26px 20px', display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ fontSize: '.74rem', letterSpacing: '.1em', textTransform: 'uppercase', color: SITE.olive, fontWeight: 700 }}>{calendarDates(data.start, data.end)}</div>
            <h3 className={serif.className} style={{ fontSize: '1.52rem', fontWeight: 600, lineHeight: 1.1, margin: '5px 0 2px' }}>{data.title}</h3>
            {data.teacher && <div style={{ fontSize: '.86rem', color: SITE.muted, fontStyle: 'italic' }}>with {data.teacher}</div>}
            {data.paras.length > 0 && (
              <div style={{ marginTop: 11 }}>
                {data.paras.map((p, i) => <p key={i} style={{ fontSize: '.93rem', color: SITE.body, margin: i === data.paras.length - 1 ? 0 : '0 0 .55em' }}>{p}</p>)}
              </div>
            )}
            <div style={{ marginTop: 'auto', paddingTop: 16, display: 'flex', gap: 13, flexWrap: 'wrap' }}>
              <span style={{ ...ghost, fontSize: '.74rem', padding: '11px 20px' }}>More Info</span>
              <span style={{ ...solid, fontSize: '.74rem', padding: '11px 20px' }}>Book Now</span>
            </div>
          </div>
          <div style={{ padding: '20px 22px', borderLeft: `1px solid ${SITE.line}`, background: SITE.rateBg, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: '.66rem', letterSpacing: '.14em', textTransform: 'uppercase', color: SITE.muted, marginBottom: 8 }}>Rates, per person</div>
            {data.rates.length === 0 ? <div style={{ fontSize: '.82rem', color: SITE.muted, fontStyle: 'italic' }}>—</div> : data.rates.map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: i === data.rates.length - 1 ? 0 : `1px dotted ${SITE.dots}` }}>
                <span style={{ fontSize: '.82rem', color: SITE.body, whiteSpace: 'nowrap' }}>{r.name}</span>
                <b className={serif.className} style={{ fontSize: '1.08rem', fontWeight: 700, whiteSpace: 'nowrap' }}>{r.price}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Scaled>
  );
}

/** The /retreat3 week card: green week box, photo, leader and specialty, buttons. */
export function WeekCardPreview({ data }: { data: PreviewData }) {
  const lbl: CSSProperties = { fontSize: '.57rem', fontWeight: 900, letterSpacing: '.11em', textTransform: 'uppercase', color: SITE.oliveDeep, display: 'block', marginBottom: 2 };
  return (
    <Scaled width={640}>
      <div className={sans.className} style={{ background: SITE.paper, padding: 12, color: SITE.ink, fontSize: 16 }}>
        <div style={{ background: SITE.sage, borderRadius: 8, padding: '9px 11px 11px' }}>
          <div style={{ fontSize: 'calc(.68rem + 3px)', fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: '#fff', textAlign: 'center', padding: '3px 2px 9px' }}>{weekRange(data.start, data.end)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '45% minmax(0,1fr)', background: '#fff', border: `1px solid ${SITE.line}`, borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ alignSelf: 'center' }}><Photo photo={data.photo} radius="0" /></div>
            <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 11, minWidth: 0 }}>
              <div style={{ lineHeight: 1.2 }}>
                <span style={lbl}>Retreat Leader This Week</span>
                <span className={serif.className} style={{ fontSize: '1.4rem', fontWeight: 600, color: SITE.terraDeep, lineHeight: 1.1 }}>{data.teacher || '—'}</span>
              </div>
              <div style={{ lineHeight: 1.2 }}>
                <span style={lbl}>Specialty</span>
                <span className={serif.className} style={{ fontSize: '1.15rem', color: SITE.ink, lineHeight: 1.1 }}>{data.title}</span>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <span style={{ ...ghost, fontSize: '.6rem', padding: '8px 11px' }}>More Info</span>
                <span style={{ ...solid, fontSize: '.6rem', padding: '8px 11px' }}>Register</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Scaled>
  );
}

/** The /retreat3 card stacked for narrow columns and phones: week box, 3:2 photo on top, details below. */
export function VerticalCardPreview({ data }: { data: PreviewData }) {
  const lbl: CSSProperties = { fontSize: '.57rem', fontWeight: 900, letterSpacing: '.11em', textTransform: 'uppercase', color: SITE.oliveDeep, display: 'block', marginBottom: 2 };
  return (
    <Scaled width={380}>
      <div className={sans.className} style={{ background: SITE.paper, padding: 12, color: SITE.ink, fontSize: 16 }}>
        <div style={{ background: SITE.sage, borderRadius: 8, padding: '9px 11px 11px' }}>
          <div style={{ fontSize: 'calc(.68rem + 3px)', fontWeight: 700, letterSpacing: '.14em', textTransform: 'uppercase', color: '#fff', textAlign: 'center', padding: '3px 2px 9px' }}>{weekRange(data.start, data.end)}</div>
          <div style={{ background: '#fff', border: `1px solid ${SITE.line}`, borderRadius: 12, overflow: 'hidden' }}>
            <Photo photo={data.photo} radius="0" />
            <div style={{ padding: '14px 16px 16px', display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div style={{ lineHeight: 1.2 }}>
                <span style={lbl}>Retreat Leader This Week</span>
                <span className={serif.className} style={{ fontSize: '1.4rem', fontWeight: 600, color: SITE.terraDeep, lineHeight: 1.1 }}>{data.teacher || '—'}</span>
              </div>
              <div style={{ lineHeight: 1.2 }}>
                <span style={lbl}>Specialty</span>
                <span className={serif.className} style={{ fontSize: '1.15rem', color: SITE.ink, lineHeight: 1.1 }}>{data.title}</span>
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <span style={{ ...ghost, fontSize: '.6rem', padding: '8px 11px' }}>More Info</span>
                <span style={{ ...solid, fontSize: '.6rem', padding: '8px 11px' }}>Register</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Scaled>
  );
}

/** Break a description into 1 to 2 sentence paragraphs (same rule as /calendar2). */
export function paragraphs(text: string): string[] {
  const s = text.trim();
  if (!s) return [];
  const sentences = s.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) ?? [s];
  const out: string[] = [];
  let buf: string[] = [], len = 0;
  for (const raw of sentences) {
    const t = raw.trim();
    if (!t) continue;
    buf.push(t); len += t.length;
    if (buf.length >= 2 || len > 200) { out.push(buf.join(' ')); buf = []; len = 0; }
  }
  if (buf.length) out.push(buf.join(' '));
  return out;
}

/** Plain text from the editor's HTML-ish fields. */
export function plainText(html: string): string {
  return html.replace(/<br\s*\/?>/gi, ' ').replace(/<\/p>/gi, ' ').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#039;|&rsquo;/g, '’').replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ').trim();
}
