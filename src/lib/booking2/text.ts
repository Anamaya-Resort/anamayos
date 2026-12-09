/** Text helpers for the public booking feed (same rules as /calendar2). */

export const stripHtml = (h: string | null | undefined) => String(h ?? '')
  .replace(/<br\s*\/?>/gi, ' ').replace(/<\/p>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#8217;|&rsquo;|&#039;|&#39;/g, '’')
  .replace(/&#8216;|&lsquo;/g, '‘').replace(/&quot;|&#8220;|&#8221;/g, '"')
  .replace(/&#8211;|&ndash;|&#8212;|&mdash;/g, '–').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&hellip;/g, '…').replace(/\s*\[\s*(?:…|\.\.\.)\s*\]\s*$/, '')
  .replace(/\s+/g, ' ').trim();

/** Break a description into blocks of 1 to 2 sentences. */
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

/** "Ayurvedic Yoga Retreat - Chloe Haddad" -> title + leader. */
export function splitName(name: string): { title: string; leader: string | null } {
  const s = stripHtml(name);
  const m = s.match(/^(.*\S)\s+[-–—]\s+([^-–—]+)$/);
  return m ? { title: m[1], leader: m[2].trim() } : { title: s, leader: null };
}
