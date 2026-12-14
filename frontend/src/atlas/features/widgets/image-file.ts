// An uploaded picture, made ready for a report (owner request 2026-12-13): checked, then drawn onto
// a canvas no larger than MAX_SIDE, so a phone photo of several MB becomes a few hundred KB and the
// report, its versions and the downloads stay small. PNG keeps transparency; the rest become JPEG.
// Drawing it also drops anything but pixels (metadata, an animated GIF's later frames).

/** PROPOSED (R-35). */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_SIDE = 1600;
const JPEG_QUALITY = 0.86;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;

export type ImageFileResult =
  | { ok: true; src: string }
  | { ok: false; reason: "wrongType" | "tooLarge" | "unreadable" };

export async function readImageFile(file: File): Promise<ImageFileResult> {
  if (!IMAGE_TYPES.some((type) => type === file.type)) return { ok: false, reason: "wrongType" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, reason: "tooLarge" };
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = Math.max(1, Math.round(image.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, reason: "unreadable" };
    const png = file.type === "image/png";
    if (!png) {
      // JPEG has no transparency: a transparent area turns white, not black.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);
    return { ok: true, src: canvas.toDataURL(png ? "image/png" : "image/jpeg", JPEG_QUALITY) };
  } catch {
    return { ok: false, reason: "unreadable" };
  } finally {
    URL.revokeObjectURL(url);
  }
}
