import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const t = en.home.checkin;

test('the weekly check-in card leads to a short form; once sent, the card is gone', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/');
  await expect(shown(page, t.cardTitle)).toBeVisible();

  await button(page, t.cardCta).click();
  await expect(page).toHaveURL(/\/checkin/);
  await expect(shown(page, t.title)).toBeVisible();

  // Nothing is sent until the answers are valid: energy and sleep are required, the weight has a range.
  await page.getByLabel(t.weight).fill('900');
  await button(page, t.save).click();
  await expect(shown(page, t.errors.weight)).toBeVisible();
  await expect(shown(page, t.errors.energy)).toBeVisible();
  await expect(shown(page, t.errors.sleep)).toBeVisible();
  expect(backend.functionCalls).not.toContain('weekly-checkin');

  // Big tiles for energy and sleep, a stepper for workouts ("of 2 planned"), a small weight field.
  await page.getByLabel(t.weight).fill('80,5');
  await page.getByRole('checkbox', { name: 'Good', exact: true }).click(); // energy 4
  await page.getByRole('checkbox', { name: 'Fair', exact: true }).click(); // sleep 3
  await expect(shown(page, t.workoutsOf(0, 2))).toBeVisible();
  await button(page, `Increase ${t.workoutsLabel}`).click();
  await expect(shown(page, t.workoutsOf(1, 2))).toBeVisible();
  await page.getByLabel(t.note).fill('Knee felt tight.');
  await button(page, t.save).click();

  // A short summary of what was saved, then Done.
  const summary = page.getByTestId('checkin-summary');
  await expect(summary).toBeVisible();
  await expect(summary.getByText(t.summaryWeight(80.5))).toBeVisible();
  await expect(summary.getByText('Good', { exact: true })).toBeVisible();
  await expect(summary.getByText('Fair', { exact: true })).toBeVisible();
  await expect(summary.getByText(t.summaryWorkouts(1, 2))).toBeVisible();
  await expect(summary.getByText('Knee felt tight.')).toBeVisible();
  const sent = backend.writes.filter((w) => w.path.endsWith('/weekly-checkin')).at(-1)!.body as Record<string, unknown>;
  expect(sent).toMatchObject({ weightKg: 80.5, energy: 4, sleep: 3, workoutsDone: 1, workoutsPlanned: 2, note: 'Knee felt tight.', weekStart: '2026-11-23' });
  await button(page, t.done).click();
  await expect(page).not.toHaveURL(/\/checkin/);

  await page.goto('/');
  await expect(shown(page, en.home.title)).toBeVisible();
  await expect(shown(page, t.cardTitle)).toHaveCount(0);
});

test('"Not now" hides the card for the week without sending anything', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/');
  await button(page, t.cardDismiss).click();
  await expect(shown(page, t.cardTitle)).toHaveCount(0);
  await page.reload();
  await expect(shown(page, en.home.title)).toBeVisible();
  await expect(shown(page, t.cardTitle)).toHaveCount(0);
  expect(backend.functionCalls).not.toContain('weekly-checkin');
});

test('the weight can be skipped: nothing is sent for it, and the summary leaves it out', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  await page.goto('/checkin?planned=3');
  await button(page, t.weightSkip).click();
  await expect(shown(page, t.weightSkipped)).toBeVisible();
  await page.getByRole('checkbox', { name: 'Great', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Deep', exact: true }).click();
  await button(page, t.save).click();
  await expect(page.getByTestId('checkin-summary')).toBeVisible();
  const sent = backend.writes.filter((w) => w.path.endsWith('/weekly-checkin')).at(-1)!.body as Record<string, unknown>;
  expect(sent.weightKg).toBeUndefined();
  expect(sent).toMatchObject({ energy: 5, sleep: 5, workoutsPlanned: 3 });
  await expect(page.getByTestId('checkin-summary').getByText(/^Weight:/)).toHaveCount(0);
});
