import { describe, expect, it } from 'vitest';
import { reactionFor } from './bubble';

describe('the coach reacting in the quiz', () => {
  it('says nothing until there is an answer', () => {
    expect(reactionFor('goal', {})).toEqual({ line: null, mood: 'happy' });
    expect(reactionFor('welcome', {}).line).toBeNull();
  });
  it('reacts to the answer', () => {
    expect(reactionFor('goal', { goalType: 'bulk' })).toEqual({ line: 'Muscle time. I like it.', mood: 'cheer' });
    expect(reactionFor('availability', { daysPerWeek: 4 }).line).toBe('4 days. We’ll make them count.');
  });
  it('thinks while the home equipment is still empty, then names it', () => {
    expect(reactionFor('equipment', { location: 'home', equipment: [] }).mood).toBe('think');
    expect(reactionFor('equipment', { location: 'home', equipment: ['dumbbells', 'bands'] }).line).toBe('Home with dumbbells and bands. I’ll build around that.');
  });
});
