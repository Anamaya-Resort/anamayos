'use client';

import { Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';

/**
 * Small floating box shown beside a room title while it's being typed (Geoff, 2026-Dec-06):
 * text size − / + and rotate 45° left / right. Same as the + − [ ] keys.
 * Buttons don't take focus, so the text box keeps the cursor.
 */
export function TextAdjustBox({ left, top, sizePct, rotation, onScale, onRotate, labels }: {
  left: number;
  top: number;
  /** Size as a percentage of the resort's normal title size */
  sizePct: number;
  rotation: number;
  onScale: (factor: number) => void;
  onRotate: (delta: number) => void;
  labels: { smaller: string; bigger: string; rotateLeft: string; rotateRight: string };
}) {
  const btn = 'inline-flex h-6 w-6 items-center justify-center rounded border bg-background text-foreground hover:bg-muted';
  const keep = (e: React.MouseEvent) => e.preventDefault();
  return (
    <div className="absolute z-50 flex items-center gap-2 rounded-md border bg-popover px-2 py-1 text-popover-foreground shadow-md"
      style={{ left, top }} onMouseDown={keep}>
      <div className="flex items-center gap-1">
        <button type="button" className={btn} onMouseDown={keep} onClick={() => onScale(1 / 1.1)} aria-label={labels.smaller}><Minus className="h-3 w-3" /></button>
        <span className="w-10 text-center text-xs tabular-nums">{Math.round(sizePct)}%</span>
        <button type="button" className={btn} onMouseDown={keep} onClick={() => onScale(1.1)} aria-label={labels.bigger}><Plus className="h-3 w-3" /></button>
      </div>
      <div className="h-5 w-px bg-border" />
      <div className="flex items-center gap-1">
        <button type="button" className={btn} onMouseDown={keep} onClick={() => onRotate(-45)} aria-label={labels.rotateLeft}><RotateCcw className="h-3 w-3" /></button>
        <span className="w-9 text-center text-xs tabular-nums">{rotation}°</span>
        <button type="button" className={btn} onMouseDown={keep} onClick={() => onRotate(45)} aria-label={labels.rotateRight}><RotateCw className="h-3 w-3" /></button>
      </div>
    </div>
  );
}
