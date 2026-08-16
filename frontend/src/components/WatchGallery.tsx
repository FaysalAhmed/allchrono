'use client';

import { useCallback, useEffect, useState } from 'react';

export default function WatchGallery({
  photos,
  brand,
  model,
}: {
  photos: string[];
  brand: string;
  model: string;
}) {
  const [active, setActive] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);

  const activePhoto = photos[active];

  const closeZoom = useCallback(() => setZoomOpen(false), []);

  useEffect(() => {
    if (!zoomOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') closeZoom();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomOpen, closeZoom]);

  if (photos.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-lg border border-slate-200 bg-white text-sm text-slate-400">
        No photo
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        aria-label="Open image viewer"
        onClick={() => setZoomOpen(true)}
        className="flex aspect-square w-full cursor-zoom-in items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activePhoto}
          alt={`${brand} ${model}`}
          className="h-full w-full object-cover"
        />
      </button>

      {photos.length > 1 && (
        <div className="flex gap-3" role="tablist" aria-label="Image thumbnails">
          {photos.map((photo, index) => (
            <button
              key={photo}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={`Show photo ${index + 1}`}
              onClick={() => setActive(index)}
              className={`flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border bg-white ${
                index === active
                  ? 'border-brand-600 ring-2 ring-brand-600/20'
                  : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photo}
                alt=""
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}

      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          onClick={closeZoom}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-6"
        >
          <div
            className="relative max-h-full max-w-4xl"
            onClick={(event) => event.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activePhoto}
              alt={`${brand} ${model} — enlarged view`}
              className="max-h-full max-w-full rounded-lg object-contain"
            />
            <button
              type="button"
              onClick={closeZoom}
              aria-label="Close image viewer"
              className="absolute -right-12 -top-12 rounded-full bg-white/20 p-2 text-white hover:bg-white/30"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
