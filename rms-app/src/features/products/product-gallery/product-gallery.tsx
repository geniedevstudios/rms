import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { optimizedImage } from "../../../shared/media-url.mjs";
import "./product-gallery.styles.css";

export function productFrames(piece: {
  image: string;
  hoverImage?: string;
  gallery?: string[];
}) {
  return [piece.image, piece.hoverImage, ...(piece.gallery ?? [])].filter(
    (src): src is string => Boolean(src),
  );
}

/** Smaller copies for phones and the quick view; the full 2000px copy only where it's needed. */
function sources(src: string) {
  const widths = [800, 1200, 2000];
  const copies = widths.map((width) => optimizedImage(src, width));
  if (new Set(copies).size === 1) return {};
  return {
    srcSet: copies.map((url, i) => `${url} ${widths[i]}w`).join(", "),
    sizes: "(max-width: 760px) 100vw, 50vw",
  };
}

export function ProductGallery({
  frames,
  name,
  label,
}: {
  frames: string[];
  name: string;
  label: string;
}) {
  const [index, setIndex] = useState(0);
  const current = Math.min(index, Math.max(frames.length - 1, 0));
  const frame = frames[current];
  const several = frames.length > 1;
  const step = (direction: number) =>
    setIndex((value) => {
      const count = frames.length;
      return (Math.min(value, count - 1) + direction + count) % count;
    });
  if (!frame) return null;
  return (
    <div className="product-gallery">
      {/* Every photo is in the page from the start, so the arrows switch instantly
          instead of waiting for the next download. Only the current one is shown. */}
      {frames.map((src, i) => (
        <img
          key={src + i}
          src={src}
          {...sources(src)}
          className={i === current ? undefined : "is-waiting"}
          alt={i === current ? `${name} — photograph ${current + 1} of ${frames.length}` : ""}
          aria-hidden={i === current ? undefined : true}
          decoding="async"
          fetchPriority={i === current ? "high" : "low"}
        />
      ))}
      <span>
        {label} / {String(current + 1).padStart(2, "0")}
        {several ? ` / ${String(frames.length).padStart(2, "0")}` : ""}
      </span>
      {several && (
        <div className="gallery-nav">
          <button
            type="button"
            aria-label="Previous photograph"
            onClick={() => step(-1)}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Next photograph"
            onClick={() => step(1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
