'use client';

import { useState } from 'react';
import { Layer, Group, Rect, Text } from 'react-konva';
import { BED_PRESETS, type LayoutJson } from '../types';
import { SELECT_COLOR, OCCUPIED_FILL, OCCUPIED_TEXT, OCCUPIED_BRAND_FILL, OCCUPIED_BRAND_TEXT } from '../colors';
import { playButtonSound } from '@/lib/button-effects';

export interface BedOccupancy {
  bedId: string;
  guestName?: string;
  /** A queen shared by two guests: [left name, right name], drawn as two halves. */
  halves?: [string, string];
}

interface BookingOverlayProps {
  layoutJson: LayoutJson;
  beds: Array<{ id: string; label: string; bedType: string; capacity: number }>;
  occupancy: BedOccupancy[];
  scale: number;
  offsetX: number;
  offsetY: number;
  selectedBedId?: string | null;
  onBedClick?: (bedId: string) => void;
  /** 'brand' = occupied beds darkened terra cotta, no label (room-card snapshots) */
  occupiedTone?: 'grey' | 'brand';
  /** Brand tone: write the bed name, code and guest name in light text on taken beds */
  showOccupiedText?: boolean;
  /** Click a taken bed (e.g. to open the guest) */
  onOccupiedClick?: (bedId: string) => void;
}

// Terra cotta brand button color (matches --brand-btn token in globals.css).
// Konva can't read CSS vars, so we hard-code the palette here.
const HOVER_FILL = '#A35B4E';
const HOVER_FILL_OPACITY = 0.7;

/**
 * Booking overlay layer — renders on top of the base room renderer.
 * - Occupied beds: grey + "OCCUPIED" text, not clickable.
 * - Available beds: invisible by default, terra cotta on hover, ring when selected.
 * - Click on available bed: plays the AO click sound + fires onBedClick.
 */
