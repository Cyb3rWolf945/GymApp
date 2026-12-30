import { recommendPlan } from '@gymapp/shared';
import { describe, expect, it } from 'vitest';
import { advice, basedOn } from './advice';

const rec = recommendPlan({ goalType: 'bulk', daysPerWeek: 4, diet: 'omnivore' });

describe('coach advice', () => {
  it('cheers the recommended plan and says why', () => {
    expect(advice(rec, 'pro')).toEqual({ mood: 'cheer', line: 'Pro fits you best: you want muscle, you train 4 days and you want your meals planned.' });
  });
  it('thinks about Basic and says what is missing', () => {
    expect(advice(rec, 'basic').mood).toBe('think');
    expect(advice(rec, 'basic').line).toContain('meal plans');
  });
  it('says what Elite adds, without promising what the plan does not have', () => {
    expect(advice(rec, 'elite')).toEqual({ mood: 'happy', line: 'Elite adds weekly auto-adjustments and priority plan generation.' });
  });
  it('still reads well with nothing to go on', () => {
    expect(advice(recommendPlan(null), 'pro').line).toBe('Pro fits you best.');
    expect(basedOn(recommendPlan(null).reasons)).toEqual([]);
  });
  it('lists what the suggestion is based on', () => {
    expect(basedOn(rec.reasons)).toEqual(['Goal: build muscle', '4 workouts a week', 'Wants meal plans']);
  });
});
