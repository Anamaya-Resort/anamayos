'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Search, ImageOff, Loader2, Copy, FileVideo, FileAudio, Play, Sparkles, TriangleAlert, LayoutGrid, Shapes, Images, Heart } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TranslationKeys } from '@/i18n/en';
import type { WorkerStatus } from '@/modules/video/worker-status';
import { WorkerBanner } from './WorkerBanner';
import AnamayaLightbox from '@/components/shared/anamaya-lightbox';
import { UpscaleMenu } from './UpscaleMenu';
import { ImageEditorModal } from './ImageEditorModal';
import { TagBrowser } from './TagBrowser';
import { GalleryPicker, type StagedImage } from './GalleryPicker';
import { CollageView } from './CollageView';
import { useGridSelection } from './useGridSelection';

type Asset = {
  id: string;
  file_name: string;
  drive_path: string | null;
  mime_type: string;
  size_bytes: number | null;
  width: number | null;
  height: number | null;
  thumb_url: string | null;
  proxy_url: string | null;
  proxy_status: string;
  analysis_status: string;
  duplicate_status: string | null;
  duration_ms: number | null;
  aesthetic_score: number | null;
  is_favorite: boolean;
};

type Status = { total: number; proxied: number; tagged: number; failed: number };
type Resp = {
  total: number;
  offset: number;
  pageSize: number;
  status: Status;
  worker: WorkerStatus;
  assets: Asset[];
};

/** Tile counts across the row. The wide end is for scanning thousands. */
const COLUMN_CHOICES = [3, 4, 5, 8, 12, 20] as const;
const COLS_KEY = 'video.library.columns';
const VIEW_KEY = 'video.library.view';
const SORT_KEY = 'video.library.sort';

/**
 * Retry a thumbnail that failed to load, once, after a moment.
 * Checked server-side: every reported "missing" thumbnail was present
 * and valid, just slow under a burst of parallel requests.
 */
function retryThumb(img: HTMLImageElement) {
  if (img.dataset.retried) return;
  img.dataset.retried = '1';
  const src = img.src;
  setTimeout(() => {
    img.src = `${src}${src.includes('?') ? '&' : '?'}r=1`;
  }, 800);
}

const SORTS = [
  { id: 'newest', key: 'sortNewest' },
  { id: 'oldest', key: 'sortOldest' },
  { id: 'az', key: 'sortAZ' },
  { id: 'za', key: 'sortZA' },
  { id: 'favorites', key: 'sortFavorites' },
] as const;
/** Matches PAGE in the library route; used to tell page 1 from the rest. */
const PAGE_SIZE = 60;
/** Past this density a filename is unreadable, so the caption is dropped. */
const CAPTION_MAX_COLS = 8;

const FILTERS = [
  { id: 'all', key: 'filterAll' },
  { id: 'recent', key: 'filterRecent' },
  { id: 'tagged', key: 'filterTagged' },
  { id: 'processing', key: 'filterProcessing' },
  { id: 'duplicates', key: 'filterDuplicates' },
  { id: 'failed', key: 'filterFailed' },
  { id: 'archived', key: 'filterArchived' },
] as const;

