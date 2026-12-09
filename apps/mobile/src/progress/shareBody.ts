import { Platform } from 'react-native';
import { fonts, palettes } from '../theme/tokens';
import { CARD_HEIGHT, CARD_WIDTH, SAFE_BOTTOM, SAFE_TOP } from '../workout/cardSize';
import { figureBox } from './shareBodyLayout';

// "Share my progress": the 3D body on the app's dark gradient, with the strongest areas under it, as a 9:16 image for stories.
// Web only (the 3D body is web only for now); the figure comes from the 3D canvas as a transparent PNG.

export const BODY_CARD_FILE = 'fuelift-progress.png';

export interface BodyCardCopy {
  brand: string;
  headline: string;
  /** "Your strongest areas: Chest, Quads". */
  caption: string;
}

export function drawBodyCard(ctx: CanvasRenderingContext2D, figure: CanvasImageSource & { width: number; height: number }, copy: BodyCardCopy): void {
  const c = palettes.dark;
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const left = 90;
  const display = (px: number) => `700 ${px}px "${fonts.displayBold}", system-ui, sans-serif`;
  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, W, H);
  const glow = ctx.createLinearGradient(0, 0, 0, H * 0.6);
  glow.addColorStop(0, `${c.accent2}66`);
  glow.addColorStop(1, `${c.background}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H * 0.6);
  const rise = ctx.createLinearGradient(0, H, 0, H * 0.55);
  rise.addColorStop(0, `${c.accent}44`);
  rise.addColorStop(1, `${c.background}00`);
  ctx.fillStyle = rise;
  ctx.fillRect(0, H * 0.55, W, H * 0.45);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = c.accent;
  ctx.font = display(48);
  ctx.fillText(copy.brand, left, SAFE_TOP + 40);
  ctx.fillStyle = c.text;
  ctx.font = display(128);
  ctx.fillText(copy.headline, left, SAFE_TOP + 190);
  const box = figureBox(figure.width, figure.height);
  ctx.drawImage(figure, box.x, box.y, box.w, box.h);
  ctx.fillStyle = c.text;
  ctx.font = `500 46px "${fonts.uiMedium}", system-ui, sans-serif`;
  ctx.fillText(copy.caption, left, H - SAFE_BOTTOM - 40, W - left * 2);
  ctx.fillStyle = c.muted;
  ctx.font = `500 34px "${fonts.uiMedium}", system-ui, sans-serif`;
  ctx.fillText(copy.brand, left, H - SAFE_BOTTOM + 20);
}

/** The card as a PNG from the 3D canvas's image (a data URL); null where there is no canvas or the image cannot be read. */
export async function renderBodyCard(figureDataUrl: string, copy: BodyCardCopy): Promise<Blob | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  try {
    await document.fonts?.ready;
  } catch {
    // Fonts are a nicety.
  }
  const img = new Image();
  img.src = figureDataUrl;
  try {
    await img.decode();
  } catch {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawBodyCard(ctx, img, copy);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}
