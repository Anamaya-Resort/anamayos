'use client';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { decodeHtml } from '@/lib/decode-html';
import { formatDate, formatDateLong } from '@/lib/format-date';
import type { Locale } from '@/config/app';

export interface ActiveRetreatData {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: string;
  max_capacity: number | null;
  available_spaces: number | null;
  categories: string[];
  images: unknown;
  feature_image_url: string | null;
  leader_name: string | null;
}

interface Props {
  retreat: ActiveRetreatData;
  label?: string; // "CURRENT RETREAT", "CHECKING OUT TODAY", etc.
  labelColor?: string; // CSS color for the label
  /** Retreat class after the label, in black: "CURRENT RETREAT - INDEPENDENT" */
  classLabel?: string;
  /** 'long' = American style, e.g. December 5, 2026 */
  dateStyle?: 'short' | 'long';
  /** 'thumb' = padded 200x160 picture (retreats page); default = full-height picture */
  imageStyle?: 'full' | 'thumb';
  onClick?: () => void;
  locale?: Locale;
}

export function ActiveRetreatCard({ retreat, label, labelColor, classLabel, dateStyle = 'short', imageStyle = 'full', onClick, locale = 'en' }: Props) {
  const fmt = (d: string | null) => (dateStyle === 'long' ? formatDateLong(d, locale) : formatDate(d, locale));
  // Skip "with [leader]" when the retreat name already ends with the leader ("Retreat - Esther Hamar")
  const leaderInName = !!retreat.leader_name && decodeHtml(retreat.name).toLowerCase().includes(retreat.leader_name.toLowerCase());
  const imgObj = retreat.images as Record<string, { url?: string }> | null;
  const imgUrl = retreat.feature_image_url || imgObj?.large?.url || imgObj?.full?.url || imgObj?.medium?.url || null;

  return (
    <Card className="overflow-hidden cursor-pointer hover:shadow-md transition-shadow !p-0 gap-0"
      style={{ border: '3px solid var(--retreat-active)' }}
      onClick={onClick}>
      <div className="flex flex-col sm:flex-row">
        {imgUrl && (
          imageStyle === 'thumb' ? (
            // 5:4 picture, 200x160, with padding (twice the list rows'): it sets the card's height
            <div className="shrink-0 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgUrl} alt={retreat.name} className="h-40 w-[200px] rounded object-cover" />
            </div>
          ) : (
            <div className="sm:w-64 h-48 sm:h-auto overflow-hidden bg-muted shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imgUrl} alt={retreat.name} className="w-full h-full object-cover" />
            </div>
          )
        )}
        <div className="flex-1 p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              {label && (
                <p className="text-xl font-bold uppercase tracking-wider mb-1"
                  style={{ color: labelColor ?? 'var(--retreat-active)' }}>
                  {label}
                  {classLabel && <span className="text-foreground"> - {classLabel}</span>}
                </p>
              )}
              <h3 className="font-semibold text-base">{decodeHtml(retreat.name)}</h3>
              {retreat.leader_name && !leaderInName && <p className="text-xs text-muted-foreground">with {retreat.leader_name}</p>}
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded shrink-0" style={{
              backgroundColor: 'color-mix(in srgb, var(--retreat-active) 20%, transparent)',
              color: 'var(--retreat-active)',
            }}>Active</span>
          </div>
          <p className="text-sm text-muted-foreground">
            {fmt(retreat.start_date)} — {fmt(retreat.end_date)}
          </p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            {retreat.max_capacity != null && <span>Capacity: {retreat.available_spaces ?? '?'}/{retreat.max_capacity}</span>}
            {retreat.categories?.length > 0 && (
              <div className="flex gap-1">
                {retreat.categories.slice(0, 3).map((cat) => (
                  <Badge key={cat} variant="outline" className="text-[10px]">{cat}</Badge>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
