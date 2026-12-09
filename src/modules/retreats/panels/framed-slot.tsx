'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { ImageUploadButtons } from '@/components/shared/image-upload-buttons';
import { ImageFramer, type Frame } from '@/components/shared/image-framer';
import type { TranslationKeys } from '@/i18n/en';
import { compressImage } from './media-panel';
import type { PreviewPhoto } from './site-preview';

interface FramedRow { id: string; url: string; purpose: string; source_url?: string | null; crop?: Frame | null; caption: string | null; alt_text: string | null; sort_order: number }

/**
 * One picture that must fill a fixed shape: Primary Image (3:2) or Hero Banner (4:1)
 * (Geoff, 2026-Dec-09). Upload (or drop) the original, then drag / zoom it into the frame.
 * About a second after the last move the frame is saved; the server makes the WebP cut the site uses.
 */
export function FramedSlot({ label, aspect, row, retreatId, tm, onRow, onLiveFrame }: {
  label: string;
  aspect: number;
  row: FramedRow | null;
  retreatId: string;
  tm: TranslationKeys['retreatMedia'];
  onRow: (r: FramedRow) => void;
  onLiveFrame?: (p: PreviewPhoto | null) => void;
}) {
  const [frame, setFrame] = useState<Frame | null>(row?.crop ?? null);
  const [state, setState] = useState<'idle' | 'uploading' | 'saving' | 'saved' | 'error'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const src = row ? (row.source_url ?? row.url) : null;
  const rowId = row?.id;

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (src && frame) onLiveFrame?.({ src, frame }); }, [src, frame, onLiveFrame]);

  async function upload(file: File) {
    if (!file.type.startsWith('image/')) return;
    setState('uploading');
    let f = file;
    if (file.size > 12 * 1024 * 1024) { try { f = await compressImage(file, 3200, 0.9); } catch { /* send the original */ } }
    const fd = new FormData();
    fd.append('file', f); fd.append('retreatId', retreatId); fd.append('purpose', row?.purpose ?? (aspect === 4 ? 'hero' : 'primary'));
    const res = await fetch('/api/admin/retreat-media/frame', { method: 'POST', body: fd }).catch(() => null);
    if (!res?.ok) { setState('error'); return; }
    const { media } = (await res.json()) as { media: FramedRow };
    setFrame(null); // the framer starts the new picture centred and reports it back
    onRow(media);
    setState('idle');
  }

  function change(f: Frame) {
    setFrame(f);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(f), 900);
  }

  async function save(f: Frame) {
    if (!src || !rowId) return;
    setState('saving');
    try {
      // The server cuts the frame out of the original and saves it as WebP
      const res = await fetch('/api/admin/retreat-media/frame', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rowId, crop: f }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { media } = (await res.json()) as { media: FramedRow };
      onRow(media);
      setState('saved');
    } catch {
      setState('error');
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</label>
        {state === 'saving' && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />{tm.saving}</span>}
        {state === 'saved' && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Check className="h-3 w-3" />{tm.saved}</span>}
        {state === 'error' && <span className="text-xs text-destructive">{tm.saveFailed}</span>}
      </div>
      <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) void upload(f); }}
        className={aspect === 4 ? 'w-full' : 'w-full max-w-xl'}>
        {src ? (
          <ImageFramer key={src} src={src} aspect={aspect} frame={frame} onChange={change} zoomInLabel={tm.zoomIn} zoomOutLabel={tm.zoomOut} />
        ) : (
          <div className="flex w-full items-center justify-center rounded-lg border-2 border-dashed bg-muted/30" style={{ aspectRatio: String(aspect) }}>
            {state === 'uploading' ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <p className="text-xs text-muted-foreground">{tm.dropHere}</p>}
          </div>
        )}
      </div>
      <ImageUploadButtons onFile={(f) => upload(f)} uploading={state === 'uploading'} label={src ? tm.replace : tm.upload} />
    </div>
  );
}
