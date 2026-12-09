import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_WIDTH, SAFE_BOTTOM, SAFE_TOP } from '../workout/cardSize';
import { figureBox } from './shareBodyLayout';

describe('figureBox', () => {
  it('keeps the figure between the story safe areas, centred, whatever its shape', () => {
    for (const [w, h] of [[400, 360], [300, 900], [1200, 400], [800, 800]] as const) {
      const b = figureBox(w, h);
      expect(b.y, `${w}x${h}`).toBeGreaterThanOrEqual(SAFE_TOP);
      expect(b.y + b.h, `${w}x${h}`).toBeLessThanOrEqual(CARD_HEIGHT - SAFE_BOTTOM);
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(CARD_WIDTH);
      expect(b.x + b.w / 2).toBeCloseTo(CARD_WIDTH / 2, 5);
      expect(b.w / b.h).toBeCloseTo(w / h, 5);
    }
  });
});
