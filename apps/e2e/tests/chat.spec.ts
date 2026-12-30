import { expect, test } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

const t = en.chat;
const kett = en.coach.mascots.kett.name;

test('a Pro user tapping the Today chat button is sent to the plans page with Elite preselected', async ({ page }) => {
  await signedInWithPlan(page);
  await page.goto('/');
  await expect(shown(page, en.home.title)).toBeVisible();
  await button(page, t.todayButton).click();
  await expect(page).toHaveURL(/\/paywall\?tier=elite/);
  // The Elite card is preselected, so its button is enabled and names Elite.
  await expect(page.getByRole('radio', { name: new RegExp(`^Elite`) }).first()).toBeChecked();
});

test('an Elite user chats with the coach: header, memory chips, chip reply and a typed reply', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.tier = 'elite';
  backend.state.memoryFacts = [
    { id: 'f1', fact: 'Left knee, Nov' },
    { id: 'f2', fact: 'No dairy' },
  ];
  backend.state.coachReplies = [
    { reply: 'You have 1,780 kcal left. Try the chicken rice bowl: 48 g protein, ready in 15 min.' },
    { reply: 'Got it. I’ll keep that in mind for your next plan.' },
  ];
  await page.goto('/chat');
  await expect(shown(page, kett)).toBeVisible();
  await expect(shown(page, t.online)).toBeVisible();
  await expect(shown(page, t.eliteBadge)).toBeVisible();
  await expect(shown(page, t.remembers(kett))).toBeVisible();
  await expect(shown(page, 'Left knee, Nov')).toBeVisible();
  await expect(shown(page, 'No dairy')).toBeVisible();

  // A quick reply sends at once and shows the coach's answer.
  await button(page, t.quickReplies[0]).click();
  await expect(shown(page, t.quickReplies[0])).toBeVisible();
  await expect(page.getByText('Try the chicken rice bowl')).toBeVisible();
  expect(backend.writes.filter((w) => w.path.endsWith('/coach-chat')).at(-1)!.body).toEqual({ message: t.quickReplies[0] });

  // Typing a message and pressing Send.
  await page.getByLabel(t.inputLabel(kett)).fill('Swap my squats');
  await button(page, t.send).click();
  await expect(page.getByText('Swap my squats')).toBeVisible();
  await expect(shown(page, 'Got it. I’ll keep that in mind for your next plan.')).toBeVisible();
});

test('the coach adds the safety note on a health message and the swap card applies with Undo', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.tier = 'elite';
  backend.state.coachReplies = [
    { reply: 'Thanks for telling me. Same knee as in November, right? Let’s go easy on it this week.', safety: true },
    {
      reply: 'Swapped for Saturday. Easier on your knee.',
      action: { type: 'swap', label: 'Easier on your knee, Saturday', detail: 'Back squat -> Leg press', payload: { rows: [{ from: 'Back squat', to: 'Leg press' }, { from: 'Lunges', to: 'Glute bridge' }] } },
    },
  ];
  await page.goto('/chat');
  await expect(shown(page, t.eliteBadge)).toBeVisible();
  await page.getByLabel(t.inputLabel(kett)).fill('My left knee feels sore');
  await button(page, t.send).click();
  await expect(shown(page, t.safety)).toBeVisible();

  await button(page, t.quickReplies[1]).click();
  await expect(shown(page, 'Back squat')).toBeVisible();
  await expect(shown(page, 'Leg press')).toBeVisible();
  await button(page, t.swapApply).click();
  // Applying shows the toast with Undo and records the swaps.
  await expect(shown(page, t.swappedToast)).toBeVisible();
  await expect(button(page, t.undo)).toBeVisible();
  await expect.poll(() => backend.writesTo('/plan_swaps').length).toBe(2);
  await button(page, t.undo).click();
  await expect(shown(page, t.unswapped)).toBeVisible();
});

test('offline: the message stays with "Tap to retry" and the retry sends it again', async ({ page }) => {
  const backend = await signedInWithPlan(page);
  backend.state.tier = 'elite';
  backend.state.chatOffline = true;
  backend.state.coachReplies = [{ reply: 'Got it. I’ll keep that in mind for your next plan.' }];
  await page.goto('/chat');
  await expect(shown(page, t.eliteBadge)).toBeVisible();
  await page.getByLabel(t.inputLabel(kett)).fill('Shorter workout');
  await button(page, t.send).click();
  // The offline toast shows and the bubble stays with "Tap to retry".
  await expect(shown(page, t.errorOffline)).toBeVisible();
  await expect(shown(page, t.retry)).toBeVisible();
  backend.state.chatOffline = false;
  await page.getByRole('button', { name: new RegExp(t.retry) }).click();
  await expect(shown(page, 'Got it. I’ll keep that in mind for your next plan.')).toBeVisible();
  await expect(shown(page, t.retry)).toHaveCount(0);
});
