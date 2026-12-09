import { Platform, Share } from 'react-native';
import type { ShareCard } from '@gymapp/shared';
import { fonts, palettes } from '../theme/tokens';

// The share card as an image. Web: drawn on a canvas (no extra library), then handed to the browser's share sheet when it can
// share files, otherwise downloaded as a PNG. Phones: shared as text (an image needs a native view-capture module: follow-up).

import { CARD_HEIGHT, CARD_WIDTH, SAFE_BOTTOM, SAFE_TOP } from './cardSize';

export { CARD_HEIGHT, CARD_WIDTH, SAFE_BOTTOM, SAFE_TOP };
export const CARD_FILE = 'fuelift-workout.png';

export interface ShareCopy {
  brand: string;
  recordLine: (name: string, e1rm: number) => string;
  recordsTitle: string;
  topTitle: string;
  topLine: (name: string, kg: string) => string;
  badge: string;
  /** The bold headline: "Workout done". */
  headline: string;
}

/** Draws the card (always on the dark palette, so it looks the same whatever the app theme is). Everything sits between the safe areas. */
export function drawShareCard(ctx: CanvasRenderingContext2D, card: ShareCard, copy: ShareCopy): void {
  const c = palettes.dark;
  const W = CARD_WIDTH;
  const H = CARD_HEIGHT;
  const left = 90;
  const display = `700 %spx "${fonts.displayBold}", system-ui, sans-serif`;
  const ui = (w: number, px: number) => `${w} ${px}px "${fonts.uiMedium}", system-ui, sans-serif`;
  const font = (px: number) => display.replace('%s', String(px));

  ctx.fillStyle = c.background;
  ctx.fillRect(0, 0, W, H);
  // The app's gradient: the brand glow from the top, and a softer one rising from the bottom.
  const glow = ctx.createLinearGradient(0, 0, 0, H * 0.6);
  glow.addColorStop(0, `${c.accent2}66`);
  glow.addColorStop(1, `${c.background}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H * 0.6);
  const rise = ctx.createLinearGradient(0, H, 0, H * 0.65);
  rise.addColorStop(0, `${c.accent}33`);
  rise.addColorStop(1, `${c.background}00`);
  ctx.fillStyle = rise;
  ctx.fillRect(0, H * 0.65, W, H * 0.35);

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = c.accent;
  ctx.font = font(48);
  ctx.fillText(copy.brand, left, SAFE_TOP + 40);

  // The headline, bold; under it the day and the date.
  ctx.fillStyle = c.text;
  ctx.font = font(128);
  ctx.fillText(copy.headline, left, SAFE_TOP + 210);
  const sub = [card.title === copy.headline ? null : card.title, card.date].filter(Boolean).join(' · ');
  let y = SAFE_TOP + 210;
  if (sub) {
    ctx.fillStyle = c.muted;
    ctx.font = ui(500, 46);
    ctx.fillText(sub, left, y + 80);
    y += 80;
  }

  // Three big numbers.
  const top = y + 120;
  const gap = 24;
  const colW = (W - left * 2 - gap * 2) / 3;
  card.stats.forEach((s, i) => {
    const x = left + i * (colW + gap);
    ctx.fillStyle = c.surface;
    roundRect(ctx, x, top, colW, 300, 32);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.font = font(s.value.length > 5 ? 62 : 82);
    ctx.fillText(s.value, x + 30, top + 160);
    ctx.fillStyle = c.muted;
    ctx.font = ui(500, 32);
    ctx.fillText(s.label, x + 30, top + 230);
  });
  let cursor = top + 300;

  // The record sticker, tilted, on the right of the numbers.
  if (card.recordBadge) {
    ctx.save();
    ctx.translate(W - left - 150, top + 300 + 70);
    ctx.rotate(-0.1);
    ctx.fillStyle = c.accent;
    roundRect(ctx, -170, -44, 340, 88, 44);
    ctx.fill();
    ctx.fillStyle = c.onAccent;
    ctx.font = font(36);
    ctx.textAlign = 'center';
    ctx.fillText(`★ ${copy.badge}`, 0, 13);
    ctx.restore();
    ctx.textAlign = 'left';
    cursor += 40;
  }

  if (card.records.length > 0) {
    cursor += 130;
    ctx.fillStyle = c.text;
    ctx.font = font(56);
    ctx.fillText(copy.recordsTitle, left, cursor);
    ctx.font = ui(500, 44);
    for (const r of card.records) {
      cursor += 84;
      ctx.fillStyle = c.accent;
      ctx.fillText('★', left, cursor);
      ctx.fillStyle = c.text;
      ctx.fillText(copy.recordLine(r.name, r.e1rm), left + 60, cursor);
    }
  }
  if (card.topExercises.length > 0) {
    cursor += 130;
    ctx.fillStyle = c.text;
    ctx.font = font(56);
    ctx.fillText(copy.topTitle, left, cursor);
    ctx.font = ui(500, 44);
    for (const e of card.topExercises) {
      cursor += 76;
      ctx.fillStyle = c.muted;
      ctx.fillText(copy.topLine(e.name, e.volume), left, cursor);
    }
  }
  ctx.fillStyle = c.muted;
  ctx.font = ui(500, 34);
  ctx.fillText(copy.brand, left, H - SAFE_BOTTOM);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The card as a PNG (web only); null where there is no canvas. */
export async function renderShareCard(card: ShareCard, copy: ShareCopy): Promise<Blob | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  try {
    await document.fonts?.ready;
  } catch {
    // Fonts are a nicety: the fallback face still draws the card.
  }
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawShareCard(ctx, card, copy);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export type ShareOutcome = 'shared' | 'downloaded' | 'text' | 'failed' | 'cancelled';

/** Shares the card: the image through the browser's share sheet or as a download on the web, text on phones. */
export async function shareSummary(card: ShareCard, copy: ShareCopy, text: string): Promise<ShareOutcome> {
  if (Platform.OS !== 'web') {
    try {
      const r = await Share.share({ message: text });
      return r.action === Share.dismissedAction ? 'cancelled' : 'text';
    } catch {
      return 'failed';
    }
  }
  const blob = await renderShareCard(card, copy);
  if (!blob) return 'failed';
  return shareImageBlob(blob, text, CARD_FILE);
}

/** Hands a PNG to the browser's share sheet when it can share files, otherwise downloads it. */
export async function shareImageBlob(blob: Blob, text: string, fileName: string): Promise<ShareOutcome> {
  const file = new File([blob], fileName, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if ((e as { name?: string }).name === 'AbortError') return 'cancelled';
      // Fall through to the download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
