import { useEffect, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import type { VenuePhoto } from '../types';

interface VenuePhotoGalleryProps {
  photos: VenuePhoto[];
}

export function VenuePhotoGallery({ photos }: VenuePhotoGalleryProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<VenuePhoto | null>(null);

  useEffect(() => {
    if (!lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto]);

  if (photos.length === 0) return null;

  const scrollToIndex = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(photos.length - 1, nextIdx));
    setActiveIndex(clamped);
    const container = scrollRef.current;
    if (!container) return;
    const child = container.children[clamped] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container) return;
    const width = container.clientWidth || 1;
    const idx = Math.round(container.scrollLeft / (width * 0.85));
    setActiveIndex(Math.max(0, Math.min(photos.length - 1, idx)));
  };

  return (
    <div className="mt-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600">
          <Images className="h-4 w-4" />
          Event Venue Photos ({activeIndex + 1} / {photos.length})
        </div>

        {photos.length > 1 && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              isIconOnly
              size="sm"
              variant="secondary"
              aria-label="Previous venue photo"
              isDisabled={activeIndex === 0}
              onPress={() => scrollToIndex(activeIndex - 1)}
              className="h-8 w-8 rounded-full bg-white text-slate-700 ring-1 ring-slate-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              isIconOnly
              size="sm"
              variant="secondary"
              aria-label="Next venue photo"
              isDisabled={activeIndex === photos.length - 1}
              onPress={() => scrollToIndex(activeIndex + 1)}
              className="h-8 w-8 rounded-full bg-white text-slate-700 ring-1 ring-slate-200"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Horizontal Touch-Swipeable Rolling Gallery */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
        style={{ scrollbarWidth: 'thin' }}
      >
        {photos.map((photo) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setLightboxPhoto(photo)}
            className="group relative w-[85%] shrink-0 snap-center overflow-hidden rounded-2xl border border-amber-200/80 bg-white text-left shadow-xs transition hover:shadow-md sm:w-[48%] md:w-[38%]"
          >
            <img
              src={photo.imageDataUrl}
              alt={photo.caption || 'Event venue'}
              className="h-44 w-full object-cover transition duration-300 group-hover:scale-105"
            />
            {photo.caption && (
              <div className="bg-white/95 px-3 py-2 text-xs font-semibold text-slate-700">
                {photo.caption}
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Dot Indicators */}
      {photos.length > 1 && (
        <div className="flex items-center justify-center gap-1.5">
          {photos.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              aria-label={`View venue photo ${idx + 1}`}
              onClick={() => scrollToIndex(idx)}
              className={`h-2 rounded-full transition-all ${
                idx === activeIndex ? 'w-5 bg-rose-500' : 'w-2 bg-amber-300'
              }`}
            />
          ))}
        </div>
      )}

      {/* Full-Size Lightbox Modal */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Event venue photo preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-h-[90dvh] w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-white bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1">
              <p className="truncate text-sm font-bold text-slate-900">
                {lightboxPhoto.caption || 'Event Venue Photo'}
              </p>
              <Button
                type="button"
                isIconOnly
                variant="ghost"
                aria-label="Close photo preview"
                onPress={() => setLightboxPhoto(null)}
                className="rounded-full text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </Button>
            </div>
            <img
              src={lightboxPhoto.imageDataUrl}
              alt={lightboxPhoto.caption || 'Event venue'}
              className="max-h-[75dvh] w-full rounded-2xl bg-slate-100 object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
