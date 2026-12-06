'use client';

import { Group, Rect, Text, Line } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { BED_PRESETS, type LayoutBedPlacement } from './types';
import type { RoomBed } from './room-builder-shell';

interface BedShapeProps {
  placement: LayoutBedPlacement;
  bed: RoomBed;
  scale: number;
  panX: number;
  panY: number;
  isSelected: boolean;
  onSelect: () => void;
  /** The bed's name text is selected on its own (rotate with [ ], resize with +/-). */
  labelSelected?: boolean;
  onSelectLabel?: () => void;
  onDragMove?: (e: KonvaEventObject<DragEvent>) => void;
  onDragEnd: (x: number, y: number) => void;
  onRotate: (rotation: number) => void;
  onStartRename?: (screenX: number, screenY: number, width: number) => void;
  fontFamily?: string;
  draggable: boolean;
  placementId?: string;
}

import { measureText } from './text-measure';
import { BED_FILL, BED_STROKE, SELECT_COLOR, PILLOW_FILL, PILLOW_STROKE, TEXT_SECONDARY } from './colors';

const BUNK_TOP_DASH = [4, 3];

export function BedShape({
  placement, bed, scale, panX, panY, isSelected,
  labelSelected, onSelectLabel,
  onSelect, onDragMove, onDragEnd, onRotate, onStartRename, fontFamily,
  draggable, placementId,
}: BedShapeProps) {
  const preset = BED_PRESETS.find((p) => p.type === bed.bedType);
  if (!preset) return null;

  const w = preset.width * scale;
  const h = preset.length * scale;
  const cx = placement.x * scale + panX + w / 2;
  const cy = placement.y * scale + panY + h / 2;

  const isBunkTop = bed.bedType === 'bunk_top';
  const pillowCount = preset.pillows;

  const pillowH = Math.min(h * 0.15, 0.25 * scale) * 1.3;
  const pillowPad = w * 0.06;
  const pillowWBase = pillowCount === 2 ? (w - pillowPad * 3) / 2 : w - pillowPad * 2;
  const pillowW = pillowWBase * 0.8;
  const pillowOffsetX1 = pillowPad + (pillowWBase - pillowW) / 2;
  const pillowOffsetX2 = pillowPad * 2 + pillowWBase + (pillowWBase - pillowW) / 2;
  const pillowY = pillowPad;
  const pillowRadius = Math.min(pillowW * 0.2, pillowH * 0.3);

  const labelFs = Math.max(9, Math.min(12, w * 0.12)) * (placement.labelScale ?? 1);
  const codeFs = labelFs * 0.85;
  const labelW = Math.max(w, measureText(bed.label, labelFs, fontFamily ?? 'Arial', 'normal') + 6, measureText(bed.code ?? '', codeFs, fontFamily ?? 'Arial', 'bold') + 6);
  const labelH = bed.code ? labelFs * 1.15 + codeFs : labelFs;

  return (
    <Group
      x={cx} y={cy}
      offsetX={w / 2} offsetY={h / 2}
      rotation={placement.rotation}
      draggable={draggable}
      data-placement-id={placementId}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={onDragMove}
      onDragEnd={(e) => {
        const newCx = e.target.x();
        const newCy = e.target.y();
        const newX = (newCx - w / 2 - panX) / scale;
        const newY = (newCy - h / 2 - panY) / scale;
        onDragEnd(newX, newY);
      }}
      onDblClick={() => {
        const newRotation = (Math.round((placement.rotation + 45) / 45) * 45) % 360;
        onRotate(newRotation);
      }}
    >
      <Rect x={0} y={0} width={w} height={h}
        fill={BED_FILL}
        stroke={isSelected ? SELECT_COLOR : BED_STROKE}
        strokeWidth={isSelected ? 2 : 1}
        cornerRadius={2}
        dash={isBunkTop ? BUNK_TOP_DASH : undefined}
      />

      {pillowCount >= 1 && (
        <Rect x={pillowOffsetX1} y={pillowY} width={pillowW} height={pillowH}
          fill={PILLOW_FILL} stroke={PILLOW_STROKE} strokeWidth={0.5} cornerRadius={pillowRadius} />
      )}
      {pillowCount === 2 && (
        <Rect x={pillowOffsetX2} y={pillowY} width={pillowW} height={pillowH}
          fill={PILLOW_FILL} stroke={PILLOW_STROKE} strokeWidth={0.5} cornerRadius={pillowRadius} />
      )}

      {/* Bed label — double-click to start inline rename */}
      {/* Bed Name, with the Bed Code centred underneath. Turns about its own centre, separately
          from the bed; click selects just the text. */}
      <Group x={w / 2} y={h * 0.62} offsetX={labelW / 2} offsetY={labelH / 2}
        rotation={placement.labelRotation ?? 0}
        onClick={(e) => { if (!onSelectLabel) return; e.cancelBubble = true; onSelectLabel(); }}
        onTap={(e) => { if (!onSelectLabel) return; e.cancelBubble = true; onSelectLabel(); }}>
      {bed.code && (
        <Text x={0} y={labelFs * 1.15} width={labelW} wrap="none" text={bed.code}
          fontSize={codeFs} fontFamily={fontFamily ?? 'Arial'} fontStyle="bold"
          fill={labelSelected ? SELECT_COLOR : TEXT_SECONDARY} align="center" />
      )}
      <Text
        x={0} y={0}
        width={labelW}
        wrap="none"
        text={bed.label}
        fontSize={labelFs}
        fontFamily={fontFamily ?? 'Arial'}
        fill={labelSelected ? SELECT_COLOR : TEXT_SECONDARY} align="center"
        onDblClick={(e) => {
          e.cancelBubble = true;
          if (!onStartRename) return;
          // Get absolute screen position of this text
          const stage = e.target.getStage();
          if (!stage) return;
          const container = stage.container().getBoundingClientRect();
          const absPos = e.target.getAbsolutePosition();
          onStartRename(
            absPos.x + container.left,
            absPos.y + container.top,
            w,
          );
        }}
      />
      </Group>

      {isSelected && (
        <Group>
          <Line points={[w / 2, h, w / 2, h + 12]} stroke={SELECT_COLOR} strokeWidth={1} />
          <Rect x={w / 2 - 4} y={h + 8} width={8} height={8} fill={SELECT_COLOR} cornerRadius={4}
            onMouseEnter={(e) => { e.target.getStage()!.container().style.cursor = 'grab'; }}
            onMouseLeave={(e) => { e.target.getStage()!.container().style.cursor = 'default'; }}
          />
        </Group>
      )}
    </Group>
  );
}
