import { describe, expect, it } from 'vitest';
import { coachReaction, effortScore, isRecordSet, type ReactionArgs, type ReactionLines } from './reaction.ts';

const say: ReactionLines = {
  before: (set, kg, last) => `before ${set} ${kg} ${last}`,
  up: () => 'up',
  down: () => 'down',
  lowReps: () => 'low',
  stronger: (more, reps) => `stronger ${more} ${reps}`,
  tooEasy: (reps) => `easy ${reps}`,
  tough: () => 'tough',
  steady: (left) => `steady ${left}`,
  allDone: (sets) => `done ${sets}`,
  record: (kg) => `record ${kg}`,
};
const base: ReactionArgs = { target: { sets: 4, repsMin: 8 }, set: 2, last: { weightKg: 60, reps: 8 }, kg: 60, reps: 8, say };
const react = (over: Partial<ReactionArgs>) => coachReaction({ ...base, ...over });
const logged = (weightKg: number, reps: number) => ({ weightKg, reps });

describe('coachReaction', () => {
  it('before a set, and when the weight goes up or down', () => {
    expect(react({})).toEqual({ mood: 'happy', line: 'before 2 60 60' });
    expect(react({ last: null })).toEqual({ mood: 'happy', line: 'before 2 60 0' });
    expect(react({ kg: 65 })).toEqual({ mood: 'cheer', line: 'up' });
    expect(react({ kg: 55 })).toEqual({ mood: 'happy', line: 'down' });
  });
  it('under 6 reps', () => {
    expect(react({ reps: 5 })).toEqual({ mood: 'think', line: 'low' });
  });
  it('after logging: stronger, too easy, tough, steady', () => {
    expect(react({ logged: logged(65, 8) })).toEqual({ mood: 'cheer', line: 'stronger 5 8' });
    expect(react({ logged: logged(65, 7) }).line).toBe('steady 3');
    expect(react({ logged: logged(60, 12) }).line).toBe('easy 12');
    expect(react({ logged: logged(65, 4) })).toEqual({ mood: 'think', line: 'tough' });
    expect(react({ logged: logged(60, 8) })).toEqual({ mood: 'happy', line: 'steady 3' });
  });
  it('all sets done, and a record beats everything', () => {
    expect(react({ set: 5, logged: logged(60, 8) })).toEqual({ mood: 'cheer', line: 'done 4' });
    expect(react({ set: 5, logged: logged(70, 8), record: true })).toEqual({ mood: 'cheer', line: 'record 70' });
  });
});

describe('isRecordSet', () => {
  it('needs a best to beat, and to be the best set of this workout too', () => {
    expect(isRecordSet([logged(70, 5)], undefined)).toBe(false);
    expect(isRecordSet([logged(70, 5)], 75)).toBe(true);
    expect(isRecordSet([logged(60, 5)], 75)).toBe(false);
    expect(isRecordSet([logged(72, 5), logged(70, 5)], 75)).toBe(false);
  });
});

describe('effortScore', () => {
  it('uses the answer, then the logged effort, else nothing', () => {
    expect(effortScore(2, [6])).toBe(9);
    expect(effortScore(5, [])).toBe(5);
    expect(effortScore(undefined, [7, 8, undefined])).toBe(8);
    expect(effortScore(undefined, [])).toBeNull();
  });
});
