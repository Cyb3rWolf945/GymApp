import { describe, expect, it } from 'vitest';
import { breakEvenSubscribers, cac, contributionMargin, grossMargin, ltv, paybackMonths } from './kpi';

describe('grossMargin and contributionMargin', () => {
  it('subtracts delivery costs and ad spend', () => {
    expect(grossMargin(1000, 200, 50)).toBe(750);
    expect(contributionMargin(750, 100)).toBe(650);
    expect(contributionMargin(50, 100)).toBe(-50);
  });
});

describe('breakEvenSubscribers', () => {
  it('rounds up to a whole subscriber', () => {
    expect(breakEvenSubscribers(1000, 300)).toBe(4); // 3.33 -> 4
    expect(breakEvenSubscribers(1000, 1000)).toBe(1);
  });
  it('is Infinity when the per-subscriber contribution is zero or negative', () => {
    expect(breakEvenSubscribers(1000, 0)).toBe(Infinity);
    expect(breakEvenSubscribers(1000, -5)).toBe(Infinity);
  });
});

describe('cac', () => {
  it('divides spend by new paying customers', () => {
    expect(cac(1000, 50)).toBe(20);
    expect(cac(0, 50)).toBe(0);
  });
  it('is Infinity with no new paying customers', () => {
    expect(cac(1000, 0)).toBe(Infinity);
    expect(cac(1000, -1)).toBe(Infinity);
  });
});

describe('ltv', () => {
  it('divides ARPU by churn', () => {
    expect(ltv(50, 0.1)).toBe(500);
  });
  it('is Infinity when churn is zero', () => {
    expect(ltv(50, 0)).toBe(Infinity);
  });
});

describe('paybackMonths', () => {
  it('divides CAC by monthly contribution', () => {
    expect(paybackMonths(100, 25)).toBe(4);
  });
  it('is Infinity when the monthly contribution is zero or negative', () => {
    expect(paybackMonths(100, 0)).toBe(Infinity);
    expect(paybackMonths(100, -5)).toBe(Infinity);
  });
});
