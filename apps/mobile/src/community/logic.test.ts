import { describe, expect, it } from 'vitest';
import {
  AVATAR_COLORS,
  avatarColor,
  buildLatestWin,
  clampShareNote,
  coachKindOf,
  formatPostMeta,
  goalKey,
  heroTokensForKind,
  initials,
  placeKey,
  timeAgo,
  toggleReaction,
  validateShare,
  type CommunityPost,
} from './logic';

function makePost(over: Partial<CommunityPost> = {}): CommunityPost {
  return {
    id: 'p1',
    author: 'Maya',
    mine: false,
    kind: 'record',
    title: 'Bench 45 kg',
    detail: 'Up from 30 kg',
    text: 'Small steps every week.',
    goal: 'bulk',
    place: 'home',
    daysPerWeek: 4,
    coachKind: 'blaze',
    createdAt: '2026-01-01T10:00:00Z',
    counts: { me_too: 4, inspired: 2, high_five: 0 },
    myReactions: [],
    ...over,
  };
}

describe('avatarColor', () => {
  it('returns a stable deep colour in the avatar set', () => {
    const first = avatarColor('maya');
    expect(AVATAR_COLORS).toContain(first);
    expect(avatarColor('maya')).toBe(first);
  });

  it('distributes across the four colours', () => {
    const seen = new Set(AVATAR_COLORS.map((_, i) => avatarColor(`user-${i}`)));
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('initials', () => {
  it('takes the first letter upper-cased', () => {
    expect(initials('maya')).toBe('M');
    expect(initials('  Jonas ')).toBe('J');
  });

  it('falls back to a question mark for blanks', () => {
    expect(initials('')).toBe('?');
    expect(initials('   ')).toBe('?');
  });
});

describe('timeAgo', () => {
  const now = new Date('2026-01-02T12:00:00Z');
  it('reads short and calm', () => {
    expect(timeAgo('2026-01-02T11:59:40Z', now)).toBe('Just now');
    expect(timeAgo('2026-01-02T11:45:00Z', now)).toBe('15 m ago');
    expect(timeAgo('2026-01-02T10:00:00Z', now)).toBe('2 h ago');
    expect(timeAgo('2026-01-01T11:00:00Z', now)).toBe('Yesterday');
    expect(timeAgo('2025-12-30T12:00:00Z', now)).toBe('3 d ago');
    expect(timeAgo('2025-12-20T12:00:00Z', now)).toBe('1 w ago');
  });

  it('is empty for an unreadable date', () => {
    expect(timeAgo('not-a-date', now)).toBe('');
  });
});

describe('formatPostMeta', () => {
  const labels = { place: (p: string | null) => (p === 'home' ? 'Home' : ''), daysPerWeek: (n: number) => `${n} days a week` };
  it('joins place, days and time', () => {
    const meta = formatPostMeta(
      { place: 'home', daysPerWeek: 4, createdAt: '2026-01-02T10:00:00Z' },
      labels,
      new Date('2026-01-02T12:00:00Z'),
    );
    expect(meta).toBe('Home · 4 days a week · 2 h ago');
  });

  it('skips missing parts', () => {
    const meta = formatPostMeta(
      { place: null, daysPerWeek: null, createdAt: '2026-01-02T10:00:00Z' },
      labels,
      new Date('2026-01-02T12:00:00Z'),
    );
    expect(meta).toBe('2 h ago');
  });
});

describe('toggleReaction', () => {
  it('adds a reaction and bumps the count when off', () => {
    const next = toggleReaction(makePost(), 'me_too');
    expect(next.myReactions).toEqual(['me_too']);
    expect(next.counts).toEqual({ me_too: 5, inspired: 2, high_five: 0 });
  });

  it('removes a reaction and lowers the count when on', () => {
    const on = makePost({ myReactions: ['me_too'], counts: { me_too: 5, inspired: 2, high_five: 0 } });
    const next = toggleReaction(on, 'me_too');
    expect(next.myReactions).toEqual([]);
    expect(next.counts.me_too).toBe(4);
  });

  it('never goes below zero', () => {
    const on = makePost({ myReactions: ['inspired'], counts: { me_too: 0, inspired: 0, high_five: 0 } });
    expect(toggleReaction(on, 'inspired').counts.inspired).toBe(0);
  });
});

describe('heroTokensForKind', () => {
  it('maps each kind to its tinted hero card', () => {
    expect(heroTokensForKind('record').bg).toBe('sunTint');
    expect(heroTokensForKind('first').bg).toBe('tealTint');
    expect(heroTokensForKind('comeback').bg).toBe('coralTint');
    expect(heroTokensForKind('milestone').bg).toBe('violetTint');
  });
});

describe('share helpers', () => {
  it('clamps notes at the UI limit', () => {
    const long = 'a'.repeat(400);
    expect(clampShareNote(long).length).toBe(140);
    expect(clampShareNote('  short  ')).toBe('short');
  });

  it('validates title, detail and line', () => {
    expect(validateShare('Bench 45 kg', '', '')).toBeNull();
    expect(validateShare('   ', '', '')).toBe('title');
    expect(validateShare('x'.repeat(81), '', '')).toBe('title');
    expect(validateShare('ok', 'x'.repeat(161), '')).toBe('detail');
    expect(validateShare('ok', '', 'x'.repeat(141))).toBe('text');
  });
});

describe('buildLatestWin', () => {
  it('picks the highest volume set as the win', () => {
    const win = buildLatestWin([
      { exerciseName: 'Squat', weightKg: 80, reps: 5, setIndex: 0 },
      { exerciseName: 'Bench press', weightKg: 65, reps: 8, setIndex: 1 },
      { exerciseName: 'Row', weightKg: 40, reps: 10, setIndex: 2 },
    ]);
    expect(win).toEqual({ kind: 'record', title: 'Bench press 65 kg × 8', detail: '' });
  });

  it('returns null without sets or bodyweight-only rows', () => {
    expect(buildLatestWin([])).toBeNull();
    expect(buildLatestWin([{ exerciseName: 'Pull-up', weightKg: null, reps: 5, setIndex: 0 }])).toBeNull();
  });
});

describe('mappings', () => {
  it('maps places, goals and coach kinds safely', () => {
    expect(placeKey('home')).toBe('home');
    expect(placeKey('weird')).toBeNull();
    expect(goalKey('bulk')).toBe('bulk');
    expect(goalKey(null)).toBeNull();
    expect(coachKindOf('blaze')).toBe('blaze');
    expect(coachKindOf(null)).toBe('kett');
  });
});
