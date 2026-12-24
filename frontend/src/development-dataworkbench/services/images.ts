// Pictures of image widgets (POST /images, GET /images/{id}). No fixtures: the sample image widget
// keeps its picture in the browser.

import { LONG_CALL_MS, apiFetch, apiFetchBlob } from "./http";
import { seg, serve } from "./serve";
import type { ApiImage, Id } from "./types";

/** A PNG, JPEG, WebP or GIF of at most 10 MB, as multipart, field "file". */
export function uploadImage(file: File): Promise<ApiImage> {
  const form = new FormData();
  form.append("file", file);
  return serve("widgets", "uploadImage", () => apiFetch("/images", { limitMs: LONG_CALL_MS, method: "POST", form }));
}

/** The picture itself. Fetched rather than linked, so it goes with the same sign-in as every call. */
export function getImage(imageId: Id): Promise<Blob> {
  return serve("widgets", "getImage", () => apiFetchBlob(`/images/${seg(imageId)}`));
}
