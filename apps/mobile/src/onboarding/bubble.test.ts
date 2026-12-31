import { describe, expect, it } from 'vitest';
import { bubbleCopy, reactionFor } from './bubble';

describe('the coach reacting in the quiz', () => {
  it('says nothing until there is an answer', () => {
    expect(reactionFor('goal', {})).toEqual({ line: null, mood: 'happy' });
    expect(reactionFor('welcome', {}).line).toBeNull();
  });
  it('reacts to the answer', () => {
    expect(reactionFor('goal', { goalType: 'bulk' })).toEqual({ line: 'Muscle time. I like it.', mood: 'cheer' });
    expect(reactionFor('availability', { daysPerWeek: 4 }).line).toBe('4 days. A great balance.');
  });
  it('thinks while the home equipment is still empty, then names it', () => {
    expect(reactionFor('equipment', { location: 'home', equipment: [] }).mood).toBe('think');
    expect(reactionFor('equipment', { location: 'home', equipment: ['dumbbells', 'bands'] }).line).toBe('Home with dumbbells and bands.');
  });
  it('uses the reaction as the bubble title, with the matching second line', () => {
    const fallback = { title: 'When can you train?', body: 'Pick what fits.' };
    expect(bubbleCopy('availability', { daysPerWeek: 4 }, fallback)).toEqual({
      title: '4 days. A great balance.',
      sub: 'Each day gets its own plan.',
      mood: 'happy',
    });
    expect(bubbleCopy('equipment', { location: 'home', equipment: ['dumbbells'] }, fallback)).toEqual({
      title: 'Home with dumbbells.',
      sub: 'I’ll build every workout around that.',
      mood: 'happy',
    });
  });
});
