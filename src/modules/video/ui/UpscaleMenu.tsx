'use client';

import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Maximize2, ExternalLink, Image as ImageIcon, Loader2, Check, TriangleAlert, Images, FolderPlus, Trash2, Crop, Archive, ArchiveRestore, ArrowLeft, ArrowRight, Star, Pencil } from 'lucide-react';
import type { TranslationKeys } from '@/i18n/en';

type Asset = {
  id: string;
  file_name: string;
  width: number | null;
  height: number | null;
  mime_type: string;
  drive_path: string | null;
  /** 1280px preview; the fallback when the original can't be read. */
  proxy_url?: string | null;
};

/**
 * Right-click menu on a library tile or the enlarged photo.
 *
 * The grid serves a 1280px proxy, but most originals in this library
 * are far bigger, so "get the original" is usually the real answer to
 * wanting more pixels and is shown first with its true size. The
 * multipliers resample the original with Lanczos - more pixels, the
 * same picture. No model is involved and none of it invents detail.
 */
/** The library strings, kept in one place for the dialog below. */
function t2(dict: TranslationKeys) {
  return dict.video.library;
}

type Job =
  | { state: 'working'; factor: number; name: string }
  | { state: 'downloading'; name: string }
  | { state: 'copying'; name: string }
  | { state: 'copied'; name: string }
  | { state: 'done'; name: string; size: string; existed: boolean }
  | { state: 'error'; message: string; title?: string };

