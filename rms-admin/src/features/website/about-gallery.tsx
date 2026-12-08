import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { useContent } from "../../app/content.context";
import { Field, Thumb } from "../../components/ui";
import { MediaPicker } from "../media/media-picker";

const limit = 24;

/** The photographs and videos shown just before the founder story on Our world. Empty means the section is hidden. */
export function AboutGalleryEditor() {
  const { content, update } = useContent();
  const [adding, setAdding] = useState(false);
  const photos = content.aboutGallery ?? [];

  function move(index: number, by: number) {
    update((c) => {
      const list = c.aboutGallery ?? [];
      const target = index + by;
      if (target < 0 || target >= list.length) return;
      [list[index], list[target]] = [list[target], list[index]];
    });
  }

  return (
    <>
      <div className="placement-page placement-subsection">
        <h3>
          Gallery — before the founder story <span className="count">{photos.length}</span>
        </h3>
        <p>
          Photographs and videos shown in a grid just before Mimi’s profile, and as a swipeable row on phones. Videos
          play silently on a loop, like moving photographs. The section stays hidden until you add one. Up to {limit}.
        </p>
      </div>
      <div className="about-gallery-editor">
        {photos.map((photo, index) => (
          <section key={photo.id} className="panel about-gallery-tile">
            <Thumb src={photo.src} alt={photo.alt} video={photo.type === "video"} />
            <Field label={photo.type === "video" ? "What the video shows" : "Alternative text"}>
              <input
                value={photo.alt}
                maxLength={500}
                onChange={(e) =>
                  update((c) => {
                    const current = c.aboutGallery?.find((entry) => entry.id === photo.id);
                    if (current) current.alt = e.target.value;
                  })
                }
              />
            </Field>
            <div className="row-actions">
              <button
                type="button"
                className="icon-button"
                disabled={!index}
                aria-label={`Move item ${index + 1} earlier`}
                onClick={() => move(index, -1)}
              >
                <ArrowLeft size={16} />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={index === photos.length - 1}
                aria-label={`Move item ${index + 1} later`}
                onClick={() => move(index, 1)}
              >
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                aria-label={`Remove item ${index + 1} from the gallery`}
                onClick={() =>
                  update((c) => {
                    c.aboutGallery = (c.aboutGallery ?? []).filter((entry) => entry.id !== photo.id);
                  })
                }
              >
                <Trash2 size={16} />
              </button>
            </div>
          </section>
        ))}
        {photos.length < limit && (
          <button type="button" className="panel about-gallery-add" onClick={() => setAdding(true)}>
            <Plus size={18} />
            Add a photograph or video
          </button>
        )}
      </div>
      {adding && (
        <MediaPicker
          onClose={() => setAdding(false)}
          onSelect={(media) =>
            update((c) => {
              const list = c.aboutGallery ?? [];
              if (list.length >= limit) return;
              c.aboutGallery = [...list, { id: crypto.randomUUID(), src: media.url, alt: media.alt, type: media.type }];
            })
          }
        />
      )}
    </>
  );
}
