import { CARD_HEIGHT, CARD_WIDTH, SAFE_BOTTOM, SAFE_TOP } from '../workout/cardSize';

/** Where the figure goes on the card (fits its own aspect between the safe areas). */
export function figureBox(imageWidth: number, imageHeight: number): { x: number; y: number; w: number; h: number } {
  const top = SAFE_TOP + 260;
  const bottom = CARD_HEIGHT - SAFE_BOTTOM - 200;
  const maxH = bottom - top;
  const maxW = CARD_WIDTH - 120;
  const scale = Math.min(maxW / imageWidth, maxH / imageHeight);
  const w = imageWidth * scale;
  const h = imageHeight * scale;
  return { x: (CARD_WIDTH - w) / 2, y: top + (maxH - h) / 2, w, h };
}
