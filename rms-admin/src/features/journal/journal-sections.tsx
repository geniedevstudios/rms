import { useState } from "react";
import { ArrowDown, ArrowUp, Film, ImagePlus, Trash2, Type } from "lucide-react";
import type { JournalSection } from "../../../shared/content.types";
import { Field, Thumb } from "../../components/ui";
import { MediaPicker } from "../media/media-picker";

const limit = 60;

/**
 * The rest of a journal story after the opening text: writing, photographs and videos in any order,
 * like an editorial spread.
 */
export function JournalSectionsField({
  sections,
  onChange,
}: {
  sections: JournalSection[];
  onChange: (sections: JournalSection[]) => void;
}) {
  // Which kind of media the picker is choosing, and where it goes: a new section or a replacement.
  const [picking, setPicking] = useState<{ kind: "image" | "video"; replace?: string } | null>(null);

  const set = (id: string, next: Partial<JournalSection>) =>
    onChange(sections.map((section) => (section.id === id ? ({ ...section, ...next } as JournalSection) : section)));
  const move = (index: number, by: number) => {
    const next = [...sections];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  const addText = () => onChange([...sections, { id: crypto.randomUUID(), type: "text", text: "" }]);

  return (
    <div className="journal-sections">
      <div className="journal-sections-heading">
        <span>More of the story</span>
        <small>
          Add writing, photographs and videos after the opening text, in any order. Use the arrows to rearrange.
        </small>
      </div>
      {sections.map((section, index) => (
        <section className="journal-section" key={section.id}>
          <div className="journal-section-top">
            <span className="eyebrow">
              {String(index + 1).padStart(2, "0")} ·{" "}
              {section.type === "text" ? "Text" : section.type === "image" ? "Photograph" : "Video"}
            </span>
            <div className="row-actions">
              <button
                type="button"
                className="icon-button"
                disabled={!index}
                aria-label={`Move section ${index + 1} up`}
                onClick={() => move(index, -1)}
              >
                <ArrowUp size={14} />
              </button>
              <button
                type="button"
                className="icon-button"
                disabled={index === sections.length - 1}
                aria-label={`Move section ${index + 1} down`}
                onClick={() => move(index, 1)}
              >
                <ArrowDown size={14} />
              </button>
              <button
                type="button"
                className="icon-button danger"
                aria-label={`Remove section ${index + 1}`}
                onClick={() => onChange(sections.filter((item) => item.id !== section.id))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          {section.type === "text" ? (
            <Field label="Text" hint="Separate paragraphs with a blank line. Start a subheading with ##.">
              <textarea
                className="story-input"
                rows={7}
                maxLength={20000}
                value={section.text}
                onChange={(e) => set(section.id, { text: e.target.value })}
              />
            </Field>
          ) : (
            <div className="journal-section-media">
              <button
                type="button"
                className="journal-section-thumb"
                aria-label={`Replace this ${section.type === "image" ? "photograph" : "video"}`}
                onClick={() => setPicking({ kind: section.type, replace: section.id })}
              >
                <Thumb src={section.src} alt={section.alt} video={section.type === "video"} />
                <small>Replace</small>
              </button>
              <div>
                <Field label="Caption (optional)" hint="Shown under it on the story.">
                  <input
                    maxLength={500}
                    value={section.caption ?? ""}
                    onChange={(e) => set(section.id, { caption: e.target.value || undefined })}
                  />
                </Field>
                <Field label={section.type === "image" ? "Alternative text" : "What the video shows"}>
                  <input
                    maxLength={500}
                    value={section.alt}
                    onChange={(e) => set(section.id, { alt: e.target.value })}
                  />
                </Field>
              </div>
            </div>
          )}
        </section>
      ))}
      {sections.length < limit && (
        <div className="journal-section-add">
          <button type="button" className="button secondary" onClick={addText}>
            <Type size={15} /> Add text
          </button>
          <button type="button" className="button secondary" onClick={() => setPicking({ kind: "image" })}>
            <ImagePlus size={15} /> Add photograph
          </button>
          <button type="button" className="button secondary" onClick={() => setPicking({ kind: "video" })}>
            <Film size={15} /> Add video
          </button>
        </div>
      )}
      {picking && (
        <MediaPicker
          kind={picking.kind}
          onClose={() => setPicking(null)}
          onSelect={(media) => {
            const type = media.type;
            if (picking.replace) set(picking.replace, { type, src: media.url, alt: media.alt } as Partial<JournalSection>);
            else onChange([...sections, { id: crypto.randomUUID(), type, src: media.url, alt: media.alt }]);
          }}
        />
      )}
    </div>
  );
}
