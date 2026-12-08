'use client';

import { useEffect, useRef } from 'react';

import type { TranslationKeys } from '@/i18n/en';
import type { PlannerEvent } from './types';
import { DayColumn, type PlannerCardActions } from './day-column';
import { PX_PER_MIN, todayStr, timeToPx, ROW_MIN } from './utils';
import { weekdayAbbr } from './format';
import { TimeAxis } from './time-axis';

interface TimeGridProps extends PlannerCardActions {
  dates: string[];
  events: PlannerEvent[];
  dict: TranslationKeys;
  onCreateAt: (date: string, startMin: number) => void;
  /** Show the weekday+date header row (week view). Day view hides it. */
  showHeader?: boolean;
  /** Vertical density (pixels per minute) for the current view. */
  pxPerMin?: number;
}

export function TimeGrid({
  dates,
  events,
  dict,
  onCreateAt,
  showHeader = true,
  pxPerMin = PX_PER_MIN,
  ...actions
}: TimeGridProps) {
  const today = todayStr();

  // Open scrolled to the first scheduled item (Geoff, 2026-Dec-08), once per date range so edits don't jump
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrolledFor = useRef('');
  const rangeKey = dates.join(',');
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || scrolledFor.current === rangeKey) return;
    const inRange = events.filter((e) => dates.includes(e.date));
    if (inRange.length === 0) return;
    scrolledFor.current = rangeKey;
    const first = Math.min(...inRange.map((e) => e.startMin));
    el.scrollTop = Math.max(0, timeToPx(first - ROW_MIN, pxPerMin));
  }, [rangeKey, dates, events, pxPerMin]);

  return (
    <div ref={scrollRef} className="max-h-[calc(100vh-15rem)] overflow-auto rounded-lg border border-border bg-card">
      <div className="min-w-max">
        {/* Header row */}
        {showHeader && (
          <div className="sticky top-0 z-40 flex bg-card/95 backdrop-blur">
            <div className="sticky left-0 z-10 w-14 shrink-0 border-b border-r border-border bg-card" />
            {dates.map((d) => {
              const isToday = d === today;
              return (
                <div
                  key={d}
                  className={`min-w-[7.5rem] flex-1 border-b border-l border-border py-1.5 text-center ${
                    isToday ? 'bg-brand-highlight/10' : ''
                  }`}
                >
                  <div className="text-[10px] font-medium uppercase text-muted-foreground">
                    {weekdayAbbr(dict, d)}
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      isToday ? 'text-brand-btn' : 'text-foreground'
                    }`}
                  >
                    {Number(d.slice(-2))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Body row: time axis + day columns */}
        <div className="flex">
          <TimeAxis dict={dict} pxPerMin={pxPerMin} />

          {dates.map((d) => (
            <DayColumn
              key={d}
              date={d}
              events={events.filter((e) => e.date === d)}
              dict={dict}
              onCreateAt={onCreateAt}
              pxPerMin={pxPerMin}
              {...actions}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
