import { describe, expect, it } from 'vitest';
import { earnedBadges, joinedLabel, profileName, statValues, weightChangeLabel } from './summary';

describe('profile summary helpers', () => {
  it('uses the display name, then the email prefix, never a fake one', () => {
    expect(profileName('Alex Rider', 'a@b.com')).toBe('Alex Rider');
    expect(profileName('  ', 'alex@b.com')).toBe('alex');
    expect(profileName(null, 'alex@b.com')).toBe('alex');
    expect(profileName(null, null)).toBe('');
  });

  it('formats the join month, or nothing when there is no date', () => {
    expect(joinedLabel('2026-11-04T10:00:00Z')).toBe('November 2026');
    expect(joinedLabel('nope')).toBeNull();
    expect(joinedLabel(null)).toBeNull();
  });

  it('shows a dash for missing stats, never a made-up number', () => {
    expect(statValues({ workouts: null, streak: 0, change: null })).toEqual({ workouts: '—', streak: '—', sinceStart: '—' });
    expect(statValues({ workouts: 0, streak: 0, change: null }).workouts).toBe('0');
    expect(statValues({ workouts: 31, streak: 19, change: '−1.8 kg' })).toEqual({ workouts: '31', streak: '19', sinceStart: '−1.8 kg' });
  });

  it('labels the weight change from first to last reading', () => {
    expect(weightChangeLabel([])).toBeNull();
    expect(weightChangeLabel([{ kg: 80 }])).toBeNull();
    expect(weightChangeLabel([{ kg: 82 }, { kg: 80.2 }])).toBe('−1.8 kg');
    expect(weightChangeLabel([{ kg: 80 }, { kg: 80.4 }])).toBe('+0.4 kg');
    expect(weightChangeLabel([{ kg: 80 }, { kg: 80 }])).toBe('0 kg');
  });

  it('unlocks only the badges the real stats prove', () => {
    expect(earnedBadges({ workouts: 9, streak: 2 })).toEqual({ first10: false, earlyBird: false, proteinPro: false, thirtyDays: false });
    expect(earnedBadges({ workouts: 10, streak: 30 })).toEqual({ first10: true, earlyBird: false, proteinPro: false, thirtyDays: true });
    expect(earnedBadges({ workouts: null, streak: 0 }).first10).toBe(false);
  });
});
