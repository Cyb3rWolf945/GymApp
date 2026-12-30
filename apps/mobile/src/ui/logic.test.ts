import { describe, expect, it } from 'vitest';
import { TOAST_KINDS, toastKind,  MAX_TOASTS, escapeClosesSheet, sheetHeights, settleSheet, toggleSnap, TOAST_MS, dismissToast, remainingAfterPause, swipeDismisses, toastLifetime, toastPlacement, fractionOf, progressFraction, pushToast, selectLoadState, snapToStep, valueFromPosition, type ToastItem } from './logic';

describe('slider math', () => {
  it('snaps to the step and clamps', () => {
    expect(snapToStep(72.6, 40, 140, 0.5)).toBe(72.5);
    expect(snapToStep(500, 40, 140, 1)).toBe(140);
    expect(snapToStep(-5, 40, 140, 1)).toBe(40);
    expect(snapToStep(3, 5, 5, 1)).toBe(5);
  });
  it('maps a pointer position to a value', () => {
    expect(valueFromPosition(150, 300, 0, 10, 1)).toBe(5);
    expect(valueFromPosition(-20, 300, 0, 10, 1)).toBe(0);
    expect(valueFromPosition(999, 300, 0, 10, 1)).toBe(10);
    expect(valueFromPosition(10, 0, 0, 10, 1)).toBe(0);
  });
  it('gives the thumb fraction', () => {
    expect(fractionOf(5, 0, 10)).toBe(0.5);
    expect(fractionOf(15, 0, 10)).toBe(1);
    expect(fractionOf(1, 1, 1)).toBe(0);
  });
});

describe('progress and toasts', () => {
  it('progress is 0..1', () => {
    expect(progressFraction(3, 12)).toBe(0.25);
    expect(progressFraction(20, 12)).toBe(1);
    expect(progressFraction(1, 0)).toBe(0);
  });
  it('shows one toast at a time: a new one replaces the old, and it can be dismissed by id', () => {
    let list: ToastItem[] = [];
    for (let i = 1; i <= 3; i++) list = pushToast(list, { id: i, message: `m${i}`, tone: 'info' });
    expect(MAX_TOASTS).toBe(1);
    expect(list.map((t) => t.id)).toEqual([3]);
    expect(dismissToast(list, 3)).toEqual([]);
  });
  it('has six kinds; the older tone names map onto them', () => {
    expect(TOAST_KINDS).toEqual(['success', 'record', 'coach', 'missed', 'offline', 'error']);
    expect([toastKind('info'), toastKind('warning'), toastKind('record')]).toEqual(['success', 'missed', 'record']);
    expect(toastLifetime('record')).toBe(4000);
    expect(toastLifetime('error')).toBeNull();
  });
});

describe('selectLoadState (loading, error, empty, ready)', () => {
  it('is loading until the first response', () => {
    expect(selectLoadState({ loaded: false, failed: false, count: 0 })).toBe('loading');
  });
  it('is error when the request failed, whatever else is true', () => {
    expect(selectLoadState({ loaded: false, failed: true, count: 0 })).toBe('error');
    expect(selectLoadState({ loaded: true, failed: true, count: 5 })).toBe('error');
  });
  it('is empty when it loaded and nothing came back, ready when something did', () => {
    expect(selectLoadState({ loaded: true, failed: false, count: 0 })).toBe('empty');
    expect(selectLoadState({ loaded: true, failed: false, count: 3 })).toBe('ready');
  });
  it('a failed refresh keeps the data that is already on screen', () => {
    expect(selectLoadState({ loaded: true, failed: true, count: 3, hadData: true })).toBe('ready');
    expect(selectLoadState({ loaded: true, failed: true, count: 0, hadData: true })).toBe('empty');
  });
});

describe('toast timing and gestures', () => {
  it('auto-hides after 4 s, except errors, which stay until closed', () => {
    expect(toastLifetime('success')).toBe(TOAST_MS);
    expect(toastLifetime('info')).toBe(4000);
    expect(toastLifetime('warning')).toBe(4000);
    expect(toastLifetime('error')).toBeNull();
  });
  it('sits at the top on a phone and bottom right from 600 px', () => {
    expect(toastPlacement(390)).toBe('top');
    expect(toastPlacement(599)).toBe('top');
    expect(toastPlacement(600)).toBe('bottom-right');
    expect(toastPlacement(1440)).toBe('bottom-right');
  });
  it('a pause keeps the time that was left', () => {
    expect(remainingAfterPause(4000, 1000, 2500)).toBe(2500);
    expect(remainingAfterPause(1000, 0, 5000)).toBe(0);
    expect(remainingAfterPause(1000, 500, 100)).toBe(1000); // a clock that went back
  });
  it('a far drag or a flick dismisses, a small one does not', () => {
    expect(swipeDismisses(100, 0)).toBe(true);
    expect(swipeDismisses(-90, 0.1)).toBe(true);
    expect(swipeDismisses(20, 1)).toBe(true);
    expect(swipeDismisses(30, 0.2)).toBe(false);
  });
});

describe('phone sheet snap points', () => {
  it('has a half and an almost full height', () => {
    expect(sheetHeights(800)).toEqual({ half: 440, full: 720 });
  });
  it('the handle button toggles the two heights', () => {
    expect(toggleSnap('half')).toBe('full');
    expect(toggleSnap('full')).toBe('half');
  });
  it('a drag up opens fully, a drag down steps down and then closes', () => {
    expect(settleSheet('half', -80, 0)).toBe('full');
    expect(settleSheet('half', -10, -1)).toBe('full');
    expect(settleSheet('full', 80, 0)).toBe('half');
    expect(settleSheet('half', 80, 0)).toBe('close');
    expect(settleSheet('half', 10, 1.2)).toBe('close');
  });
  it('a small drag changes nothing', () => {
    expect(settleSheet('half', 20, 0.1)).toBe('half');
    expect(settleSheet('full', -20, -0.1)).toBe('full');
    expect(settleSheet('full', 0, 0)).toBe('full');
  });
});

describe('Esc on a sheet', () => {
  it('closes an ordinary sheet, not one that must be answered, and ignores other keys', () => {
    expect(escapeClosesSheet('Escape', true)).toBe(true);
    expect(escapeClosesSheet('Escape', false)).toBe(false);
    expect(escapeClosesSheet('Enter', true)).toBe(false);
  });
});
