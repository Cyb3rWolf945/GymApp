/** The component gallery is for developers: on in a dev build, or in a build made with `EXPO_PUBLIC_DEV_GALLERY=1`; off in production. */
export function galleryEnabled(flag: string | undefined, dev: boolean): boolean {
  return dev || flag === '1';
}
