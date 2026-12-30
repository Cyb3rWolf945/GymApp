import { expect, type Page, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, logSetButton, shown, signedInWithPlan } from '../support/app';
import type { Backend } from '../support/fake-backend';

// #361: the Community feed. Posts come from the `community_feed` rpc; reactions and reports are the person's own rows.
const c = en.community;
const post = (over: Record<string, unknown> = {}) => ({
  id: '50000000-0000-4000-8000-000000000001', author: 'Maya', mine: false, kind: 'record', title: 'Bench 45 kg', detail: 'Up from 30 kg', text: 'Small steps every week.',
  goal: 'bulk', place: 'home', coach_kind: 'blaze', created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(), me_too: 3, inspired: 1, high_five: 0, my_reactions: [], ...over,
});

async function open(page: Page, posts = [post()]): Promise<Backend> {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  backend.state.rpc = { community_feed: posts };
  await page.goto('/community');
  await expect(shown(page, c.intro.like_you)).toBeVisible();
  return backend;
}
const card = (page: Page) => page.getByTestId('community-post').filter({ visible: true }).first();

test('a post shows who, where, the win and their words; tabs change the intro; no ranks', async ({ page }) => {
  await open(page);
  await expect(card(page)).toContainText('Maya');
  await expect(card(page)).toContainText(`${c.places.home} · ${c.ago.hours(2)}`);
  await expect(card(page)).toContainText(c.goals.bulk!);
  await expect(card(page)).toContainText('Bench 45 kg');
  await expect(card(page)).toContainText('Small steps every week.');
  await expect(shown(page, c.privacy)).toBeVisible();
  for (const tab of ['everyone', 'comebacks', 'firsts'] as const) {
    await page.getByRole('checkbox', { name: c.tabs[tab], exact: true }).click();
    await expect(shown(page, c.intro[tab])).toBeVisible();
  }
  await expect(page.getByText(/rank|leaderboard|#\d/i)).toHaveCount(0);
});

test('a reaction counts at once, with Undo; a report hides the post', async ({ page }) => {
  const backend = await open(page);
  await card(page).getByRole('button', { name: c.reactionLabel(c.reactions.me_too, 3) }).click();
  await expect(card(page).getByRole('button', { name: c.reactionLabel(c.reactions.me_too, 4) })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => backend.writesTo('/community_reactions').length).toBe(1);
  await button(page, c.undo).filter({ visible: true }).first().click();
  await expect(card(page).getByRole('button', { name: c.reactionLabel(c.reactions.me_too, 3) })).toHaveAttribute('aria-pressed', 'false');
  await card(page).getByRole('button', { name: c.report }).click();
  await expect(page.getByTestId('community-post')).toHaveCount(0);
  await expect(shown(page, c.reported)).toBeVisible();
  expect(backend.writesTo('/community_reports')).toHaveLength(1);
});

test('after a workout, "Post win" picks a win, previews it and posts only that', async ({ page }) => {
  const backend = await signedInWithPlan(page, { fixedTime: false });
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const today = (new Date().getDay() + 6) % 7;
  const profile = backend.state.profile as { onboarding: Record<string, unknown> };
  profile.onboarding = { ...profile.onboarding, preferredDays: [days[today], days[(today + 3) % 7]] };
  await page.reload();
  await button(page, en.home.startWorkout).click();
  await button(page, 'Increase Weight').click();
  await logSetButton(page).click();
  await button(page, en.workout.finish).first().click();
  await button(page, en.workout.summary.share).click();
  await expect(page).toHaveURL(/\/community/);
  const preview = page.getByTestId('share-preview');
  await expect(preview).toBeVisible();
  await page.getByLabel(c.share.textLabel).fill('Showed up.');
  await expect(preview).toContainText('Showed up.');
  await button(page, c.share.post).click();
  await expect(shown(page, c.share.posted)).toBeVisible();
  const sent = backend.writesTo('/community-post')[0]!.body as Record<string, unknown>;
  expect(Object.keys(sent).sort()).toEqual(['detail', 'kind', 'text', 'title']);
  expect(sent.text).toBe('Showed up.');
});

test('Today and Profile lead to the Community', async ({ page }) => {
  await signedInWithPlan(page);
  await button(page, c.shortcut(0)).click();
  await expect(page).toHaveURL(/\/community/);
  await page.goto('/profile');
  await page.getByRole('button', { name: new RegExp(`^${c.profileRow}`) }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/community/);
});
