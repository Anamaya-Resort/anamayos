'use client';

import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Loader2, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Chip } from '@/components/shared/chip';
import { getDictionary } from '@/i18n';
import { useAuth } from '@/modules/auth/auth-provider';
import { cn } from '@/lib/utils';
import { MAX_VIDEO_MB } from '../config';
import { youtubeId } from '../media';
import type { Presentation, PresentationUploader, Slide } from '../types';

const caption = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

/**
 * The one presentation builder: upload photos and videos, add YouTube links, reorder, and choose
 * what shows (photo, slideshow or video). The first photo is the featured one. Each owner passes
 * its own uploader (where files go) and saves the whole presentation (slides + mode together, so one
 * change never overwrites the other) however it stores it.
 */
export function PresentationEditor({ value, onChange, uploader, title, showsLabel }: {
  value: Presentation;
  onChange: (p: Presentation) => void;
  uploader: PresentationUploader;
  /** Heading above the slides; defaults to "Photos and video". */
  title?: string;
  /** Heading above the photo / slideshow / video choice; defaults to "Shows". */
  showsLabel?: string;
}) {
  const { locale } = useAuth();
  const t = getDictionary(locale).presentation;
  const { slides, mode } = value;
  const onMode = (m: Presentation['mode']) => onChange({ slides, mode: m });
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [yt, setYt] = useState('');
  const [error, setError] = useState<string | null>(null);
  const firstPhoto = slides.findIndex((m) => m.type === 'image');
  const photoCount = slides.filter((m) => m.type === 'image').length;
  const hasVideo = slides.some((m) => m.type !== 'image');

  const add = (items: Slide[]) => {
    const toVideo = items.some((i) => i.type !== 'image') && mode === 'image' && !hasVideo;
    onChange({ slides: [...slides, ...items], mode: toVideo ? 'video' : mode });
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const list = [...files];
    if (list.some((f) => f.type.startsWith('video/') && f.size > MAX_VIDEO_MB * 1024 * 1024)) { setError(t.errVideoBig); return; }
    setBusy(list.length);
    const done: Slide[] = [];
    for (const f of list) {
      try {
        if (f.type.startsWith('video/')) done.push({ type: 'video', url: await uploader.video(f) });
        else if (f.type.startsWith('image/')) done.push({ type: 'image', url: await uploader.photo(f) });
      } catch { setError(t.errUpload); }
      setBusy((n) => n - 1);
    }
    if (done.length) add(done);
    if (fileRef.current) fileRef.current.value = '';
  };

  const addYoutube = () => {
    if (!youtubeId(yt)) { setError(t.errYoutube); return; }
    setError(null);
    add([{ type: 'youtube', url: yt.trim() }]);
    setYt('');
  };

  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= slides.length) return;
    const next = [...slides];
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ slides: next, mode });
  };
  const remove = (i: number) => {
    const next = slides.filter((_, n) => n !== i);
    const noVideo = mode === 'video' && !next.some((m) => m.type !== 'image');
    const noShow = mode === 'slideshow' && next.filter((m) => m.type === 'image').length < 2;
    onChange({ slides: next, mode: noVideo || noShow ? 'image' : mode });
  };

  return (
    <div className="space-y-2">
      <span className={caption}>{title ?? t.title}</span>
      {slides.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {slides.map((m, i) => (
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
                <span className="absolute left-1 top-1 rounded-sm bg-primary px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary-foreground">{t.featured}</span>
              )}
              <span className="absolute inset-x-0 bottom-0 flex justify-end gap-0.5 bg-foreground/50 p-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100">
                <button type="button" onClick={() => move(i, -1)} aria-label={t.moveLeft} className="rounded-sm p-0.5 text-background hover:bg-background/20"><ChevronLeft className="size-4" /></button>
                <button type="button" onClick={() => move(i, 1)} aria-label={t.moveRight} className="rounded-sm p-0.5 text-background hover:bg-background/20"><ChevronRight className="size-4" /></button>
                <button type="button" onClick={() => remove(i)} aria-label={t.remove} className="rounded-sm p-0.5 text-background hover:bg-background/20"><X className="size-4" /></button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
        <Button type="button" variant="outline" className="h-11" disabled={busy > 0} onClick={() => fileRef.current?.click()}>
          {busy > 0 ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {busy > 0 ? t.uploading : t.upload}
        </Button>
        <div className="flex flex-1 gap-2">
          <Input value={yt} onChange={(e) => setYt(e.target.value)} placeholder={t.youtube} aria-label={t.youtube}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addYoutube(); } }} className="h-11 text-base md:text-sm" />
          <Button type="button" variant="outline" className="h-11" disabled={!yt.trim()} onClick={addYoutube}>{t.add}</Button>
        </div>
      </div>
      <div className="space-y-1.5 pt-1">
        <span className={caption}>{showsLabel ?? t.shows}</span>
        <div className="grid grid-cols-3 gap-2">
          <Chip selected={mode === 'image'} onClick={() => onMode('image')}>{t.modeImage}</Chip>
          <Chip selected={mode === 'slideshow'} disabled={photoCount < 2} onClick={() => onMode('slideshow')}>{t.modeSlideshow}</Chip>
          <Chip selected={mode === 'video'} disabled={!hasVideo} onClick={() => onMode('video')}>{t.modeVideo}</Chip>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
