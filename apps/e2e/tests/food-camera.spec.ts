import { expect, test, type Page } from '@playwright/test';
import { en } from '../../mobile/src/copy/en';
import { button, shown, signedInWithPlan } from '../support/app';

// #401: on the web the meal photo is taken with the camera (Chromium's fake one here); the gallery is the second option.
const p = en.food.photo;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

test.use({
  permissions: ['camera'],
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  },
});

/** Remember every camera track the page opens, so a test can see that the camera was switched off. */
async function watchCamera(page: Page) {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { cameraTracks: tracks });
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await real(constraints);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
}
const cameraStates = (page: Page) =>
  page.evaluate(() => (window as unknown as { cameraTracks: MediaStreamTrack[] }).cameraTracks.map((t) => t.readyState));

test('the camera opens first; the shutter sends a JPEG to be read and switches the camera off', async ({ page }) => {
  await watchCamera(page);
  const backend = await signedInWithPlan(page);
  await page.goto('/scan-photo');
  await expect(page.getByTestId('camera-video')).toBeVisible();
  await expect(button(page, p.take)).toBeEnabled();
  await expect(button(page, p.gallery)).toBeVisible();
  const sent = page.waitForRequest((r) => r.url().includes('/functions/v1/scan-food') && r.method() === 'POST');
  await button(page, p.take).click();
  // A JPEG, in base64.
  expect((await sent).postData()).toContain('/9j/');
  await expect(page.getByTestId('scan-item').first()).toBeVisible();
  expect(backend.functionCalls.filter((c) => c === 'scan-food')).toHaveLength(1);
  expect(await cameraStates(page)).toEqual(['ended']);
});

test('leaving the screen switches the camera off', async ({ page }) => {
  await watchCamera(page);
  await signedInWithPlan(page);
  await page.goto('/nutrition');
  await button(page, en.food.scanFood).click();
  await expect(button(page, p.take)).toBeEnabled();
  await button(page, p.close).click();
  await expect(page).toHaveURL(/\/nutrition/);
  await expect.poll(() => cameraStates(page)).toEqual(['ended']);
});

test('camera access refused: a clear message and the gallery, which still works', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  await signedInWithPlan(page);
  await page.goto('/scan-photo');
  await expect(shown(page, p.cameraDenied)).toBeVisible();
  await expect(button(page, p.take)).toHaveCount(0);
  const chooser = page.waitForEvent('filechooser');
  await button(page, p.gallery).click();
  await (await chooser).setFiles({ name: 'plate.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByTestId('scan-item').first()).toBeVisible();
});

test('a browser with no camera says so and offers the gallery', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('none', 'NotFoundError'));
  });
  await signedInWithPlan(page);
  await page.goto('/scan-photo');
  await expect(shown(page, p.cameraNone)).toBeVisible();
  await expect(button(page, p.gallery)).toBeVisible();
});

test('with two cameras there is a switch, which asks for the front one', async ({ page }) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const real = media.getUserMedia.bind(media);
    const asked: unknown[] = [];
    Object.assign(window, { asked });
    media.getUserMedia = (constraints) => {
      asked.push((constraints?.video as MediaTrackConstraints).facingMode);
      return real(constraints);
    };
    media.enumerateDevices = async () => [{ kind: 'videoinput' }, { kind: 'videoinput' }] as MediaDeviceInfo[];
  });
  await signedInWithPlan(page);
  await page.goto('/scan-photo');
  await button(page, p.switchCamera).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { asked: unknown[] }).asked)).toEqual(['environment', 'user']);
  await expect(button(page, p.take)).toBeEnabled();
});
