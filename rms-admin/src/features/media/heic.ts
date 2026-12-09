/**
 * iPhone photos are HEIC, which only Safari can show. The studio turns them into JPG
 * before upload, so the shop only ever receives photos every browser can display.
 * The converter is large (about 3 MB), so it loads only when a HEIC photo is chosen.
 */
const heicTypes = ["image/heic", "image/heif"];
const heicBrands = ["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"];

/** The picker and file-input types, plus HEIC wherever photos are allowed. */
export function withHeic(mimeTypes: string) {
  return mimeTypes.split(",").includes("image/jpeg") ? [mimeTypes, ...heicTypes].join(",") : mimeTypes;
}

export function isHeicType(type: string) {
  return heicTypes.includes(type);
}

/** Reads the file's own bytes: an "ftyp" box naming a HEIC brand. */
export async function isHeicFile(blob: Blob) {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const text = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  return text(4, 8) === "ftyp" && heicBrands.includes(text(8, 12));
}

export async function heicToJpeg(blob: Blob, name: string) {
  const { heicTo } = await import("heic-to");
  let jpeg: Blob;
  try {
    jpeg = await heicTo({ blob, type: "image/jpeg", quality: 0.9 });
  } catch {
    throw new Error(`${name} could not be converted from HEIC. Export it as JPG and try again.`);
  }
  return new File([jpeg], name.replace(/\.(heic|heif)$/i, "") + ".jpg", { type: "image/jpeg" });
}