export function BookingOverlay({
  layoutJson, beds, occupancy, scale, offsetX: ox, offsetY: oy,
  selectedBedId, onBedClick, occupiedTone = 'grey', showOccupiedText = false, onOccupiedClick,
}: BookingOverlayProps) {
  const allBeds = layoutJson.beds ?? [];
  const occupancyMap = new Map(occupancy.map((o) => [o.bedId, o.guestName]));
  const halvesMap = new Map(occupancy.filter((o) => o.halves).map((o) => [o.bedId, o.halves!]));
  const [hoveredBedId, setHoveredBedId] = useState<string | null>(null);

  return (
    <Layer>
      {allBeds.map((bp) => {
        const bed = beds.find((b) => b.id === bp.bedId);
        if (!bed) return null;
        const preset = BED_PRESETS.find((p) => p.type === bed.bedType);
        if (!preset) return null;

        const isOccupied = occupancyMap.has(bp.bedId);
        const guestName = occupancyMap.get(bp.bedId);
        const isSelected = selectedBedId === bp.bedId;
        const isHovered = hoveredBedId === bp.bedId;
        const isInteractive = !isOccupied && !!onBedClick;

        const w = preset.width * scale, h = preset.length * scale;
        const cx = bp.x * scale + ox + w / 2, cy = bp.y * scale + oy + h / 2;

        const handleClick = () => {
          if (isOccupied && onOccupiedClick) { onOccupiedClick(bp.bedId); return; }
          if (!isInteractive) return;
          playButtonSound();
          onBedClick?.(bp.bedId);
        };

        return (
          <Group
            key={`booking-${bp.id}`}
            x={cx}
            y={cy}
            offsetX={w / 2}
            offsetY={h / 2}
            rotation={bp.rotation}
            onClick={handleClick}
            onTap={handleClick}
            onMouseEnter={(e) => {
              if (isInteractive) {
                setHoveredBedId(bp.bedId);
                e.target.getStage()!.container().style.cursor = 'pointer';
              } else if (isOccupied) {
                e.target.getStage()!.container().style.cursor = onOccupiedClick ? 'pointer' : 'not-allowed';
              }
            }}
            onMouseLeave={(e) => {
              if (hoveredBedId === bp.bedId) setHoveredBedId(null);
              e.target.getStage()!.container().style.cursor = 'default';
            }}
          >
            {/* Clickable hit area (transparent) so available beds register hover/click */}
            <Rect width={w} height={h} fill="transparent" />

            {/* Hover fill — only for available beds */}
            {isInteractive && isHovered && !isSelected && (
              <Rect
                width={w}
                height={h}
                fill={HOVER_FILL}
                opacity={HOVER_FILL_OPACITY}
                cornerRadius={2}
              />
            )}

            {/* Occupied: grey overlay + text */}
            {isOccupied && occupiedTone === 'brand' && (
              <Rect width={w} height={h} fill={OCCUPIED_BRAND_FILL} opacity={0.92} cornerRadius={2} stroke={OCCUPIED_BRAND_TEXT} strokeWidth={0.5} />
            )}
            {isOccupied && occupiedTone === 'brand' && halvesMap.has(bp.bedId) && (
              <Rect x={w / 2 - 0.5} y={h * 0.06} width={1} height={h * 0.88} fill={OCCUPIED_BRAND_TEXT} opacity={0.6} />
            )}
            {isOccupied && occupiedTone === 'brand' && showOccupiedText && halvesMap.has(bp.bedId) && (() => {
              // Queen Double: each guest's name on their own half.
              const fs = Math.max(6, Math.min(10, w * 0.07)) * (bp.labelScale ?? 1);
              const code = (bed as { code?: string | null }).code;
              const [left, right] = halvesMap.get(bp.bedId)!;
              return (
                <>
                  <Text x={0} y={h * 0.2} width={w} align="center" text={[bed.label, code ?? ''].filter(Boolean).join(' ')} fontSize={fs * 0.9} fill={OCCUPIED_BRAND_TEXT} />
                  {[left, right].map((n, i) => (
                    <Text key={i} x={i * (w / 2) + 2} y={h * 0.5} width={w / 2 - 4} align="center" text={n} wrap="word"
                      fontSize={fs} fontStyle="bold" fill={OCCUPIED_BRAND_TEXT} />
                  ))}
                </>
              );
            })()}
            {isOccupied && occupiedTone === 'brand' && showOccupiedText && !halvesMap.has(bp.bedId) && (() => {
              const fs = Math.max(7, Math.min(11, w * 0.1)) * (bp.labelScale ?? 1);
              const code = (bed as { code?: string | null }).code;
              const lines = [bed.label, code ?? '', guestName ?? ''].filter(Boolean);
              return (
                <Group x={w / 2} y={h * 0.58} offsetX={w} offsetY={(lines.length * fs * 1.2) / 2} rotation={bp.labelRotation ?? 0}>
                  {lines.map((ln, i) => (
                    <Text key={i} x={0} y={i * fs * 1.2} width={w * 2} wrap="none" align="center" text={ln}
                      fontSize={i === 2 ? fs * 1.05 : fs * (i === 1 ? 0.85 : 1)} fontStyle={i === 0 ? 'normal' : 'bold'}
                      fill={OCCUPIED_BRAND_TEXT} />
                  ))}
                </Group>
              );
            })()}
            {isOccupied && occupiedTone === 'grey' && (
              <>
                <Rect width={w} height={h} fill={OCCUPIED_FILL} opacity={0.85} cornerRadius={2} />
                <Text x={0} y={h * 0.35} width={w} text="OCCUPIED"
                  fontSize={Math.max(7, Math.min(10, w * 0.09))} fill={OCCUPIED_TEXT}
                  fontStyle="bold" align="center" />
                {halvesMap.has(bp.bedId) && (
                  <Rect x={w / 2 - 0.5} y={h * 0.06} width={1} height={h * 0.88} fill={OCCUPIED_TEXT} opacity={0.5} />
                )}
                {halvesMap.has(bp.bedId) && halvesMap.get(bp.bedId)!.map((n, i) => (
                  <Text key={i} x={i * (w / 2) + 2} y={h * 0.52} width={w / 2 - 4} text={n}
                    fontSize={Math.max(6, Math.min(8, w * 0.06))} fill={OCCUPIED_TEXT} fontStyle="italic" align="center" wrap="word" />
                ))}
                {guestName && !halvesMap.has(bp.bedId) && (
                  <Text x={0} y={h * 0.52} width={w} text={guestName}
                    fontSize={Math.max(6, Math.min(8, w * 0.07))} fill={OCCUPIED_TEXT}
                    fontStyle="italic" align="center" />
                )}
              </>
            )}

            {/* Selected ring — terra cotta to match hover */}
            {isSelected && (
              <Rect
                width={w}
                height={h}
                fill={HOVER_FILL}
                opacity={0.35}
                stroke={HOVER_FILL}
                strokeWidth={3}
                cornerRadius={2}
              />
            )}

            {/* Selection highlight border (legacy color) — kept as a thin extra ring on top */}
            {isSelected && (
              <Rect width={w} height={h} fill="transparent"
                stroke={SELECT_COLOR} strokeWidth={1} cornerRadius={2} />
            )}
          </Group>
        );
      })}
    </Layer>
  );
}
