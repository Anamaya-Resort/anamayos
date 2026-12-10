'use client';

import { useEffect, useRef } from 'react';
import { ExperienceCard, SiteCardScope, type Experience } from '@/modules/experiences';

/** Cards grid that tells the page around the frame how tall it is (so no scrollbar). */
export function ExperienceEmbed({ experiences, frame }: { experiences: Experience[]; frame: string | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.parent === window) return;
    const send = () => window.parent.postMessage({ type: 'ao-experiences-height', frame, height: Math.ceil(el.getBoundingClientRect().height) }, '*');
    const ro = new ResizeObserver(send);
    ro.observe(el);
    send();
    return () => ro.disconnect();
  }, [frame]);
  return (
    <div ref={ref}>
      <SiteCardScope grid embed>
        {experiences.map((e) => <ExperienceCard key={e.code} e={e} />)}
      </SiteCardScope>
    </div>
  );
}
