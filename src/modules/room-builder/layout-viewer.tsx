'use client';

import { Stage, Layer, Rect } from 'react-konva';
import { RoomLayoutContainer } from './room-layout-container';
import { RoomBaseRenderer } from './room-base-renderer';
import { BookingOverlay, type BedOccupancy } from './overlays/booking-overlay';
import { type LayoutJson, type LayoutUnit } from './types';
import { CANVAS_BG } from './colors';
import { mergeQueenPairs } from './queen-pairs';

// Re-export for backward compatibility
export type { BedOccupancy };

interface LayoutViewerProps {
  layoutJson: LayoutJson;
  unit: LayoutUnit;
  beds: Array<{ id: string; label: string; bedType: string; capacity: number; code?: string | null }>;
  /** Queen Shared pairs [first, second]: drawn as one queen */
  queenPairs?: Array<[string, string]>;
  occupancy?: BedOccupancy[];
  onBedClick?: (bedId: string) => void;
  selectedBedId?: string | null;
  /** Occupied-bed look: 'grey' (booking picker) or 'brand' terra cotta (room cards) */
  occupiedTone?: 'grey' | 'brand';
  /** Sizing for small embeds (room cards) */
  aspectRatio?: number;
  maxHeight?: number;
  minHeight?: number;
  /** Bed names/codes on beds (off for small card snapshots) */
  showBedLabels?: boolean;
  /** No text at all (small snapshots) */
  textless?: boolean;
  /** Light text (bed + guest) on taken beds, brand tone only */
  showOccupiedText?: boolean;
  onOccupiedClick?: (bedId: string) => void;
}

/**
 * Read-only room layout viewer. Uses the shared RoomBaseRenderer + BookingOverlay.
 * Drop-in replacement for the old monolithic LayoutViewer.
 */
export function LayoutViewer({ layoutJson, beds: rawBeds, queenPairs, occupancy = [], onBedClick, selectedBedId, occupiedTone, aspectRatio, maxHeight, minHeight, showBedLabels, textless, showOccupiedText, onOccupiedClick }: LayoutViewerProps) {
  const beds = mergeQueenPairs(rawBeds, queenPairs);
  // Note: `unit` is accepted for backward compat but not used — base renderer auto-scales
  return (
    <RoomLayoutContainer layoutJson={layoutJson} beds={beds} aspectRatio={aspectRatio} maxHeight={maxHeight} minHeight={minHeight}>
      {({ width, height, scale, offsetX, offsetY }) => (
        <Stage width={width || 1} height={height || 1}>
          <Layer listening={false}>
            <Rect x={0} y={0} width={width} height={height} fill={CANVAS_BG} />
          </Layer>
          <RoomBaseRenderer
            layoutJson={layoutJson}
            beds={beds}
            scale={scale}
            offsetX={offsetX}
            offsetY={offsetY}
            resortConfig={layoutJson.resortConfig}
            showBedLabels={showBedLabels}
            textless={textless}
          >
            {(occupancy.length > 0 || onBedClick || selectedBedId || onOccupiedClick) && (
              <BookingOverlay
                layoutJson={layoutJson}
                beds={beds}
                occupancy={occupancy}
                scale={scale}
                offsetX={offsetX}
                offsetY={offsetY}
                selectedBedId={selectedBedId}
                onBedClick={onBedClick}
                occupiedTone={occupiedTone}
                showOccupiedText={showOccupiedText}
                onOccupiedClick={onOccupiedClick}
              />
            )}
          </RoomBaseRenderer>
        </Stage>
      )}
    </RoomLayoutContainer>
  );
}
