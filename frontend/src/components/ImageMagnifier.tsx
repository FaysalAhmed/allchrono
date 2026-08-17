'use client';

import { useRef, useState, useCallback, type MouseEvent } from 'react';

interface ImageMagnifierProps {
  src: string;
  alt: string;
  className?: string;
  zoomLevel?: number;
  lensSize?: number;
}

export default function ImageMagnifier({
  src,
  alt,
  className = '',
  zoomLevel = 2.5,
  lensSize = 150,
}: ImageMagnifierProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [showLens, setShowLens] = useState(false);
  const [lensPosition, setLensPosition] = useState({ x: 0, y: 0 });
  const [bgPosition, setBgPosition] = useState({ x: 0, y: 0 });

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const clampedX = Math.max(0, Math.min(x, rect.width));
      const clampedY = Math.max(0, Math.min(y, rect.height));

      const lensHalf = lensSize / 2;
      const bgW = rect.width * zoomLevel;
      const bgH = rect.height * zoomLevel;

      const bgX = -(clampedX * zoomLevel - lensHalf);
      const bgY = -(clampedY * zoomLevel - lensHalf);

      setLensPosition({ x: clampedX - lensHalf, y: clampedY - lensHalf });
      setBgPosition({ x: bgX, y: bgY });
    },
    [zoomLevel, lensSize],
  );

  return (
    <div
      ref={containerRef}
      className={`relative cursor-zoom-in overflow-hidden ${className}`}
      onMouseEnter={() => setShowLens(true)}
      onMouseLeave={() => setShowLens(false)}
      onMouseMove={handleMouseMove}
      data-testid="magnifier-container"
    >
      <img
        src={src}
        alt={alt}
        className="pointer-events-none h-full w-full object-cover select-none"
        draggable={false}
      />
      {showLens && (
        <div
          className="magnifier-lens pointer-events-none absolute z-10 rounded-full"
          style={{
            width: lensSize,
            height: lensSize,
            left: lensPosition.x,
            top: lensPosition.y,
            backgroundImage: `url(${src})`,
            backgroundSize: `${containerRef.current?.offsetWidth! * zoomLevel}px ${containerRef.current?.offsetHeight! * zoomLevel}px`,
            backgroundPosition: `${bgPosition.x}px ${bgPosition.y}px`,
          }}
          data-testid="magnifier-lens"
        />
      )}
    </div>
  );
}
