'use client';

import { useMemo } from 'react';
import { SiteCardScope } from '@/modules/experiences';
import { parsePresentation, PresentationEditor, PresentationPlayer, routeUploader, type Presentation } from '@/modules/presentation';

/** The retreat's presentation: the shared builder on the left, how it plays on the site on the right. */
export function PresentationSection({ retreatId, value, name, title, onChange }: {
  retreatId: string;
  value: unknown;
  name: string;
  title: string;
  onChange: (p: Presentation) => void;
}) {
  const p = parsePresentation(value);
  const uploader = useMemo(() => routeUploader('/api/admin/retreat-media/presentation', retreatId), [retreatId]);
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <PresentationEditor slides={p.slides} mode={p.mode} uploader={uploader} title={title}
        onChange={(slides) => onChange({ ...p, slides })} onMode={(mode) => onChange({ ...p, mode })} />
      {p.slides.length > 0 && (
        <SiteCardScope>
          <div className="relative aspect-[3/2] overflow-hidden rounded-md border border-border bg-muted">
            <PresentationPlayer presentation={p} alt={name} />
          </div>
        </SiteCardScope>
      )}
    </div>
  );
}
