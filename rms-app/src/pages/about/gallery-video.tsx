import { useEffect, useRef } from "react";

/*
 * Gallery videos are large phone originals. Streaming several at once makes each stall and restart,
 * so they download one at a time, in page order, starting a little before the gallery is reached.
 * Each one starts moving only once it can play through without stopping; until then it shows its
 * first frame like a photograph.
 */
const queue: HTMLVideoElement[] = [];
let loading: HTMLVideoElement | null = null;

function loadNext() {
  if (loading) return;
  const next = queue.shift();
  if (!next) return;
  loading = next;
  const done = () => {
    next.removeEventListener("canplaythrough", done);
    next.removeEventListener("error", done);
    if (loading === next) loading = null;
    loadNext();
  };
  next.addEventListener("canplaythrough", done);
  next.addEventListener("error", done);
  next.preload = "auto";
  next.load();
}

function enqueue(video: HTMLVideoElement) {
  if (video === loading || queue.includes(video) || video.dataset.ready) return;
  queue.push(video);
  // Keep page order, so the first video in the gallery is ready first.
  queue.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  loadNext();
}

function forget(video: HTMLVideoElement) {
  const index = queue.indexOf(video);
  if (index >= 0) queue.splice(index, 1);
  if (loading === video) {
    loading = null;
    loadNext();
  }
}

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
    let visible = false;
    const playIfReady = () => {
      if (visible && element.dataset.ready) void element.play().catch(() => {});
    };
    const ready = () => {
      element.dataset.ready = "true";
      playIfReady();
    };
    element.addEventListener("canplaythrough", ready);
    // Start downloading well before the gallery scrolls into view.
    const approach = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          enqueue(element);
          approach.disconnect();
        }
      },
      { rootMargin: "800px 0px" },
    );
    // Play when mostly on screen; pause only once it has nearly left, so scrolling doesn't flicker it.
    const view = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio >= 0.5) {
          visible = true;
          playIfReady();
        } else if (entry.intersectionRatio < 0.1) {
          visible = false;
          element.pause();
        }
      },
      { threshold: [0, 0.1, 0.5] },
    );
    approach.observe(element);
    view.observe(element);
    return () => {
      approach.disconnect();
      view.disconnect();
      element.removeEventListener("canplaythrough", ready);
      forget(element);
    };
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
