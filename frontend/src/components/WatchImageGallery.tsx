'use client';

import { useState, useCallback, useEffect } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import Thumbnails from 'yet-another-react-lightbox/plugins/thumbnails';
import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/thumbnails.css';
import ImageMagnifier from './ImageMagnifier';

interface WatchImageGalleryProps {
  photos: string[];
  brand: string;
  model: string;
  passport?: boolean;
}

export default function WatchImageGallery({
  photos,
  brand,
  model,
  passport = false,
}: WatchImageGalleryProps) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const alt = `${brand} ${model}`;

  const handleThumbnailClick = useCallback((index: number) => {
    setActiveIndex(index);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxOpen) return;

      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, photos.length]);

  if (!photos || photos.length === 0) {
    return (
      <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded border border-[#EAEAEA] bg-brand-paper shadow-sm">
        <img
          src="/images/placeholder-watch.svg"
          alt={alt}
          className="h-full w-full object-contain p-8 opacity-60"
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Main Image with Magnifier */}
      <div
        className="relative flex aspect-square items-center justify-center overflow-hidden rounded border border-[#EAEAEA] bg-brand-paper shadow-sm"
        onClick={() => setLightboxOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') setLightboxOpen(true);
        }}
        data-testid="gallery-main-image"
      >
        <ImageMagnifier
          src={photos[activeIndex]}
          alt={`${alt} — photo ${activeIndex + 1}`}
          className="h-full w-full"
        />

        {/* Authenticated Passport Badge */}
        {passport && (
          <div className="absolute top-4 left-4 flex items-center gap-1.5 rounded bg-brand-emerald-deep px-3 py-1.5 text-xs font-semibold text-brand-gold border border-brand-gold-muted/40 shadow-md font-mono z-20">
            <span className="h-2 w-2 rounded-full bg-brand-gold animate-pulse" />
            <span>AUTHENTICATED PASSPORT</span>
          </div>
        )}

        {/* Photo Count Indicator */}
        {photos.length > 1 && (
          <div className="absolute bottom-3 right-3 rounded bg-black/60 px-2.5 py-1 text-xs font-mono text-white z-20">
            {activeIndex + 1} / {photos.length}
          </div>
        )}

        {/* Click to expand hint */}
        <div className="absolute bottom-3 left-3 rounded bg-black/60 px-2.5 py-1 text-[10px] font-mono text-white/80 z-20 flex items-center gap-1.5">
          <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
          </svg>
          Click to enlarge
        </div>
      </div>

      {/* Thumbnail Strip */}
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin" data-testid="thumbnail-strip">
          {photos.map((photo, index) => (
            <button
              key={index}
              onClick={() => handleThumbnailClick(index)}
              className={`relative h-16 w-16 shrink-0 overflow-hidden rounded border-2 transition-all duration-200 ${
                index === activeIndex
                  ? 'border-brand-gold shadow-md ring-1 ring-brand-gold/30'
                  : 'border-[#EAEAEA] opacity-60 hover:opacity-100 hover:border-brand-stone'
              }`}
              data-testid={`thumbnail-${index}`}
              aria-label={`View photo ${index + 1}`}
            >
              <img
                src={photo}
                alt={`${alt} thumbnail ${index + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      <Lightbox
        open={lightboxOpen}
        close={() => setLightboxOpen(false)}
        index={activeIndex}
        on={{ view: ({ index }: { index: number }) => setActiveIndex(index) }}
        slides={photos.map((photo) => ({ src: photo }))}
        plugins={[Zoom, Thumbnails]}
        zoom={{
          maxZoomPixelRatio: 3,
        }}
        thumbnails={{
          position: 'bottom',
          width: 80,
          height: 80,
          border: 2,
          borderRadius: 4,
          padding: 4,
          gap: 8,
        }}
        labels={{
          'Zoom in': 'Zoom in',
          'Zoom out': 'Zoom out',
          Close: 'Close',
          'Next': 'Next photo',
          'Previous': 'Previous photo',
        }}
        carousel={{
          finite: photos.length <= 1,
        }}
      />
    </div>
  );
}
