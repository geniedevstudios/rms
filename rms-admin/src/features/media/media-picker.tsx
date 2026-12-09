import { problemMessage } from "../../lib/problem";
import { useId, useRef, useState, useSyncExternalStore } from "react";
import { Upload, Check, ImagePlus, ChevronDown } from "lucide-react";
import { Modal, Thumb, Empty } from "../../components/ui";
import { useContent } from "../../app/content.context";
import { upload } from "../../lib/api";
import { chooseDriveFiles, drivePickerConfigured, loadDrivePicker } from "./drive-picker";
import { DriveImportReview } from "./drive-import-review";
import { mediaSortOptions, sortMedia, useMediaSort, type MediaSort } from "./media-sort";
import { SelectMenu } from "../../components/select-menu/select-menu";
import type { Media } from "../../../shared/content.types";
import { heicToJpeg, isHeicFile, withHeic } from "./heic";
// Google's Drive picker can't be narrower than 566px, so on phones it can't open properly.
// Phones list Google Drive in their own file chooser, so the Drive option uses that instead.
const narrowQuery = "(max-width: 599px)";
function useNarrowScreen() {
  return useSyncExternalStore(
    (onChange) => {
      const query = matchMedia(narrowQuery);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => matchMedia(narrowQuery).matches,
  );
}

export function UploadButton({
  onUploaded,
  kind,
}: {
  onUploaded?: (media: Media) => void;
  kind?: "image" | "video";
}) {
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const narrow = useNarrowScreen();
  const menu = useRef<HTMLDetailsElement>(null);
  const [status, setStatus] = useState("");
  const [driveReady, setDriveReady] = useState(false);
  const [driveFailed, setDriveFailed] = useState(false);
  // Shown beside the button: the studio's banner sits behind open dialogs and off-screen on phones.
  const [problem, setProblem] = useState("");
  const [driveSelection, setDriveSelection] = useState<Awaited<ReturnType<typeof chooseDriveFiles>>>(null);
  const { accept, notify, setError } = useContent();
  const images = "image/jpeg,image/png,image/webp,image/gif";
  const videos = "video/mp4,video/webm";
  const mimeTypes = kind === "image" ? images : kind === "video" ? videos : images + "," + videos;

  async function uploadFile(file: File, onFileProgress?: (percent: number) => void) {
    if (kind !== "video" && (await isHeicFile(file))) {
      setStatus("Converting iPhone photo to JPG… this can take 20 seconds");
      file = await heicToJpeg(file, file.name);
    }
    if (kind && !file.type.startsWith(kind + "/")) throw new Error(`Choose a ${kind} file.`);
    if (file.size > (file.type.startsWith("image/") ? 15 : 100) * 1024 * 1024) {
      throw new Error("Images must be under 15 MB and videos under 100 MB.");
    }
    setStatus("Uploading 0%");
    const state = await upload(file, (progress) => {
      setStatus(`Uploading ${progress}%`);
      onFileProgress?.(progress);
    });
    accept(state);
    onUploaded?.(state.media[0]);
  }

  function fail(error: unknown) {
    const message = problemMessage(error);
    setProblem(message);
    setError(message);
  }

  async function fromDevice(files: FileList | null) {
    if (menu.current) menu.current.open = false;
    if (!files?.length) return;
    setError("");
    setProblem("");
    try {
      for (const file of files) await uploadFile(file);
      notify("Upload complete. Your media is ready to use.");
    } catch (error) {
      fail(error);
    } finally {
      setStatus("");
      if (input.current) input.current.value = "";
    }
  }

  async function fromDrive() {
    if (menu.current) menu.current.open = false;
    setError("");
    setProblem("");
    setStatus("Opening Google Drive…");
    try {
      const selection = await chooseDriveFiles(mimeTypes, !onUploaded);
      if (selection?.items.length) setDriveSelection(selection);
    } catch (error) {
      fail(error);
    } finally {
      setStatus("");
    }
  }

  return (
    <div className="upload-button">
      {/* Opened by its <label>s, a native tap that phones always honour, rather than a scripted click. */}
      <input
        ref={input}
        id={inputId}
        type="file"
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        multiple={!onUploaded}
        accept={kind === "video" ? mimeTypes : withHeic(mimeTypes) + ",.heic,.heif"}
        onChange={(event) => void fromDevice(event.target.files)}
      />
      {driveSelection && (
        <DriveImportReview
          selection={driveSelection}
          mimeTypes={mimeTypes}
          onClose={() => setDriveSelection(null)}
          onUpload={async (file, onFileProgress) => {
            try {
              await uploadFile(file, onFileProgress);
            } finally {
              setStatus("");
            }
          }}
          onComplete={() => notify("Upload complete. Your media is ready to use.")}
        />
      )}
      {drivePickerConfigured && !status ? (
        <details
          ref={menu}
          className="upload-sources"
          onToggle={(event) => {
            if (event.currentTarget.open && !driveReady && !narrow) {
              setDriveFailed(false);
              // A slow or failed Drive load must not take "From your device" away with it.
              void loadDrivePicker()
                .then(() => setDriveReady(true))
                .catch(() => setDriveFailed(true));
            }
          }}
          onBlur={(event) => {
            if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
              event.currentTarget.open = false;
            }
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}
        >
          <summary className="button">
            <Upload size={15} /> Upload media <ChevronDown size={14} />
          </summary>
          <div className="upload-source-options">
            <label htmlFor={inputId} role="button" tabIndex={0} onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                input.current?.click();
              }
            }}>From your device</label>
            {narrow ? (
              <label htmlFor={inputId} role="button" tabIndex={0} onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  input.current?.click();
                }
              }}>
                Google Drive
                <small>Choose Drive in your phone’s file picker</small>
              </label>
            ) : (
              <button type="button" onClick={() => void fromDrive()} disabled={!driveReady}>
                {driveReady ? "Google Drive" : driveFailed ? "Google Drive couldn’t load" : "Google Drive (loading…)"}
              </button>
            )}
          </div>
        </details>
      ) : (
        <label
          htmlFor={inputId}
          role="button"
          tabIndex={status ? -1 : 0}
          aria-disabled={Boolean(status)}
          className={`button${status ? " is-busy" : ""}`}
          onClick={(event) => {
            if (status) event.preventDefault();
          }}
          onKeyDown={(event) => {
            if (!status && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              input.current?.click();
            }
          }}
        >
          <Upload size={15} />
          {status || "Upload media"}
        </label>
      )}
      {problem && (
        <p className="upload-problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
export function MediaPicker({
  onSelect,
  onClose,
  kind,
}: {
  onSelect: (media: Media) => void;
  onClose: () => void;
  kind?: "image" | "video";
}) {
  const { state } = useContent();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useMediaSort();
  const assets = sortMedia(state.media, sort)
    .filter(
    (m) =>
      (!kind || m.type === kind) &&
      m.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <Modal title="Choose from your library" onClose={onClose} wide>
      <div className="toolbar">
        <input
          aria-label="Search media"
          placeholder="Search files…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <SelectMenu
          variant="toolbar"
          label="Sort media"
          value={sort}
          onChange={(value) => setSort(value as MediaSort)}
          options={mediaSortOptions}
        />
        <UploadButton
          kind={kind}
          onUploaded={(m) => {
            onSelect(m);
            onClose();
          }}
        />
      </div>
      <p className="muted">
        Images up to 15 MB · MP4 and WebM videos up to 100 MB
      </p>
      <div className="media-picker-results" role="region" aria-label="Media files" tabIndex={0}>
        <div className="picker-grid">
          {assets.map((m) => (
            <button
              type="button"
              key={m.id}
              className="media-choice"
              onClick={() => {
                onSelect(m);
                onClose();
              }}
            >
              <Thumb src={m.url} video={m.type === "video"} alt={m.alt} />
              <span>{m.name}</span>
              <Check size={15} />
            </button>
          ))}
        </div>
        {!assets.length && (
          <Empty
            title="No matching files"
            description="Try a different search, or upload new media."
          />
        )}
      </div>
    </Modal>
  );
}
export function MediaField({
  label,
  value,
  onChange,
  onClear,
  kind = "image",
}: {
  label: string;
  value: string;
  onChange: (media: Media) => void;
  onClear?: () => void;
  kind?: "image" | "video" | "any";
}) {
  const [open, setOpen] = useState(false);
  const { state } = useContent();
  const media = state.media.find((m) => m.url === value);
  return (
    <div className="field">
      <span>{label}</span>
      <button
        type="button"
        className="media-field"
        onClick={() => setOpen(true)}
      >
        <Thumb src={value} video={media?.type === "video"} />
        <span>
          {media?.name || (value ? "Selected media" : "Choose media")}
          <small>{value ? "Replace from library" : "Upload or choose from library"}</small>
        </span>
        <ImagePlus size={18} />
      </button>
      {onClear && value && (
        <button type="button" className="text-button" onClick={onClear}>
          Remove photograph
        </button>
      )}
      {open && (
        <MediaPicker
          kind={kind === "any" ? undefined : kind}
          onClose={() => setOpen(false)}
          onSelect={onChange}
        />
      )}
    </div>
  );
}
