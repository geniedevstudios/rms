import { useEffect, useRef } from "react";

/**
 * A gallery video behaves like a moving photograph: silent, looping, inline on phones, and only
 * playing while it is on screen. With reduced motion it shows its first frame and stays still.
 */
export function GalleryVideo({ src, label }: { src: string; label: string }) {
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) void element.play().catch(() => {});
        else element.pause();
      },
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [src]);

  return (
    <video
      ref={video}
      // "#t=0.1" makes phones paint the first frame instead of a blank box before playing.
      src={`${src}#t=0.1`}
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label || undefined}
      disablePictureInPicture
    />
  );
}
