'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Info } from 'lucide-react';
import { RoomDetailModal } from './room-detail-modal';
import { RoomCardFooter } from './room-card-footer';
import en, { type TranslationKeys } from '@/i18n/en';
import { GuestModal } from './guest-modal';
import type { RoomData, RoomCardMode, Occupant, GuestInfo } from './types';

interface RoomCardProps {
  room: RoomData;
  mode: RoomCardMode;
  isSelected?: boolean;
  availableBeds?: number;
  onSelect?: () => void;
  dict?: TranslationKeys;
  /** For one retreat: who is in which bed (taken beds show terra cotta). Leave out for the general view. */
  occupants?: Occupant[];
}

export function RoomCard({ room, mode, isSelected, availableBeds, onSelect, dict, occupants }: RoomCardProps) {
  const [guest, setGuest] = useState<GuestInfo | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [imgIndex, setImgIndex] = useState(0);
  const [fading, setFading] = useState(false);
  const hoverRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const images = room.galleryImages.length > 0 ? room.galleryImages : (room.heroImage ? [room.heroImage] : []);
  const hasMultipleImages = images.length > 1;

  const isUnavailable = mode === 'select' && availableBeds !== undefined && availableBeds === 0;

  // Hover crossfade: show each image for 3s, crossfade over 2s
  const startCrossfade = useCallback(() => {
    if (!hasMultipleImages) return;
    timerRef.current = setTimeout(() => {
      if (!hoverRef.current) return;
      setFading(true);
      setTimeout(() => {
        setImgIndex((prev) => (prev + 1) % images.length);
        setFading(false);
        if (hoverRef.current) startCrossfade();
      }, 2000); // 2s crossfade
    }, 3000); // 3s display
  }, [hasMultipleImages, images.length]);

  function handleMouseEnter() {
    hoverRef.current = true;
    startCrossfade();
  }

  function handleMouseLeave() {
    hoverRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
  }

  useEffect(() => {
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, []);

  const currentImg = images[imgIndex] ?? room.heroImage ?? '';
  const nextImg = images[(imgIndex + 1) % images.length] ?? currentImg;

  function openDetails(e: React.MouseEvent) {
    e.stopPropagation();
    setDetailOpen(true);
  }

  return (
    <>
      <div
        className={`bf-retreat-card ${isSelected ? 'bf-retreat-card-selected' : ''} ${
          isUnavailable ? 'bf-card-unavailable' : ''
        }`}
        style={{ position: 'relative' }}
      >
        {isUnavailable && (
          <div className="bf-card-unavailable-banner">UNAVAILABLE</div>
        )}
        {/* Card header: title + CHOOSE/DETAILS */}
        <div className="bf-card-header">
          <p className="bf-card-title">{room.name}</p>
          <div className="bf-card-header-actions">
            <button type="button" className="bf-card-details-btn ao-btn-fx--subtle" onClick={openDetails}>
              <Info className="h-3 w-3" /> Details
            </button>
            {mode === 'select' && !isUnavailable && (
              <button type="button" className="bf-card-choose-btn ao-btn-fx--strong" onClick={(e) => { e.stopPropagation(); onSelect?.(); }}>
                CHOOSE
              </button>
            )}
          </div>
        </div>

        {/* Image — clickable to open details, hover crossfade */}
        <div
          className="bf-card-img-container"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          onClick={openDetails}
          style={{ cursor: 'pointer' }}
        >
          {/* Next image underneath (always visible) */}
          {hasMultipleImages && (
            <div
              className="bf-retreat-card-img"
              style={{ backgroundImage: `url(${nextImg})`, zIndex: 0 }}
            />
          )}
          {/* Current image on top — fades out to reveal next */}
          <div
            className="bf-retreat-card-img"
            style={{ backgroundImage: `url(${currentImg})`, opacity: fading ? 0 : 1, transition: 'opacity 2s ease', zIndex: 1 }}
          />
        </div>

        {/* Footer: same data as the Rooms list (Geoff, 2026-Dec-07) */}
        <RoomCardFooter room={room} dict={dict ?? en} occupants={occupants} hideExtra={mode === 'select'} onGuestClick={setGuest} />
        {mode === 'select' && availableBeds !== undefined && (
          <p className="bf-retreat-card-spots" style={{ padding: '0 10px 8px' }}>
            {isUnavailable ? 'Fully booked' : `${availableBeds} beds available`}
          </p>
        )}
      </div>

      {detailOpen && (
        <RoomDetailModal room={room} dict={dict ?? en} occupants={occupants} onGuestClick={setGuest} onClose={() => setDetailOpen(false)} />
      )}
      <GuestModal guest={guest} dict={dict ?? en} onClose={() => setGuest(null)} />
    </>
  );
}
