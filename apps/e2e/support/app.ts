import { type Page, expect } from '@playwright/test';
import { authCopy } from '../../mobile/src/auth/copy';
import { en } from '../../mobile/src/copy/en';
import { type Backend, installFakeBackend } from './fake-backend';
import { NUTRITION_PLAN, SESSION_STORAGE_KEY, USER, WORKOUT_PLAN, fakeSession } from './fixtures';

// Labels come from the app's own copy file, so a wording change cannot silently break the tests.

const o = en.onboarding.steps;
export const CHECKOUT_PATH = '/e2e-checkout';

/** Fixed date: a Monday, so with preferred days Mon and Thu "Upper body" is today's workout. */
export const FIXED_NOW = new Date('2026-11-23T10:00:00Z');

export async function start(page: Page, { fixedTime = true } = {}): Promise<Backend> {
  // A frozen clock keeps dates stable, but JS animations read `Date.now()` and would never advance: tests of motion turn it off.
  if (fixedTime) await page.clock.setFixedTime(FIXED_NOW);
  // The fake "Stripe Checkout" page: Stripe's hosted page is not part of this suite.
  // On the context, not the page: Checkout opens in a new tab.
  await page.context().route(`**${CHECKOUT_PATH}**`, (route) => route.fulfill({ contentType: 'text/html', body: '<h1>Stripe Checkout (test stub)</h1>' }));
  return installFakeBackend(page, { checkoutUrl: `http://localhost:${process.env.E2E_PORT ?? 4173}${CHECKOUT_PATH}` });
}

const chip = (page: Page, label: string) => page.getByRole('checkbox', { name: label, exact: true });
const button = (page: Page, label: string) => page.getByRole('button', { name: label, exact: true });
/** Text that is on screen. Expo Router keeps earlier screens mounted but hidden, so plain `getByText` can match those too. */
const shown = (page: Page, text: string, exact = true) => page.getByText(text, { exact }).filter({ visible: true }).first();
export { button, chip, shown };

/** The quiz (13 screens) with a synthetic profile. Ends on "Building your plan…" with the account modal open. */
export async function completeQuiz(page: Page, { waitForModal = true } = {}): Promise<void> {
  await button(page, o.welcome.cta).click();
  await button(page, o.coachStyle.skip).click(); // coach: Kett, friendly, by default

  await chip(page, o.goal.options.recomp).click();
  await button(page, en.common.continue).click();

  await chip(page, o.basics.sex.male).click();
  await button(page, en.common.continue).click();

  await chip(page, o.experience.options.beginner).click();
  await button(page, en.common.continue).click();

  await chip(page, o.availability.weekdays.mon).click();
  await chip(page, o.availability.weekdays.thu).click();
  await button(page, en.common.continue).click();

  await placeCard(page, 'full').click();
  await button(page, en.common.continue).click();

  await button(page, o.injuries.skip).click();

  await chip(page, o.activity.options.light).click();
  await button(page, en.common.continue).click();

  await chip(page, o.diet.diet.omnivore).click();
  await chip(page, '3').click();
  await button(page, en.common.continue).click();

  await button(page, en.common.continue).click(); // allergies: none

  await button(page, o.budget.skip).click();

  for (const k of ['terms', 'privacy', 'healthData', 'disclaimer'] as const) await chip(page, o.consents[k]).click();
  await button(page, o.consents.cta).click();

  // Screen 14 before the account exists: the calories are calculated here, then the account modal opens over it.
  if (waitForModal) await expect(page.getByRole('dialog', { name: en.plan.generating.accountTitle })).toBeVisible();
}

/** The Create account form with a synthetic email and password. With "Confirm email" off in the fake, you are signed in at once. */
export async function signUpWithPassword(page: Page, email = 'e2e-user@example.test', password = 'e2e-password-1'): Promise<void> {
  // The account modal now opens on the simple method chooser; the sign-in page opens on the form directly.
  const emailOption = page.getByRole('button', { name: authCopy.emailSignUp, exact: true });
  if (await emailOption.isVisible().catch(() => false)) await emailOption.click();
  await page.getByLabel(authCopy.emailLabel, { exact: true }).fill(email);
  await page.getByLabel(authCopy.passwordLabel, { exact: true }).fill(password);
  await page.getByRole('button', { name: authCopy.createAccount, exact: true }).click();
}

