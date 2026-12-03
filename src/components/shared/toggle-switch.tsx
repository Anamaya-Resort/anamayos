'use client';

/**
 * On/off switch drawn from theme tokens (never the browser's checkbox).
 * Shows a short word on each side so the state is readable without hovering,
 * e.g. Used / Extra.
 */
export function ToggleSwitch({ checked, onChange, offLabel, onLabel, disabled, ariaLabel }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  offLabel: string;
  onLabel: string;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-1.5 text-xs disabled:opacity-50">
      <span className={checked ? 'text-muted-foreground' : 'font-medium text-foreground'}>{offLabel}</span>
      <span className={`relative inline-flex h-4 w-7 shrink-0 rounded-full border transition-colors ${checked ? 'bg-warning border-warning' : 'bg-muted border-border'}`}>
        <span className={`absolute top-0.5 h-2.5 w-2.5 rounded-full bg-background shadow transition-all ${checked ? 'left-3.5' : 'left-0.5'}`} />
      </span>
      <span className={checked ? 'font-medium text-foreground' : 'text-muted-foreground'}>{onLabel}</span>
    </button>
  );
}
