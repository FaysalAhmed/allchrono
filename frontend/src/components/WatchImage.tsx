'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';

interface WatchImageProps {
  src?: string | null;
  alt: string;
  fill?: boolean;
  className?: string;
  sizes?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}

export default function WatchImage({
  src,
  alt,
  fill = true,
  className,
  sizes,
  priority,
  width,
  height,
}: WatchImageProps) {
  const isMockUrl = (url?: string | null): boolean => {
    if (!url || typeof url !== 'string' || !url.trim()) return true;
    return (
      url.includes('images.allchrono.dev') ||
      url.includes('example.com') ||
      url.includes('via.placeholder.com')
    );
  };

  const initialSrc = isMockUrl(src)
    ? '/images/placeholder-watch.svg'
    : src!.trim();
  const [imgSrc, setImgSrc] = useState<string>(initialSrc);

  useEffect(() => {
    setImgSrc(isMockUrl(src) ? '/images/placeholder-watch.svg' : src!.trim());
  }, [src]);

  const isSvgOrLocal = imgSrc.endsWith('.svg') || imgSrc.startsWith('/images/');

  if (width && height && !fill) {
    return (
      <Image
        src={imgSrc}
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        unoptimized={isSvgOrLocal}
        onError={() => setImgSrc('/images/placeholder-watch.svg')}
        className={className}
      />
    );
  }

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill={fill}
      priority={priority}
      sizes={sizes}
      unoptimized={isSvgOrLocal}
      onError={() => setImgSrc('/images/placeholder-watch.svg')}
      className={className}
    />
  );
}
