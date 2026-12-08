import { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Trash2 } from "lucide-react";
import { useContent } from "../../app/content.context";
import { Field, Thumb } from "../../components/ui";
import { MediaPicker } from "../media/media-picker";

const limit = 24;

/** The photographs shown after the founder story on Our world. Empty means the section is hidden. */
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
          Gallery — after the founder story <span className="count">{photos.length}</span>
        </h3>
        <p>
          Photographs shown in a grid after Mimi’s profile, and as a swipeable row on phones. The section stays
          hidden until you add one. Up to {limit}.
        </p>
      </div>
      <div className="about-gallery-editor">
        {photos.map((photo, index) => (
          <section key={photo.id} className="panel about-gallery-tile">
            <Thumb src={photo.src} alt={photo.alt} />
            <Field label="Alternative text">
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
                aria-label={`Move photograph ${index + 1} earlier`}
                onClick={() => move(index, -1)}
              >
                <ArrowLeft size={16} />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={index === photos.length - 1}
                aria-label={`Move photograph ${index + 1} later`}
                onClick={() => move(index, 1)}
              >
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                aria-label={`Remove photograph ${index + 1} from the gallery`}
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
            Add a photograph
          </button>
        )}
      </div>
      {adding && (
        <MediaPicker
          kind="image"
          onClose={() => setAdding(false)}
          onSelect={(media) =>
            update((c) => {
              const list = c.aboutGallery ?? [];
              if (list.length >= limit) return;
              c.aboutGallery = [...list, { id: crypto.randomUUID(), src: media.url, alt: media.alt }];
            })
          }
        />
      )}
    </>
  );
}
