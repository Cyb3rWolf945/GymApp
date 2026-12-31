import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { type Page, test } from '@playwright/test';
import { button, completeQuiz, logSetButton, signedInWithPlan, start } from '../support/app';
import { en } from '../../mobile/src/copy/en';
import type { Backend } from '../support/fake-backend';

// Design consistency check: each app screen next to its mockup in docs/design/playful/screens/each/, plus a
// difference score (0 = identical, 100 = nothing alike). Not part of the E2E suite. Run it from apps/e2e:
//   pnpm build:web && COMPARE_DIR=/tmp/compare npx playwright test -c playwright.shots.config.ts design-compare --project phone
// Output: <COMPARE_DIR>/<Screen>.png (mockup | app | difference heat map) and report.md (sorted, worst first).

const DIR = process.env.COMPARE_DIR ?? '/tmp/compare';
const MOCKUPS = resolve(__dirname, '../../../docs/design/playful/screens/each');
const ONLY = process.env.SCREENS?.split(',').map((s) => s.trim()); // e.g. SCREENS=Main,Workout

type Setup = (page: Page) => Promise<void>;
interface Screen { name: string; path: string; signedIn: boolean; dark?: boolean; elite?: boolean; fixedTime?: boolean; seed?: (backend: Backend) => void; then?: Setup }

const tapLog: Setup = async (page) => {
  // The raised Log button in the tab bar (labelled "Quick log"), not the "Log a meal" tiles.
  await page.getByRole('button', { name: en.quickLog.title, exact: true }).filter({ visible: true }).first().click();
};

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
/** The scan result: pick a photo on Food; the fake backend answers `scan-food`. */
const scanResult: Setup = async (page) => {
  await page.getByRole('button', { name: en.food.photoCta, exact: true }).filter({ visible: true }).first().click();
  await page.getByTestId('photo-input').setInputFiles({ name: 'plate.png', mimeType: 'image/png', buffer: PNG });
  await page.getByTestId('scan-item').first().waitFor({ timeout: 15_000 });
};

/** Today → Start workout → the live workout. */
const startWorkout: Setup = async (page) => {
  await button(page, en.home.startWorkout).filter({ visible: true }).first().click();
  await page.waitForURL(/\/workout/);
};
/** Start, log two sets, finish → Workout done. */
const finishWorkout: Setup = async (page) => {
  await startWorkout(page);
  for (let i = 0; i < 2; i++) {
    // Like the share-summary E2E: 10 kg on the first set (the next set starts from it).
    if (i === 0) for (let k = 0; k < 4; k++) await button(page, 'Increase Weight').click();
    await logSetButton(page).click();
    await page.waitForTimeout(600);
    const skip = button(page, en.workout.skipRest);
    if (await skip.isVisible().catch(() => false)) await skip.click();
  }
  const finish = button(page, en.workout.finish).filter({ visible: true }).first();
  if (!/workout-summary/.test(page.url()) && (await finish.isVisible().catch(() => false))) await finish.click();
  await page.waitForURL(/workout-summary/, { timeout: 15_000 });
};
/** The whole quiz with the synthetic profile → Building your plan. */
const quiz: Setup = async (page) => completeQuiz(page, { waitForModal: false });

/** Mockup name → app route. Onboarding is signed out; everything else uses the seeded Pro user. */
export const SCREENS: Screen[] = [
  { name: 'OnbWelcome', path: '/onboarding', signedIn: false },
  { name: 'OnbCoach', path: '/onboarding/coachStyle', signedIn: false },
  { name: 'OnbGoal', path: '/onboarding/goal', signedIn: false },
  { name: 'OnbBody', path: '/onboarding/basics', signedIn: false },
  { name: 'OnbDays', path: '/onboarding/availability', signedIn: false },
  { name: 'OnbGear', path: '/onboarding/equipment', signedIn: false },
  { name: 'OnbBuild', path: '/onboarding', signedIn: false, then: quiz },
  { name: 'Main', path: '/', signedIn: true },
  { name: 'MainDark', path: '/', signedIn: true, dark: true },
  { name: 'QuickLog', path: '/', signedIn: true, then: tapLog },
  { name: 'Checkin', path: '/checkin', signedIn: true },
  { name: 'Plan', path: '/plan', signedIn: true },
  { name: 'Exercise', path: '/exercise/barbell-bench-press', signedIn: true },
  { name: 'Workout', path: '/', signedIn: true, then: startWorkout },
  { name: 'Summary', path: '/', signedIn: true, then: finishWorkout },
  { name: 'Nutrition', path: '/nutrition', signedIn: true },
  { name: 'Recipe', path: '/recipe/oats-and-berries', signedIn: true },
  { name: 'Shopping', path: '/shopping', signedIn: true },
  { name: 'Scan', path: '/food', signedIn: true, then: scanResult },
  { name: 'Progress', path: '/progress', signedIn: true, fixedTime: false, seed: (backend) => { backend.state.history = new Date(); } },
  { name: 'Profile', path: '/profile', signedIn: true },
  { name: 'Community', path: '/community', signedIn: true },
  { name: 'Settings', path: '/settings', signedIn: true },
  { name: 'Paywall', path: '/paywall', signedIn: true },
  { name: 'Chat', path: '/chat', signedIn: true, elite: true },
  { name: 'Notifs', path: '/notifications', signedIn: true },
];

