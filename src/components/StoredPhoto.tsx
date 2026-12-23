import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../store/idbMedia';

interface StoredPhotoProps {
  mediaRef: string;
  alt: string;
  className?: string;
}

export const StoredPhoto: React.FC<StoredPhotoProps> = ({ mediaRef, alt, className = '' }) => {
  const [src, setSrc] = useState<string>(mediaRef.startsWith('idb:') ? '' : mediaRef);

  useEffect(() => {
    let active = true;
    if (!mediaRef.startsWith('idb:')) {
      setSrc(mediaRef);
      return;
    }
    resolveMediaUrl(mediaRef).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [mediaRef]);

  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-white/10 text-xs text-white/60 ${className}`}>
        Loading photo…
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} />;
};
