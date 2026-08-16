'use client';

import { useEffect, useState } from 'react';
import { WATCH_PLACEHOLDER } from '@/components/WatchImage';

function GalleryImage({
  src,
  alt,
  className,
  onClick,
}: {
  src: string;
  alt: string;
  className?: string;
  onClick?: () => void;
}) {
  const [failed, setFailed] = useState(false);
  const resolved = !src || failed ? WATCH_PLACEHOLDER : src;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={resolved}
      alt={alt}
      className={className}
      onClick={onClick}
      onError={() => setFailed(true)}
    />
  );
}

export default function WatchGallery({
  photos,
  alt,
}: {
  photos: string[];
  alt: string;
}) {
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  const count = photos.length;
  const current = photos[selected];

  useEffect(() => {
    if (!zoomed) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setZoomed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomed]);

  if (count === 0) {
    return (
      <div className="aspect-square overflow-hidden rounded-lg border border-slate-200 bg-white">
        <GalleryImage
          src=""
          alt={alt}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const step = (delta: number) =>
    setSelected((previous) => (previous + delta + count) % count);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-white">
        <GalleryImage
          src={current}
          alt={`${alt} — photo ${selected + 1} of ${count}`}
          className="aspect-square w-full cursor-zoom-in object-cover"
          onClick={() => setZoomed(true)}
        />
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => step(-1)}
              className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-2 text-slate-700 shadow hover:bg-white"
            >
              ‹
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => step(1)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/80 p-2 text-slate-700 shadow hover:bg-white"
            >
              ›
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div
          className="flex gap-2 overflow-x-auto"
          role="tablist"
          aria-label="Photo thumbnails"
        >
          {photos.map((photo, index) => (
            <button
              key={photo}
              type="button"
              role="tab"
              aria-selected={index === selected}
              aria-label={`Show photo ${index + 1}`}
              onClick={() => setSelected(index)}
              className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                index === selected
                  ? 'border-brand-600'
                  : 'border-transparent hover:border-slate-300'
              }`}
            >
              <GalleryImage
                src={photo}
                alt=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {zoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed photo"
          onClick={() => setZoomed(false)}
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/90 p-4"
        >
          <GalleryImage
            src={current}
            alt={`${alt} — enlarged`}
            className="max-h-full max-w-full object-contain"
          />
          <button
            type="button"
            aria-label="Close zoom"
            className="absolute right-4 top-4 rounded-full bg-white/20 p-3 text-white hover:bg-white/30"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