const W = 390;
const H = 844;

/** Draws mockup | app | heat map in the page and returns the PNG plus a 0–100 difference score. */
async function compose(page: Page, mockup: string, app: string): Promise<{ png: Buffer; score: number; blank: boolean }> {
  const out = await page.evaluate(
    async ({ mockup, app, W, H }) => {
      const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
      const [a, b] = await Promise.all([load(mockup), load(app)]);
      const draw = (img: HTMLImageElement) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, Math.min(H, (img.height * W) / img.width)); return x.getImageData(0, 0, W, H); };
      const da = draw(a), db = draw(b);
      const c = document.createElement('canvas'); c.width = W * 3 + 32; c.height = H + 40; const x = c.getContext('2d')!;
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#1D1A33'; x.font = '800 18px sans-serif';
      x.fillText('Mockup', 8, 26); x.fillText('App', W + 24, 26); x.fillText('Difference', W * 2 + 40, 26);
      x.putImageData(da, 0, 40); x.putImageData(db, W + 16, 40);
      const heat = x.createImageData(W, H); let sum = 0;
      for (let i = 0; i < da.data.length; i += 4) {
        const d = (Math.abs(da.data[i] - db.data[i]) + Math.abs(da.data[i + 1] - db.data[i + 1]) + Math.abs(da.data[i + 2] - db.data[i + 2])) / 3;
        sum += d; heat.data[i] = 255; heat.data[i + 1] = 255 - d; heat.data[i + 2] = 255 - d; heat.data[i + 3] = 255;
      }
      x.putImageData(heat, W * 2 + 32, 40);
      let lo = 255, hi = 0;
      for (let i = 0; i < db.data.length; i += 4 * 97) { const v = db.data[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      return { url: c.toDataURL('image/png'), score: Math.round((sum / (W * H) / 255) * 1000) / 10, blank: hi - lo < 12 };
    },
    { mockup, app, W, H },
  );
  return { png: Buffer.from(out.url.split(',')[1], 'base64'), score: out.score, blank: out.blank };
}

/** The splash shows only the brand name for 1–3 s; wait until the screen has real content. */
async function waitPastSplash(page: Page) {
  await page.waitForFunction(() => { const t = document.body.innerText.trim(); return t.length > 0 && t !== 'Fuelift'; }, undefined, { timeout: 15_000 }).catch(() => undefined);
  await page.waitForLoadState('networkidle').catch(() => undefined);
}

const dataUrl = (buf: Buffer, type: string) => `data:${type};base64,${buf.toString('base64')}`;

test('app screens next to the mockups', async ({ browser }) => {
  test.setTimeout(20 * 60_000);
  mkdirSync(DIR, { recursive: true });
  const rows: { name: string; score: number | null; note: string }[] = [];
  const canvas = await browser.newPage();
  await canvas.setContent('<html><body></body></html>');

  for (const s of SCREENS.filter((x) => !ONLY || ONLY.includes(x.name))) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: s.dark ? 'dark' : 'light', reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
    const page = await ctx.newPage();
    page.setDefaultTimeout(15_000); // one stuck setup must not stall the whole run
    try {
      // The theme to compare in, and the cookie banner already answered (it would cover the screen).
      await page.addInitScript((dark) => {
        localStorage.setItem('fuelift.theme', dark ? 'dark' : 'light');
        localStorage.setItem('fuelift.tracking_choice', 'rejected');
      }, !!s.dark);
      if (s.signedIn) {
        const backend = await signedInWithPlan(page, { fixedTime: s.fixedTime ?? true });
        if (s.elite) backend.state.tier = 'elite';
        s.seed?.(backend);
      }
      else await start(page);
      await page.goto(s.path);
      await waitPastSplash(page);
      if (s.then) await s.then(page);
      await page.evaluate(() => document.fonts?.ready);
      await page.waitForTimeout(900);
      const app = await page.screenshot({ type: 'png' });
      const mockup = readFileSync(join(MOCKUPS, `${s.name}.jpg`));
      const { png, score, blank } = await compose(canvas, dataUrl(mockup, 'image/jpeg'), dataUrl(app, 'image/png'));
      writeFileSync(join(DIR, `${s.name}.png`), png);
      rows.push({ name: s.name, score, note: (blank ? 'BLANK SCREEN (setup or render problem) · ' : '') + page.url().replace(/^https?:\/\/[^/]+/, '') });
    } catch (e) {
      if (process.env.DEBUG_COMPARE) console.log(s.name, (e as Error).message);
      rows.push({ name: s.name, score: null, note: `failed: ${(e as Error).message.split('\n')[0]}` });
    } finally {
      await ctx.close();
    }
  }

  rows.sort((a, b) => (b.score ?? 101) - (a.score ?? 101));
  const md = ['# Design comparison', '', 'Score: 0 = identical to the mockup, higher = further away. Worst first.', '', '| Screen | Score | Ended on | Image |', '|---|---|---|---|',
    ...rows.map((r) => `| ${r.name} | ${r.score ?? '—'} | ${r.note} | ${r.score === null ? '' : `${r.name}.png`} |`)];
  writeFileSync(join(DIR, 'report.md'), md.join('\n') + '\n');
});