/** Give the fake backend a generated plan, a profile and a paid plan: what a returning user has. */
export function seedPlan(backend: Backend): void {
  backend.completeCheckout();
  const job = (id: string, kind: 'workout_plan' | 'nutrition_plan', plan: unknown) => ({ id, kind, status: 'done', created_at: new Date().toISOString(), result: { plan } });
  backend.state.jobs = [
    job('20000000-0000-4000-8000-000000000001', 'workout_plan', WORKOUT_PLAN),
    job('20000000-0000-4000-8000-000000000002', 'nutrition_plan', NUTRITION_PLAN),
  ];
  // The full set of onboarding answers (what the quiz stores in `profiles.onboarding`), so "Your profile" can edit them.
  backend.state.profile = {
    user_id: USER.id, // the app filters by its own user id, and the fake applies that filter
    sex: 'male',
    birth_date: '1996-07-01',
    height_cm: 180,
    weight_kg: 80,
    goal: 'recomp',
    experience: 'beginner',
    units: 'metric',
    onboarding: {
      version: 1,
      goalType: 'recomp',
      sex: 'male',
      age: 30,
      heightCm: 180,
      weightKg: 80,
      units: 'metric',
      experience: 'beginner',
      daysPerWeek: 2,
      sessionMinutes: 45,
      preferredDays: ['mon', 'thu'],
      location: 'gym',
      equipment: ['full_gym'],
      contraindications: [],
      activity: 'light',
      diet: 'omnivore',
      mealsPerDay: 3,
      allergens: [],
      dislikes: [],
      consents: { terms: true, privacy: true, healthData: true, disclaimer: true, notifications: false },
    },
  };
}

/** A signed-in Pro user whose plan is already generated, on Home. */
export async function signedInWithPlan(page: Page, opts: { fixedTime?: boolean } = {}): Promise<Backend> {
  const backend = await start(page, opts);
  seedPlan(backend);
  await page.addInitScript(([key, session]) => localStorage.setItem(key, JSON.stringify(session)), [SESSION_STORAGE_KEY, fakeSession()] as const);
  await page.goto('/');
  return backend;
}

/** Opens a Settings row (its name is the label, then the current value: "Appearance: System"). */
export async function openSettingsRow(page: Page, label: string): Promise<void> {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await page.getByRole('button', { name: new RegExp(`^${escaped}`) }).filter({ visible: true }).first().click();
}

/** Opens Settings: its tab in the sidebar on wider windows, or Your profile -> Settings on a phone. */
export async function openSettings(page: Page): Promise<void> {
  const name = en.home.tabs.settings;
  const tab = page.getByRole('tab', { name, exact: true });
  if (await tab.count()) {
    await tab.click();
    return;
  }
  // The Today header has no gear (the mockup has chat, bell and streak only): Settings lives on the profile.
  await page.getByRole('button', { name: en.home.header.profile, exact: true }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/profile$/);
  await page.getByRole('button', { name, exact: true }).filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/settings$/);
}

/** The plan picker's one button, "Continue with <plan> · <price>". */
export const planCta = (page: Page, plan = '(Basic|Pro|Elite)') => page.getByRole('button', { name: new RegExp(`^${en.paywall.cta(plan, '')}`) }).filter({ visible: true });

/** A "Where you train" card: Full gym, Basic gym, At home or No equipment. */
export const placeCard = (page: Page, place: 'full' | 'basic' | 'home' | 'none') =>
  page.getByRole('radio', { name: new RegExp(`^${en.onboarding.steps.equipment.places[place].label}\\.`) });

/** The live workout's main button, "Log set 2 · 10 kg × 8". */
export const logSetButton = (page: Page) => page.getByRole('button', { name: new RegExp(`^${en.workout.logSet} \\d`) }).filter({ visible: true });

/** Logs every remaining set (skipping the rest timer), then presses Finish. A workout only finishes after all sets, as in the mockup. */
export async function completeWorkout(page: Page): Promise<void> {
  for (let i = 0; i < 20; i++) {
    const log = logSetButton(page).first();
    if (!(await log.isVisible().catch(() => false))) break;
    if (await log.isDisabled()) await button(page, 'Increase Weight').click();
    await log.click();
    const skip = button(page, en.workout.skipRest);
    if (await skip.isVisible().catch(() => false)) await skip.click();
  }
  await button(page, en.workout.finish).filter({ visible: true }).first().click();
}
