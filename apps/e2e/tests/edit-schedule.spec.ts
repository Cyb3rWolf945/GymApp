import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, signedInWithPlan } from '../support/app';

const s = en.home.schedule;
const TUESDAY = new Date('2026-11-24T10:00:00Z');

test('move Monday\'s workout to Tuesday: Plan shows it, and Today on Tuesday shows it; Undo puts it back', async ({ page }) => {
  const backend = await signedInWithPlan(page); // trains Monday and Thursday; the clock is a Monday
  await page.goto('/plan');
  await button(page, s.action).filter({ visible: true }).first().click();
  const first = page.getByTestId('schedule-day-0').filter({ visible: true });
  await first.getByRole('checkbox', { name: s.short.tue }).click();
  await expect(page.getByText(s.done).first()).toBeVisible();
  await expect(page.getByTestId('plan-row-tue').filter({ visible: true }).getByText('Upper body')).toBeVisible(); // Tuesday's row now has the workout
  const onboarding = () => (backend.state as { profile?: { onboarding?: { workoutSchedule?: string[]; preferredDays?: string[] } } }).profile?.onboarding;
  await expect.poll(() => onboarding()?.workoutSchedule).toEqual(['tue', 'thu']);
  expect(onboarding()?.preferredDays).toEqual(['tue', 'thu']);

  // Today on Tuesday shows that workout.
  await page.clock.setFixedTime(TUESDAY);
  await page.goto('/');
  await expect(page.getByText('Upper').first()).toBeVisible();

});

test('Undo on the toast puts the workout back', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false }); // toasts animate with the real clock
  await page.goto('/plan');
  await button(page, s.action).filter({ visible: true }).first().click();
  await page.getByTestId('schedule-day-0').filter({ visible: true }).getByRole('checkbox', { name: s.short.tue }).click();
  const onboarding = () => (backend.state as { profile?: { onboarding?: { workoutSchedule?: string[] } } }).profile?.onboarding;
  await expect.poll(() => onboarding()?.workoutSchedule).toEqual(['tue', 'thu']);
  await page.getByRole('button', { name: s.undo }).filter({ visible: true }).first().click();
  await expect.poll(() => onboarding()?.workoutSchedule).toEqual(['mon', 'thu']);
});

test('choosing a taken weekday swaps the two workouts', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/plan');
  await button(page, s.action).filter({ visible: true }).first().click();
  await page.getByTestId('schedule-day-0').filter({ visible: true }).getByRole('checkbox', { name: s.short.thu }).click();
  const onboarding = () => (backend.state as { profile?: { onboarding?: { workoutSchedule?: string[] } } }).profile?.onboarding;
  await expect.poll(() => onboarding()?.workoutSchedule).toEqual(['thu', 'mon']);
});
