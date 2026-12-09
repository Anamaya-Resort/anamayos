'use client';

import type { TranslationKeys } from '@/i18n/en';
import type { RetreatData } from '../retreat-editor';
import { CalendarRowPreview, VerticalCardPreview, WeekCardPreview, paragraphs, plainText, type PreviewData, type PreviewPhoto } from './site-preview';

/**
 * The two ways the Anamaya site shows a retreat, built from the editor's fields as they are now
 * (Geoff, 2026-Dec-09): the /calendar2 row, the /retreat3 card stacked (phones, narrow columns) and the /retreat3 week card.
 * Name "Title - Teacher" splits like the site does; otherwise the first teacher is the leader.
 * Rates come from the Pricing panel's tiers.
 */
export function RetreatSitePreviews({ retreat, photo, tm }: { retreat: RetreatData; photo: PreviewPhoto | null; tm: TranslationKeys['retreatMedia'] }) {
  const name = plainText(String(retreat.name ?? ''));
  const cut = name.lastIndexOf(' - ');
  const teachers = (retreat._teachers as Array<{ person?: { full_name?: string | null } | null }> | undefined) ?? [];
  const title = cut > 0 ? name.slice(0, cut) : name;
  const teacher = cut > 0 ? name.slice(cut + 3) : (teachers[0]?.person?.full_name ?? '');
  const desc = plainText(String(retreat.description || retreat.excerpt || ''));
  const tiers = (retreat._pricing_tiers as Array<{ name?: string; price?: number | string | null; currency?: string | null; is_active?: boolean }> | undefined) ?? [];
  const money = (v: number, cur: string) => new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 0 }).format(v);
  const rates = tiers.filter((t) => t.is_active !== false && t.name && t.price != null && t.price !== '')
    .map((t) => ({ name: String(t.name), price: money(Number(t.price), t.currency ?? 'USD') }));
  const fallbackImg = (retreat.feature_image_url as string | null) ?? (retreat.images as { large?: { url?: string } } | null)?.large?.url ?? null;

  const data: PreviewData = {
    title, teacher,
    start: (retreat.start_date as string | null) ?? null,
    end: (retreat.end_date as string | null) ?? null,
    paras: paragraphs(desc),
    photo: photo ?? (fallbackImg ? { src: fallbackImg, frame: null } : null),
    rates,
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tm.previewCalendar}</label>
        <CalendarRowPreview data={data} />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[2fr_3fr]">
        <div className="min-w-0 space-y-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tm.previewVertical}</label>
          <VerticalCardPreview data={data} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{tm.previewWeek}</label>
          <WeekCardPreview data={data} />
        </div>
      </div>
    </div>
  );
}
