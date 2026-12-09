'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Framing for an image that must fill a fixed shape (Geoff, 2026-Dec-09): Primary Image 3:2,
 * Hero Banner 4:1. Drag to move, + / - or the scroll wheel to zoom. The view always stays covered.
 * A frame is stored as { x, y, zoom, ia }: x/y = centre of the view as a fraction of the original
 * (0..1), zoom >= 1 (1 = the image just covers the frame), ia = original width / height.
 * Everything is in percentages, so a frame shows the same at any size (see FramedImage).
 */
export interface Frame { x: number; y: number; zoom: number; ia: number }

export const MAX_ZOOM = 5;

/** Size of the image relative to the frame (1 = frame size) for this frame and frame aspect. */
function cover(frame: Frame, aspect: number) {
  return { w: frame.zoom * Math.max(1, frame.ia / aspect), h: frame.zoom * Math.max(1, aspect / frame.ia) };
}

/** Keep the view inside the image. */
export function clampFrame(f: Frame, aspect: number): Frame {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, f.zoom));
  const { w, h } = cover({ ...f, zoom }, aspect);
  const cx = (v: number, size: number) => Math.min(1 - 0.5 / size, Math.max(0.5 / size, v));
  return { ...f, zoom, x: cx(f.x, w), y: cx(f.y, h) };
}

/** Image placed inside a box of the given aspect as the frame says. The parent sets the box size. */
export function FramedImage({ src, frame, aspect, alt = '' }: { src: string; frame: Frame; aspect: number; alt?: string }) {
  const { w, h } = cover(frame, aspect);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} draggable={false}
      style={{ position: 'absolute', maxWidth: 'none', width: `${w * 100}%`, height: `${h * 100}%`, left: `${(0.5 - frame.x * w) * 100}%`, top: `${(0.5 - frame.y * h) * 100}%` }} />
  );
}

/** Interactive framer. Calls onChange on every move; the parent decides when to save. */
export function ImageFramer({ src, aspect, frame, onChange, zoomInLabel, zoomOutLabel }: {
  src: string;
  aspect: number;
  frame: Frame | null;
  onChange: (f: Frame) => void;
  zoomInLabel: string;
  zoomOutLabel: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [ia, setIa] = useState<number | null>(frame?.ia ?? null);
  const drag = useRef<{ px: number; py: number; f: Frame } | null>(null);
  const current = frame && ia ? { ...frame, ia } : ia ? { x: 0.5, y: 0.5, zoom: 1, ia } : null;
  const latest = useRef(current);
  latest.current = current;

  // Learn the original's shape; a new picture starts centred at zoom 1
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      const r = img.naturalWidth / img.naturalHeight;
      setIa(r);
      if (!frame || Math.abs(frame.ia - r) > 0.001) onChange(clampFrame({ x: 0.5, y: 0.5, zoom: 1, ...(frame ?? {}), ia: r }, aspect));
    };
    img.src = src;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  const zoomBy = useCallback((k: number) => {
    const f = latest.current;
    if (f) onChange(clampFrame({ ...f, zoom: f.zoom * k }, aspect));
  }, [aspect, onChange]);

  // Scroll wheel zooms (needs a non-passive listener to keep the page from scrolling)
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomBy]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!current) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, f: current };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const box = boxRef.current?.getBoundingClientRect();
    if (!d || !box) return;
    const { w, h } = cover(d.f, aspect);
    onChange(clampFrame({ ...d.f, x: d.f.x - (e.clientX - d.px) / box.width / w, y: d.f.y - (e.clientY - d.py) / box.height / h }, aspect));
  };
  const endDrag = () => { drag.current = null; };

  return (
    <div className="space-y-2">
      <div ref={boxRef}
        className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-md border bg-muted active:cursor-grabbing"
        style={{ aspectRatio: String(aspect) }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag}>
        {current && <FramedImage src={src} frame={current} aspect={aspect} />}
      </div>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" aria-label={zoomOutLabel} onClick={() => zoomBy(1 / 1.15)} disabled={!current || current.zoom <= 1}>
          <Minus className="h-4 w-4" />
        </Button>
        <Button type="button" variant="outline" size="icon-sm" aria-label={zoomInLabel} onClick={() => zoomBy(1.15)} disabled={!current || current.zoom >= MAX_ZOOM}>
          <Plus className="h-4 w-4" />
        </Button>
        {current && <span className="text-xs tabular-nums text-muted-foreground">{Math.round(current.zoom * 100)}%</span>}
      </div>
    </div>
  );
}
