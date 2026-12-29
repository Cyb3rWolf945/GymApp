import { describe, expect, it, vi } from 'vitest';
import { createPrimaryRegistry } from './primaryActionLogic';

describe('one lime action per screen', () => {
  it('says nothing for a single primary button', () => {
    const warn = vi.fn();
    createPrimaryRegistry(warn).add('Start workout');
    expect(warn).not.toHaveBeenCalled();
  });
  it('reports a second one with both labels', () => {
    const warn = vi.fn();
    const r = createPrimaryRegistry(warn);
    r.add('Start workout');
    r.add('Save');
    expect(warn).toHaveBeenCalledWith(['Start workout', 'Save']);
  });
  it('forgets a button that left the screen', () => {
    const warn = vi.fn();
    const r = createPrimaryRegistry(warn);
    r.add('Start workout')();
    r.add('Save');
    expect(warn).not.toHaveBeenCalled();
    expect(r.count).toBe(1);
  });
});