export function UpscaleMenu({
  menu,
  asset,
  dict,
  onClose,
  onCreated,
  onAddToGallery,
  onNewGallery,
  onRemove,
  removeLabel,
  onEdit,
  onArchive,
  onRestore,
  onMoveEarlier,
  onMoveLater,
  onMakeCover,
  onCaption,
  selectedCount = 0,
}: {
  menu: { idx: number; x: number; y: number } | null;
  asset: Asset | null;
  dict: TranslationKeys;
  /** Open the crop / rotate / straighten / AI editor on this image. */
  onEdit?: () => void;
  /** Archive the selection. Archived images leave the collection but
   *  can be restored, so this is safe to offer next to everything
   *  else rather than hidden away. */
  onArchive?: () => void;
  /** Shown instead of Archive when already looking at the archive. */
  onRestore?: () => void;
  /* Gallery-only. Order is what a gallery is for once it reaches a
     page, and the strip already drags sideways to scroll - so moving
     an image is a menu action rather than a second drag gesture
     fighting the first. */
  onMoveEarlier?: () => void;
  onMoveLater?: () => void;
  onMakeCover?: () => void;
  onCaption?: () => void;
  onClose: () => void;
  /** Called once an enlarged copy lands, so the grid can pick it up. */
  onCreated?: () => void;
  onAddToGallery?: () => void;
  onNewGallery?: () => void;
  /** Present on surfaces where an image can be taken out, e.g. a gallery. */
  onRemove?: () => void;
  removeLabel?: string;
  /** How many tiles the action would apply to. */
  selectedCount?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    // While a job is in flight the dialog owns the screen; a stray
    // click must not dismiss it and leave the work invisible.
    if (!menu || job) return;
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('click', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu, job, onClose]);

  const enlarge = async (factor: number) => {
    if (!asset) return;
    const base = asset.file_name.replace(/\.[^.]+$/, '');
    setJob({ state: 'working', factor, name: `${base} ${factor}x.webp` });
    try {
      const res = await fetch('/api/video/enlarge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: asset.id, factor }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setJob({ state: 'error', message: json.error ?? `Failed (${res.status})` });
        return;
      }
      setJob({
        state: 'done',
        name: json.name,
        size: json.width && json.height ? `${json.width}×${json.height}` : '',
        existed: !!json.existed,
      });
      onCreated?.();
    } catch (err) {
      setJob({ state: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  };

  // The progress dialog outlives the menu, so it is rendered first and
  // independently of it.
  if (job) {
    return (
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
        onClick={(e) => {
          e.stopPropagation();
          if (job.state !== 'working' && job.state !== 'downloading' && job.state !== 'copying') {
            setJob(null);
            onClose();
          }
        }}
      >
        <div
          className="w-full max-w-sm rounded-xl border border-border bg-card p-5 shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {job.state === 'working' && (
            <>
              <div className="mb-2 flex items-center gap-2 font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-brand-btn" />
                {t2(dict).enlarging.replace('{n}', String(job.factor))}
              </div>
              <p className="text-sm text-muted-foreground">
                {t2(dict).enlargingBody}
              </p>
              <p className="mt-2 truncate font-mono text-[11px] text-muted-foreground">
                {job.name}
              </p>
            </>
          )}
          {(job.state === 'copying' || job.state === 'copied') && (
            <>
              <div className="mb-2 flex items-center gap-2 font-medium">
                {job.state === 'copying' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-brand-btn" />
                ) : (
                  <Check className="h-4 w-4 text-success" />
                )}
                {job.state === 'copying' ? t2(dict).copyingImage : t2(dict).copiedImage}
              </div>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{job.name}</p>
            </>
          )}
          {job.state === 'downloading' && (
            <>
              <div className="mb-2 flex items-center gap-2 font-medium">
                <Loader2 className="h-4 w-4 animate-spin text-brand-btn" />
                {t2(dict).downloadingOriginal}
              </div>
              <p className="truncate font-mono text-[11px] text-muted-foreground">{job.name}</p>
            </>
          )}
          {job.state === 'done' && (
            <>
              <div className="mb-2 flex items-center gap-2 font-medium">
                <Check className="h-4 w-4 text-success" />
                {job.existed ? t2(dict).enlargeExisted : t2(dict).enlargeDone}
              </div>
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {job.name} {job.size && `· ${job.size}`}
              </p>
              <button
                className="mt-4 w-full rounded-lg bg-brand-btn px-3 py-2 text-sm text-white hover:bg-brand-btn-hover"
                onClick={() => {
                  setJob(null);
                  onClose();
                }}
              >
                {t2(dict).close}
              </button>
            </>
          )}
          {job.state === 'error' && (
            <>
              <div className="mb-2 flex items-center gap-2 font-medium text-destructive">
                <TriangleAlert className="h-4 w-4" />
                {job.title ?? t2(dict).enlargeFailed}
              </div>
              <p className="text-sm text-muted-foreground">{job.message}</p>
              <button
                className="mt-4 w-full rounded-lg border border-border px-3 py-2 text-sm hover:bg-muted"
                onClick={() => {
                  setJob(null);
                  onClose();
                }}
              >
                {t2(dict).close}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  if (!menu || !asset) return null;
  const t = dict.video.library;
  const isImage = asset.mime_type.startsWith('image/');
  const long = Math.max(asset.width ?? 0, asset.height ?? 0);

  // Ask for a short-lived link, then let the browser save it. Never
  // navigates: a failure shows here instead of replacing the page, so
  // the search and scroll position survive.
  const downloadOriginal = async () => {
    setJob({ state: 'downloading', name: asset.file_name });
    try {
      const res = await fetch(`/api/video/original?id=${asset.id}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        setJob({ state: 'error', title: t.downloadFailed, message: json.error ?? `Failed (${res.status})` });
        return;
      }
      const a = document.createElement('a');
      a.href = json.url;
      a.download = asset.file_name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setJob(null);
      onClose();
    } catch (err) {
      setJob({ state: 'error', title: t.downloadFailed, message: err instanceof Error ? err.message : String(err) });
    }
  };

  // Copy the picture itself. Browsers only accept PNG on the clipboard,
  // so the original is redrawn as PNG, capped at 4096px so a huge file
  // stays pasteable. The blob is handed over as a promise so the copy
  // still counts as part of the click while the file downloads.
  const copyImage = async () => {
    setJob({ state: 'copying', name: asset.file_name });
    const toPng = async (url: string): Promise<Blob> => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const bmp = await createImageBitmap(await res.blob());
      const scale = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close();
      return new Promise((resolve, reject) =>
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not convert the image'))), 'image/png'),
      );
    };
    const png = (async () => {
      try {
        const r = await fetch(`/api/video/original?id=${asset.id}`);
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.url) throw new Error(j.error ?? `Failed (${r.status})`);
        return await toPng(j.url);
      } catch (err) {
        // A format the browser can't draw, or a source that's offline:
        // the preview is still a good picture to paste.
        if (asset.proxy_url) return toPng(asset.proxy_url);
        throw err;
      }
    })();
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      setJob({ state: 'copied', name: asset.file_name });
      setTimeout(() => {
        setJob(null);
        onClose();
      }, 900);
    } catch (err) {
      setJob({ state: 'error', title: t.copyFailed, message: err instanceof Error ? err.message : String(err) });
    }
  };

  // Keep the menu on screen near the right or bottom edge.
  const style: React.CSSProperties = {
    left: Math.min(menu.x, (typeof window !== 'undefined' ? window.innerWidth : 1200) - 250),
    top: Math.min(menu.y, (typeof window !== 'undefined' ? window.innerHeight : 800) - 260),
  };

  return (
    <div
      ref={ref}
      className="fixed z-[70] w-56 overflow-hidden rounded-lg border border-border bg-popover text-popover-foreground shadow-lg"
      style={style}
      onClick={(e) => e.stopPropagation()}
      role="menu"
    >
      <div className="truncate border-b border-border px-3 py-2 text-xs font-medium">
        {asset.file_name}
        {asset.width && asset.height && (
          <span className="ml-1 font-normal text-muted-foreground">
            {asset.width}×{asset.height}
          </span>
        )}
      </div>

      {(onAddToGallery || onNewGallery) && (
        <>
          <div className="border-b border-border px-3 pb-1 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            {t2(dict).galleryHeading.replace('{n}', String(Math.max(1, selectedCount)))}
          </div>
          {onAddToGallery && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onAddToGallery}
            >
              <Images className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.addToGallery}
            </button>
          )}
          {onNewGallery && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onNewGallery}
            >
              <FolderPlus className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.newGalleryFrom}
            </button>
          )}
        </>
      )}

      {(onMoveEarlier || onMoveLater || onMakeCover || onCaption) && (
        <>
          <div className="border-b border-border px-3 pb-1 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            {dict.video.galleries.inThisGallery}
          </div>
          {onMoveEarlier && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onMoveEarlier}
            >
              <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.moveEarlier}
            </button>
          )}
          {onMoveLater && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onMoveLater}
            >
              <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.moveLater}
            </button>
          )}
          {onMakeCover && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onMakeCover}
            >
              <Star className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.makeCover}
            </button>
          )}
          {onCaption && (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left text-sm hover:bg-muted"
              onClick={onCaption}
            >
              <Pencil className="h-4 w-4 shrink-0 text-muted-foreground" />
              {dict.video.galleries.editCaption}
            </button>
          )}
        </>
      )}

      {isImage && onEdit && (
        <button
          role="menuitem"
          className="flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left text-sm hover:bg-muted"
          onClick={onEdit}
        >
          <Crop className="h-4 w-4 shrink-0 text-muted-foreground" />
          {dict.video.editor.title}
        </button>
      )}

      {onArchive && (
        <button
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
          onClick={onArchive}
        >
          <Archive className="h-4 w-4 shrink-0 text-muted-foreground" />
          {selectedCount > 1
            ? dict.video.archive.archiveN.replace('{n}', String(selectedCount))
            : dict.video.archive.archive}
        </button>
      )}

      {onRestore && (
        <button
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
          onClick={onRestore}
        >
          <ArchiveRestore className="h-4 w-4 shrink-0 text-muted-foreground" />
          {dict.video.archive.restore}
        </button>
      )}

      {isImage && (
        <button
          role="menuitem"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
          onClick={() => void copyImage()}
        >
          <Copy className="h-4 w-4 shrink-0 text-muted-foreground" />
          {t.copyImage}
        </button>
      )}

      <button
        role="menuitem"
        className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
        onClick={downloadOriginal}
      >
        <Download className="h-4 w-4 shrink-0 text-muted-foreground" />
        <span className="flex-1">{t.downloadOriginal}</span>
        {long > 0 && (
          <span className="font-mono text-[10px] text-muted-foreground">{long}px</span>
        )}
      </button>

      {isImage && (
        <>
          <div className="border-t border-border px-3 pb-1 pt-2 text-[10px] uppercase tracking-wider text-muted-foreground">
            {t.enlargeHeading}
          </div>
          {[2, 3, 4].map((f) => {
            const result = long ? long * f : 0;
            const tooBig = result > 8000;
            return (
              <button
                key={f}
                role="menuitem"
                disabled={tooBig}
                className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted disabled:opacity-40"
                onClick={() => void enlarge(f)}
                title={tooBig ? t.enlargeTooBig : undefined}
              >
                <Maximize2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="flex-1">{f}×</span>
                {result > 0 && (
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {tooBig ? '—' : `${result}px`}
                  </span>
                )}
              </button>
            );
          })}
          <p className="border-t border-border px-3 py-2 text-[10px] leading-snug text-muted-foreground">
            {t.enlargeNote}
          </p>
        </>
      )}

      {onRemove && (
        <div className="border-t border-border">
          {confirmRemove ? (
            <div className="px-3 py-2">
              <p className="mb-2 text-[11px] text-muted-foreground">
                {t2(dict).removeConfirm}
              </p>
              <div className="flex gap-2">
                <button
                  className="flex-1 rounded bg-destructive px-2 py-1.5 text-xs text-white"
                  onClick={onRemove}
                >
                  {t2(dict).removeYes}
                </button>
                <button
                  className="flex-1 rounded border border-border px-2 py-1.5 text-xs hover:bg-muted"
                  onClick={() => setConfirmRemove(false)}
                >
                  {t2(dict).close}
                </button>
              </div>
            </div>
          ) : (
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
              onClick={() => setConfirmRemove(true)}
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              {removeLabel ?? t2(dict).removeGeneric}
            </button>
          )}
        </div>
      )}

      {asset.drive_path && (
        <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-[10px] text-muted-foreground">
          <ExternalLink className="h-3 w-3 shrink-0" />
          <span className="truncate" title={asset.drive_path}>
            {asset.drive_path}
          </span>
        </div>
      )}
      {!isImage && (
        <div className="flex items-center gap-2 px-3 py-2 text-[11px] text-muted-foreground">
          <ImageIcon className="h-3 w-3" /> {t.enlargeImagesOnly}
        </div>
      )}
    </div>
  );
}
