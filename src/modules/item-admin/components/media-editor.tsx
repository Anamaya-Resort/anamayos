'use client';

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { MAX_VIDEO_MB, youtubeId, type MediaItem, type MediaMode } from '@/modules/experiences';
import type { ItemLabels } from './labels';

const caption = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

async function uploadPhoto(file: File, itemId: string | null): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  if (itemId) form.append('itemId', itemId);
  const res = await fetch('/api/items/media', { method: 'POST', body: form });
  if (!res.ok) throw new Error('upload');
  return ((await res.json()) as { url: string }).url;
}

async function uploadVideo(file: File, itemId: string | null): Promise<string> {
  const res = await fetch('/api/items/media', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ itemId, name: file.name, type: file.type, size: file.size }),
  });
  if (!res.ok) throw new Error('upload');
  const { path, token, url } = (await res.json()) as { path: string; token: string; url: string };
  const { error } = await createClient().storage.from('product-images').uploadToSignedUrl(path, token, file, { contentType: file.type });
  if (error) throw new Error('upload');
  return url;
}

/** Photos, uploaded videos and YouTube links for the website card; the first photo is the featured one. */
export function MediaEditor({ itemId, media, mode, onChange, onMode, labels }: {
  itemId: string | null;
  media: MediaItem[];
  mode: MediaMode;
  onChange: (m: MediaItem[]) => void;
  onMode: (m: MediaMode) => void;
  labels: ItemLabels;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [yt, setYt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const firstPhoto = media.findIndex((m) => m.type === 'image');
  const photoCount = media.filter((m) => m.type === 'image').length;
  const hasVideo = media.some((m) => m.type !== 'image');

  const add = (items: MediaItem[]) => {
    const next = [...media, ...items];
    onChange(next);
    if (items.some((i) => i.type !== 'image') && mode === 'image' && !hasVideo) onMode('video');
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const list = [...files];
    if (list.some((f) => f.type.startsWith('video/') && f.size > MAX_VIDEO_MB * 1024 * 1024)) { setError(labels.errVideoBig); return; }
    setBusy(list.length);
    const done: MediaItem[] = [];
    for (const f of list) {
      try {
        if (f.type.startsWith('video/')) done.push({ type: 'video', url: await uploadVideo(f, itemId) });
        else if (f.type.startsWith('image/')) done.push({ type: 'image', url: await uploadPhoto(f, itemId) });
      } catch { setError(labels.errUpload); }
      setBusy((n) => n - 1);
    }
    if (done.length) add(done);
    if (fileRef.current) fileRef.current.value = '';
  };

  const addYoutube = () => {
    if (!youtubeId(yt)) { setError(labels.errYoutube); return; }
    setError(null);
    add([{ type: 'youtube', url: yt.trim() }]);
    setYt('');
  };

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= media.length) return;
    const next = [...media];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const remove = (i: number) => {
    const next = media.filter((_, n) => n !== i);
    onChange(next);
    if (mode === 'video' && !next.some((m) => m.type !== 'image')) onMode('image');
    if (mode === 'slideshow' && next.filter((m) => m.type === 'image').length < 2) onMode('image');
  };

  return (
    <div className="space-y-2">
      <span className={caption}>{labels.webMedia}</span>
      {media.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {media.map((m, i) => (
            <li key={`${m.url}-${i}`} className={cn('group relative aspect-[3/2] overflow-hidden rounded-md border border-border bg-muted', i === firstPhoto && 'ring-2 ring-primary')}>
              {m.type === 'image' ? (
                // eslint-disable-next-line @next/next/no-img-element -- storage thumbnails
                <img src={m.url} alt="" className="size-full object-cover" />
              ) : m.type === 'youtube' ? (
                // eslint-disable-next-line @next/next/no-img-element -- YouTube's own thumbnail
                <img src={`https://i.ytimg.com/vi/${youtubeId(m.url)}/mqdefault.jpg`} alt="" className="size-full object-cover" />
              ) : (
                <video src={m.url} muted preload="metadata" className="size-full object-cover" />
              )}
              {m.type !== 'image' && <Film className="absolute bottom-1 left-1 size-4 text-primary-foreground drop-shadow" />}
              {i === firstPhoto && (
                <span className="absolute left-1 top-1 rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">{labels.webFeatured}</span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex justify-end gap-0.5 bg-foreground/50 p-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                <button type="button" onClick={() => move(i, -1)} aria-label={labels.webMoveLeft} className="rounded-sm p-0.5 text-background hover:bg-background/20"><ChevronLeft className="size-4" /></button>
                <button type="button" onClick={() => move(i, 1)} aria-label={labels.webMoveRight} className="rounded-sm p-0.5 text-background hover:bg-background/20"><ChevronRight className="size-4" /></button>
                <button type="button" onClick={() => remove(i)} aria-label={labels.webRemove} className="rounded-sm p-0.5 text-background hover:bg-background/20"><X className="size-4" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <Button type="button" variant="outline" className="h-11" disabled={busy > 0} onClick={() => fileRef.current?.click()}>
          {busy > 0 ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy > 0 ? labels.webUploading : labels.webUpload}
        </Button>
        <div className="flex flex-1 gap-2">
          <Input value={yt} onChange={(e) => setYt(e.target.value)} placeholder={labels.webYoutube} aria-label={labels.webYoutube}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addYoutube(); } }} className="h-11 text-base md:text-sm" />
          <Button type="button" variant="outline" className="h-11" disabled={!yt.trim()} onClick={addYoutube}>{labels.webAdd}</Button>
        </div>
      </div>
      <div className="space-y-1.5 pt-1">
        <span className={caption}>{labels.webShows}</span>
        <div className="grid grid-cols-3 gap-2">
          <Chip selected={mode === 'image'} onClick={() => onMode('image')}>{labels.modeImage}</Chip>
          <Chip selected={mode === 'slideshow'} disabled={photoCount < 2} onClick={() => onMode('slideshow')}>{labels.modeSlideshow}</Chip>
          <Chip selected={mode === 'video'} disabled={!hasVideo} onClick={() => onMode('video')}>{labels.modeVideo}</Chip>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
