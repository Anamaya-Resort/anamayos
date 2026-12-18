'use client';

import { ChevronDown } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

/** One choice from a short list, drawn with the shared styled dropdown (never a native select). */
export function Pick<T extends string>({ value, options, onChange, className = '' }: {
  value: T; options: Array<{ value: T; label: string }>; onChange: (v: T) => void; className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm outline-none transition-colors hover:border-primary focus-visible:ring-3 focus-visible:ring-ring/50 ${className}`}>
        <span className="truncate">{options.find((o) => o.value === value)?.label ?? value}</span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-48">
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(String(v) as T)}>
          {options.map((o) => <DropdownMenuRadioItem key={o.value} value={o.value}>{o.label}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
