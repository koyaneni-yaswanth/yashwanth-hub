import React from 'react';

interface CinematicMediaBackdropProps {
  /** Filename inside /media/cinematic/, e.g. "hero-universe.mp4" */
  filename: string;
  /** Set true once matching MP4 assets are uploaded into public/media/cinematic/ */
  hasUploadedMedia?: boolean;
  className?: string;
}

/**
 * Non-blocking atmospheric backdrop for Higgsfield MAGI-2 loops.
 * Renders a zero-network CSS radial lighting stage by default so missing
 * optional MP4s never trigger 404/aborted network errors, and upgrades to
 * <video> playback when `hasUploadedMedia` is enabled.
 */
export const CinematicMediaBackdrop: React.FC<CinematicMediaBackdropProps> = ({
  filename,
  hasUploadedMedia = false,
  className = '',
}) => {
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!hasUploadedMedia || reducedMotion) {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none cinematic-stage-glow ${className}`}
      />
    );
  }

  return (
    <video
      src={`/media/cinematic/${filename}`}
      autoPlay
      loop
      muted
      playsInline
      preload="none"
      aria-hidden="true"
      className={`pointer-events-none object-cover opacity-25 mix-blend-screen ${className}`}
    />
  );
};
