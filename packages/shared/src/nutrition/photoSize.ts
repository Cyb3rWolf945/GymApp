// The size rules for a meal photo before it is sent to `scan-food` (#401): web frame, gallery file and native pick.

export const PHOTO_MAX_SIDE = 1280;
/** About 1.4 MB decoded: under the 1.5 MB the function accepts. */
export const PHOTO_MAX_BASE64_CHARS = 1_900_000;
/** JPEG qualities tried in turn until the picture is small enough. */
export const PHOTO_QUALITIES = [0.8, 0.6, 0.4] as const;

/** The size to draw a picture at: its long side at most `PHOTO_MAX_SIDE`, never enlarged. */
export function fitPhoto(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** The base64 of a JPEG data URL, at the best quality that fits under the limit; null when none does. */
export function jpegUnderLimit(toDataUrl: (quality: number) => string): string | null {
  for (const quality of PHOTO_QUALITIES) {
    const url = toDataUrl(quality);
    // A canvas that cannot be read gives "data:," instead of a JPEG.
    if (!url.startsWith('data:image/jpeg')) return null;
    const base64 = url.slice(url.indexOf(',') + 1);
    if (base64.length <= PHOTO_MAX_BASE64_CHARS) return base64;
  }
  return null;
}
