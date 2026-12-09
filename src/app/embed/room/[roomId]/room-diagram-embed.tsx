'use client';

import { useEffect, useState } from 'react';
import { LayoutViewer } from '@/modules/room-builder/layout-viewer';
import type { LayoutJson } from '@/modules/room-builder/types';

interface Props {
  roomId: string;
  layoutJson: LayoutJson;
  beds: Array<{ id: string; label: string; bedType: string; capacity: number; code?: string | null }>;
  queenPairs: Array<[string, string]>;
  occupied: string[];
  selected: string | null;
}

/** Fills the frame with the room diagram; a click on a free bed is sent to the page holding the frame. */
export function RoomDiagramEmbed({ roomId, layoutJson, beds, queenPairs, occupied, selected }: Props) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [sel, setSel] = useState(selected);
  useEffect(() => {
    const fit = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const pick = (bedId: string) => {
    setSel(bedId);
    const bed = beds.find((b) => b.id === bedId);
    window.parent.postMessage({ type: 'ao-bed', roomId, bedId, label: [bed?.label, bed?.code].filter(Boolean).join(' ') }, '*');
  };

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#ffffff' }}>
      {size && (
        <LayoutViewer
          layoutJson={layoutJson}
          unit="meters"
          beds={beds}
          queenPairs={queenPairs}
          occupancy={occupied.map((bedId) => ({ bedId }))}
          onBedClick={pick}
          selectedBedId={sel}
          aspectRatio={size.h / Math.max(1, size.w)}
          maxHeight={size.h}
          minHeight={size.h}
        />
      )}
    </div>
  );
}