function fmtDuration(ms: number | null): string {
  if (!ms || ms <= 0) return '';
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function humanSize(b: number | null): string {
  if (!b) return '';
  const u = ['B', 'KB', 'MB', 'GB'];
  let n = b, i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${u[i]}`;
}

export function MediaLibraryGrid({
  dict,
  showGalleriesLink,
}: {
  dict: TranslationKeys;
  /** Shown on the Image Collection page, not inside Video Maker. */
  showGalleriesLink?: boolean;
}) {
  const [filter, setFilter] = useState('all');
  const [tag, setTag] = useState<string | null>(null);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [assets, setAssets] = useState<Asset[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [cols, setCols] = useState(5);
  const [view, setView] = useState<'grid' | 'collage'>('grid');
  const [sort, setSort] = useState<string>('newest');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [menu, setMenu] = useState<{ idx: number; x: number; y: number } | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [picker, setPicker] = useState<{ create: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Standard file-manager selection, marquee included.
  const assetIds = useMemo(() => assets.map((a) => a.id), [assets]);
  const {
    selected: selectedIds,
    selectedSet,
    onItemClick,
    ensureSelected,
    clear: clearSelection,
    containerRef,
    onContainerMouseDown,
    marquee,
  } = useGridSelection(assetIds);

  const toggleFavorite = useCallback(
    async (id: string, next: boolean) => {
      // Optimistic: the heart must answer the click immediately, and a
      // failed write is corrected by the next load.
      setAssets((prev) =>
        prev.map((a) => (a.id === id ? { ...a, is_favorite: next } : a)),
      );
      try {
        const res = await fetch('/api/video/favorite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, favorite: next }),
        });
        if (!res.ok) throw new Error('failed');
      } catch {
        setAssets((prev) =>
          prev.map((a) => (a.id === id ? { ...a, is_favorite: !next } : a)),
        );
      }
    },
    [],
  );

  const staged: StagedImage[] = useMemo(() => {
    const byId = new Map(assets.map((a) => [a.id, a]));
    return selectedIds
      .map((id) => byId.get(id))
      .filter((a): a is Asset => !!a)
      .map((a) => ({ id: a.id, thumb_url: a.thumb_url, file_name: a.file_name }));
  }, [assets, selectedIds]);
  const [status, setStatus] = useState<Status | null>(null);
  const [worker, setWorker] = useState<WorkerStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  // Remember the density per browser. Reading localStorage can throw in
  // a locked-down browser, so never let it break the grid.
  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(COLS_KEY));
      if (COLUMN_CHOICES.includes(saved as (typeof COLUMN_CHOICES)[number])) {
        setCols(saved);
      }
      const savedView = window.localStorage.getItem(VIEW_KEY);
      if (savedView === 'collage' || savedView === 'grid') setView(savedView);
      const savedSort = window.localStorage.getItem(SORT_KEY);
      if (savedSort && SORTS.some((x) => x.id === savedSort)) setSort(savedSort);
    } catch {
      /* defaults stand */
    }
  }, []);

  const chooseView = useCallback((v: 'grid' | 'collage') => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      /* not worth surfacing */
    }
  }, []);

  // Twenty tiles across a phone is not a view of anything, so the
  // chosen density only applies once there is room for it. Watched
  // rather than measured once, so rotating the device is handled.
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const effectiveCols = wide ? cols : Math.min(cols, 2);

  const chooseCols = useCallback((n: number) => {
    setCols(n);
    try {
      window.localStorage.setItem(COLS_KEY, String(n));
    } catch {
      /* not worth surfacing */
    }
  }, []);

  const load = useCallback(
    async (reset: boolean) => {
      setLoading(true);
      setError(null);
      const nextOffset = reset ? 0 : offset;
      try {
        const res = await fetch(
          `/api/video/library?filter=${filter}&sort=${sort}&q=${encodeURIComponent(debouncedQ)}` +
            `&tag=${encodeURIComponent(tag ?? '')}&offset=${nextOffset}`,
        );
        const json: Resp = await res.json();
        // A failed load used to return silently, leaving the last good
        // grid on screen as if it were current.
        if (!res.ok) {
          setError(
            (json as unknown as { error?: string }).error ??
              `${dict.video.library.loadFailed} (${res.status})`,
          );
          return;
        }
        setTotal(json.total);
        setStatus(json.status ?? null);
        setWorker(json.worker ?? null);
        setAssets((prev) => (reset ? json.assets : [...prev, ...json.assets]));
        setOffset(nextOffset + json.pageSize);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [filter, debouncedQ, sort, tag, offset, dict.video.library.loadFailed],
  );

  /**
   * Archive or restore whatever is selected, falling back to the one
   * image the menu was opened on.
   *
   * Archiving is reversible, so it does not ask first; purging, which
   * is not, lives behind its own confirm in the archive view.
   */
  const archiveSelection = useCallback(
    async (op: 'archive' | 'restore', fallbackId?: string) => {
      const ids = selectedIds.length > 0 ? selectedIds : fallbackId ? [fallbackId] : [];
      if (ids.length === 0) return;
      setMenu(null);
      try {
        const res = await fetch('/api/video/archive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ op, assetIds: ids }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j.error ?? `Failed (${res.status})`);
        }
        void load(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [selectedIds, load],
  );


  // Pull the next page as the sentinel comes into view. rootMargin
  // starts the fetch 600px early so scrolling does not stall.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !loading && assets.length < total) {
          void load(false);
        }
      },
      { rootMargin: '600px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [load, loading, assets.length, total]);

  // Reload from scratch when filter/search/keyword changes. The keyword
  // was missing here, so picking one in the keyword list left the old
  // grid on screen.
  useEffect(() => {
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, debouncedQ, sort, tag]);

  // Thumbnails and tags arrive from the background worker minutes
  // after a scan, so the grid refreshes itself while work is in flight.
  //
  // It must NOT do that by reloading from scratch: load(true) resets to
  // the first page, so anything reached via Load More vanished a few
  // seconds after appearing. Only the first page auto-refreshes, and
  // once you have paged past it the refresh stops until you narrow the
  // view again.
  const pipelineBusy =
    !!status && (status.proxied < status.total || status.tagged < status.total);
  const pagedBeyondFirst = assets.length > PAGE_SIZE;
  useEffect(() => {
    if (!pipelineBusy || pagedBeyondFirst) return;
    const iv = setInterval(() => void load(true), 10000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pipelineBusy, pagedBeyondFirst, filter, debouncedQ, sort, tag]);

  return (
    <Card className="p-4">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Button
              key={f.id}
              variant={filter === f.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => setFilter(f.id)}
            >
              {dict.video.library[f.key]}
            </Button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder={dict.video.library.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      {worker && !worker.online && (
        <div className="mb-3">
          <WorkerBanner worker={worker} dict={dict} />
        </div>
      )}

      {error && (
        <div className="mb-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          {total.toLocaleString()} {dict.video.library.items}
        </span>
        {debouncedQ && (
          <span className="text-brand-btn">
            {dict.video.library.searchingFor.replace('{q}', debouncedQ)}
          </span>
        )}
        {status && status.total > 0 && (
          <>
            <span>
              {status.proxied.toLocaleString()} / {status.total.toLocaleString()}{' '}
              {dict.video.library.statusProxied}
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3 w-3 text-brand-highlight" />
              {status.tagged.toLocaleString()} / {status.total.toLocaleString()}{' '}
              {dict.video.library.statusTagged}
            </span>
            {status.failed > 0 && (
              <button
                className="flex items-center gap-1 text-destructive hover:underline"
                onClick={() => setFilter('failed')}
              >
                <TriangleAlert className="h-3 w-3" />
                {status.failed.toLocaleString()} {dict.video.library.statusFailed}
              </button>
            )}
            {pipelineBusy && <Loader2 className="h-3 w-3 animate-spin" />}
          </>
        )}
      </div>


      {/* View and density sit on their own line, flush right with the
          search field above and the gallery below. */}
      <div className="mb-3 flex items-center justify-between gap-4">
        {showGalleriesLink ? (
          <Link
            href="/dashboard/galleries"
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm transition-colors hover:bg-muted"
          >
            <Images className="h-4 w-4 text-brand-btn" />
            {dict.video.galleries.openGalleries}
          </Link>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-8">
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          <button
            onClick={() => chooseView('grid')}
            aria-pressed={view === 'grid'}
            title={dict.video.library.viewGrid}
            className={cn(
              'rounded p-1.5 transition-colors',
              view === 'grid'
                ? 'bg-brand-btn text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => chooseView('collage')}
            aria-pressed={view === 'collage'}
            title={dict.video.library.viewCollage}
            className={cn(
              'rounded p-1.5 transition-colors',
              view === 'collage'
                ? 'bg-brand-btn text-white'
                : 'text-muted-foreground hover:bg-muted',
            )}
          >
            <Shapes className="h-4 w-4" />
          </button>
        </div>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            try {
              window.localStorage.setItem(SORT_KEY, e.target.value);
            } catch {
              /* not worth surfacing */
            }
          }}
          aria-label={dict.video.library.sortLabel}
          className="h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring"
        >
          {SORTS.map((sv) => (
            <option key={sv.id} value={sv.id}>
              {dict.video.library[sv.key]}
            </option>
          ))}
        </select>

        <div className="hidden items-center gap-1 md:flex">
          {COLUMN_CHOICES.map((n) => (
            <button
              key={n}
              onClick={() => chooseCols(n)}
              aria-pressed={cols === n}
              title={dict.video.library.columnsN.replace('{n}', String(n))}
              className={cn(
                'min-w-[26px] rounded border px-1.5 py-0.5 font-mono text-[11px] transition-colors',
                cols === n
                  ? 'border-brand-btn bg-brand-btn text-white'
                  : 'border-border text-muted-foreground hover:bg-muted',
              )}
            >
              {n}
            </button>
          ))}
        </div>
        </div>
      </div>

      {/* Keyword list. Collapsed, so it sits out of the way until
          somebody wants to browse rather than search. */}
      <div className="mb-3">
        <TagBrowser
          dict={dict}
          activeTag={tag}
          onPick={(t) => {
            // The server answers a typed search OR a keyword, not both, so
            // picking a keyword clears the search box rather than being
            // silently ignored behind it.
            if (t) {
              setQ('');
              setDebouncedQ('');
            }
            setTag(t);
          }}
        />
      </div>

      {filter === 'archived' && (
        <p className="mb-3 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {dict.video.archive.archivedNote}
        </p>
      )}

      {selectedIds.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-brand-btn/40 bg-brand-btn/5 px-3 py-2">
          <span className="text-sm font-medium">
            {dict.video.galleries.selectedCount.replace(
              '{n}',
              String(selectedIds.length),
            )}
          </span>
          <button
            onClick={() => setPicker({ create: false })}
            className="rounded-lg bg-brand-btn px-3 py-1.5 text-sm text-white hover:bg-brand-btn-hover"
          >
            {dict.video.galleries.addToGallery}
          </button>
          <button
            onClick={() => setPicker({ create: true })}
            className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted"
          >
            {dict.video.galleries.newGallery}
          </button>
          <button
            onClick={clearSelection}
            className="ml-auto text-xs text-muted-foreground hover:underline"
          >
            {dict.video.galleries.clearSelection}
          </button>
        </div>
      )}

      {toast && (
        <div className="mb-3 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-sm text-success">
          {toast}
        </div>
      )}

      <div
        ref={containerRef}
        onMouseDown={onContainerMouseDown}
        className="relative"
      >
      {/* Gold selection glow, matching the lightbox. A ring in a brand
          colour was far too quiet to read as "chosen". */}
      <style>{`
        .is-selected{
          outline:2px solid rgba(233,201,120,.95);
          outline-offset:-2px;
          box-shadow:0 0 0 3px rgba(233,201,120,.35),0 0 16px 3px rgba(233,201,120,.6);
          z-index:2;
        }
        .marquee{
          position:absolute;pointer-events:none;z-index:30;
          border:1px solid rgba(233,201,120,.9);
          background:rgba(233,201,120,.16);
          border-radius:2px;
        }
      `}</style>
      {marquee && (
        <div
          className="marquee"
          style={{ left: marquee.x, top: marquee.y, width: marquee.w, height: marquee.h }}
        />
      )}

      {assets.length === 0 && !loading ? (
        <div className="flex flex-col items-center justify-center py-16 text-sm text-muted-foreground">
          <ImageOff className="mb-2 h-6 w-6" />
          {dict.video.library.empty}
        </div>
      ) : view === 'collage' ? (
        <CollageView
          assets={assets}
          cols={effectiveCols}
          dict={dict}
          selectedIds={selectedSet}
          onTileClick={onItemClick}
          onTileDoubleClick={(i) => setLightboxIdx(i)}
          onToggleFavorite={toggleFavorite}
          onTileContextMenu={(i, e) => {
            e.preventDefault();
            ensureSelected(i);
            setMenu({ idx: i, x: e.clientX, y: e.clientY });
          }}
        />
      ) : (
        <div
          className="grid gap-3"
          style={{
            // minmax(0,1fr) stops a wide image forcing its track open.
            gridTemplateColumns: `repeat(${effectiveCols}, minmax(0, 1fr))`,
          }}
        >
          {assets.map((a, i) => (
            <figure
              key={a.id}
              className={cn(
                'group cursor-pointer select-none overflow-hidden rounded-lg border bg-card transition-shadow hover:shadow-md',
                selectedSet.has(a.id) && 'is-selected',
              )}
              data-sel-idx={i}
              onClick={(e) => onItemClick(i, e)}
              onDoubleClick={() => setLightboxIdx(i)}
              onContextMenu={(e) => {
                e.preventDefault();
                ensureSelected(i);
                setMenu({ idx: i, x: e.clientX, y: e.clientY });
              }}
              title={dict.video.library.openHint}
            >
              <div className="relative aspect-square bg-muted">
                {a.thumb_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={a.thumb_url}
                    alt={a.file_name}
                    loading="lazy"
                    decoding="async"
                    // Scrolling fast fires dozens of these at once and
                    // storage drops some of them; every file checked
                    // server-side was present and served fine. One
                    // retry turns a dropped connection back into a
                    // picture instead of a broken-image icon.
                    onError={(e) => retryThumb(e.currentTarget)}
                    // Square-cropped at rest so the grid reads as an even
                    // sheet; on hover it switches to contain, which
                    // letterboxes to the picture's real proportions.
                    className="h-full w-full object-cover transition-all duration-200 group-hover:scale-[0.97] group-hover:object-contain"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                    {a.mime_type.startsWith('video/') ? (
                      <FileVideo className="h-6 w-6" />
                    ) : a.mime_type.startsWith('audio/') ? (
                      <FileAudio className="h-6 w-6" />
                    ) : a.proxy_status === 'processing' || a.proxy_status === 'pending' ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <ImageOff className="h-6 w-6" />
                    )}
                  </div>
                )}

                {/* A video has a poster frame, so on the shelf it is
                    indistinguishable from a photograph without this.
                    Same badge the collage view uses. */}
                {a.mime_type.startsWith('video/') && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="rounded-full bg-black/45 p-2">
                      <Play className="h-4 w-4 fill-white text-white" />
                    </span>
                  </span>
                )}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleFavorite(a.id, !a.is_favorite);
                  }}
                  title={dict.video.library.favorite}
                  className={cn(
                    'absolute bottom-1.5 right-1.5 z-10 rounded-full p-1 transition-all',
                    a.is_favorite
                      ? 'text-red-500 opacity-100'
                      : 'text-white/85 opacity-0 group-hover:opacity-100',
                    'bg-black/35 hover:bg-black/55',
                  )}
                >
                  <Heart
                    className={cn('h-3.5 w-3.5', a.is_favorite && 'fill-current')}
                  />
                </button>
                {a.width && a.height && (
                  <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-black/65 px-1 text-[10px] text-white opacity-0 transition-opacity group-hover:opacity-100">
                    {a.width}×{a.height}
                  </span>
                )}
                {/* Only meaningful in the duplicates view, where every
                    tile is one. "exact" as a badge told nobody
                    anything. */}
                {filter === 'duplicates' && a.duplicate_status && (
                  <Badge className="absolute right-1.5 top-1.5 bg-warning/90 text-warning-foreground">
                    <Copy className="mr-1 h-3 w-3" />
                    {a.duplicate_status === 'cross_provider'
                      ? dict.video.library.dupCrossProvider
                      : dict.video.library.dupExact}
                  </Badge>
                )}
                {a.mime_type.startsWith('video/') && (
                  <>
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <span className="rounded-full bg-black/45 p-2">
                        <Play className="h-5 w-5 fill-white text-white" />
                      </span>
                    </div>
                    {fmtDuration(a.duration_ms) && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/60 px-1 text-[10px] text-white">
                        {fmtDuration(a.duration_ms)}
                      </span>
                    )}
                  </>
                )}
              </div>
              <figcaption className={cn('p-2', effectiveCols > CAPTION_MAX_COLS && 'hidden')}>
                <div className="truncate text-xs font-medium" title={a.file_name}>
                  {a.file_name}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="truncate">
                    {a.width && a.height ? `${a.width}×${a.height} · ` : ''}
                    {humanSize(a.size_bytes)}
                  </span>
                  {a.analysis_status === 'done' && a.aesthetic_score != null ? (
                    <span className="ml-auto shrink-0 text-brand-highlight">
                      ★ {a.aesthetic_score.toFixed(1)}
                    </span>
                  ) : a.analysis_status === 'error' ? (
                    <TriangleAlert className="ml-auto h-3 w-3 shrink-0 text-destructive" />
                  ) : (
                    <span
                      className="ml-auto shrink-0 opacity-60"
                      title={dict.video.library.untagged}
                    >
                      ○
                    </span>
                  )}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

      </div>

      <AnamayaLightbox
        images={assets.map((a) => ({
          url: a.mime_type.startsWith('video/')
            ? (a.thumb_url ?? '')
            : (a.proxy_url ?? a.thumb_url ?? ''),
          video_url: a.mime_type.startsWith('video/') ? a.proxy_url : null,
          alt: a.file_name,
          caption:
            a.width && a.height
              ? `${a.file_name} · ${a.width}×${a.height}`
              : a.file_name,
        }))}
        index={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onIndex={setLightboxIdx}
        onContextMenu={(e, i) => {
          e.preventDefault();
          setMenu({ idx: i, x: e.clientX, y: e.clientY });
        }}
      />

      <UpscaleMenu
        menu={menu}
        asset={menu ? assets[menu.idx] : null}
        dict={dict}
        onClose={() => setMenu(null)}
        onCreated={() => void load(true)}
        onAddToGallery={() => {
          setMenu(null);
          setPicker({ create: false });
        }}
        onNewGallery={() => {
          setMenu(null);
          setPicker({ create: true });
        }}
        onEdit={() => {
          const a = menu ? assets[menu.idx] : null;
          setMenu(null);
          if (a) setEditing(a);
        }}
        onArchive={
          filter === 'archived'
            ? undefined
            : () => void archiveSelection('archive', menu ? assets[menu.idx]?.id : undefined)
        }
        onRestore={
          filter === 'archived'
            ? () => void archiveSelection('restore', menu ? assets[menu.idx]?.id : undefined)
            : undefined
        }
        selectedCount={selectedIds.length}
      />

      <ImageEditorModal
        open={!!editing}
        asset={editing}
        dict={dict}
        onClose={() => setEditing(null)}
        onSaved={() => void load(true)}
      />

      <GalleryPicker
        open={!!picker}
        staged={staged}
        dict={dict}
        startInCreate={picker?.create}
        onClose={() => setPicker(null)}
        onDone={(msg) => {
          setToast(msg);
          clearSelection();
          setTimeout(() => setToast(null), 6000);
        }}
      />

      {/* Infinite scroll. The sentinel sits below the last row and
          well before the true bottom, so the next page is already in
          flight by the time the reader gets there. */}
      {assets.length < total && (
        <div ref={sentinelRef} className="flex justify-center py-6">
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          ) : (
            <span className="text-xs text-muted-foreground">
              {dict.video.library.loadingMore}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}
