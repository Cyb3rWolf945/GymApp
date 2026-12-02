import type { Body3DProps } from './body3dTypes';

/** Native: no 3D yet (it needs a native GL module and a new app build), so the hero shows the 2D map. Web has `Body3D.web.tsx`. */
export const HAS_3D = false;
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default function Body3D(_props: Body3DProps) {
  return null;
}
