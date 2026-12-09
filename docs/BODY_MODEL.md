# The 3D body model (Progress tab)

## What ships
- A **procedural mannequin** built in code from spheres and capsules (`packages/shared/src/bodymap/model3d.ts`, drawn by `apps/mobile/src/progress/Body3D.web.tsx`). Each muscle is one ellipsoid (or a mirrored pair) named with its muscle id (`pectoralis_major`, `quadriceps`, `gluteus_maximus`, …).
- **No third-party asset.** The geometry is original work in this repository, so there is no licence or credit to carry, nothing to download and no bundle cost beyond the code (the 3D scene is lazy-loaded by `BodyHero`).
- Decision of 2026-12-09 (issue #193): no paid asset; a free CC0 / public-domain base mesh or a procedural one is acceptable. A CC0 mesh with separate, correctly named muscle groups was not available, so the procedural body stays.
- **Male / female and build**: `bodyShape()` scales height, width and depth from the profile (height, weight, sex), so the same meshes give different silhouettes.
- **Platforms**: web (R3F DOM canvas). On iOS and Android, and wherever WebGL is missing, the device is slow (< 20 fps after warm-up) or reduce-motion is on, `BodyHero` shows the muscle list with the same colours instead.

## Replacing it with a real model later
The screen only depends on the **mesh names**. A GLB can replace the primitives if it:
1. has one mesh per muscle, named exactly with the ids in `MUSCLE_IDS` (`packages/shared/src/catalog/catalog.ts`), left and right merged or suffixed `_l` / `_r`;
2. is Draco or Meshopt compressed and under 5 MB, loaded lazily and cached;
3. has a **licence recorded here** (source URL, author, licence, date) and credit in the PR. Only CC0 / public domain, or a commercial licence the owner has bought.

## Follow-ups
- Native 3D on iOS and Android: `expo-gl` + `@react-three/fiber/native`; needs a new EAS build.
- Optional real anatomical GLB (male and female) meeting the contract above.

## Compare and share (web)
- **Now / 4 weeks ago**: shown under the body when there was training four weeks ago. It swaps the scores (the same `developmentScores`, computed 28 days earlier); the muscles ease between the two colour sets.
- **Share my progress**: renders the current 3D view (transparent PNG from the canvas) onto a 9:16 card with the strongest areas and the brand, inside the story safe areas, then uses the browser share sheet or downloads `fuelift-progress.png` (`shareBody.ts`, sharing in `workout/shareImage.ts`).
