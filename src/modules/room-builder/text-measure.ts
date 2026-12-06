/** Measure text width (px) with a hidden canvas. Shared by the builder canvas and bed shapes. */
const measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

export function measureText(text: string, fontSize: number, fontFamily: string, fontStyle: string): number {
  if (!measureCanvas || !text) return 0;
  const weight = fontStyle.includes('bold') ? 'bold' : 'normal';
  const style = fontStyle.includes('italic') ? 'italic' : 'normal';
  measureCanvas.font = `${style} ${weight} ${fontSize}px ${fontFamily}`;
  return measureCanvas.measureText(text).width;
}

/** Keyboard steps for resizing and rotating text (Geoff, 2026-Dec-06): +/- change size by 10%, [ ] turn 45°. */
export const TEXT_SCALE_STEP = 1.1;
export const TEXT_ROTATE_STEP = 45;

/** What a key does to selected text, or null if it's not a text key. */
export function textKeyAction(key: string): { scale?: number; rotate?: number } | null {
  if (key === '+' || key === '=') return { scale: TEXT_SCALE_STEP };
  if (key === '-' || key === '_') return { scale: 1 / TEXT_SCALE_STEP };
  if (key === '[') return { rotate: -TEXT_ROTATE_STEP };
  if (key === ']') return { rotate: TEXT_ROTATE_STEP };
  return null;
}

/** Keep a rotation in 0..359. */
export function normRotation(deg: number): number {
  return ((Math.round(deg) % 360) + 360) % 360;
}
