import React, { useEffect, useState } from 'react';

interface CinematicMediaBackdropProps {
  /** Filename inside /media/cinematic/, e.g. "hero-universe.mp4" */
  filename: string;
  className?: string;
}

/**
 * Non-blocking atmospheric video backdrop for Higgsfield MAGI-2 loops.
 * Respects prefers-reduced-motion and hides silently if the media file
 * has not been uploaded yet (no 404 console spam or broken UI).
 */
export const CinematicMediaBackdrop: React.FC<CinematicMediaBackdropProps> = ({
  filename,
  className = '',
}) => {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    const url = `/media/cinematic/${filename}`;
    fetch(url, { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!cancelled && res.ok && ct.startsWith('video/')) {
          setAvailable(true);
        }
      })
      .catch(() => {
        /* Media not uploaded yet — WebGL / CSS fallback stays active */
      });

    return () => {
      cancelled = true;
    };
  }, [filename]);

  if (!available) return null;

  return (
    <video
      src={`/media/cinematic/${filename}`}
      autoPlay
      loop
      muted
      playsInline
      preload="none"
      aria-hidden="true"
      onError={() => setAvailable(false)}
      className={`pointer-events-none object-cover opacity-25 mix-blend-screen ${className}`}
    />
  );
};
