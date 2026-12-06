import { expect, test, type Page } from '@playwright/test';
import { advanceSteps, hasWebGpuAdapter, openGame, projectRenderer } from './helpers';

const lava = (page: Page) => page.evaluate(() => window.__GAME__?.surfaces().lava);

test.describe('surfaces', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (projectRenderer(testInfo) === 'webgpu') {
      test.skip(!(await hasWebGpuAdapter(page)), 'No WebGPU adapter available in this browser');
    }
  });

  test('lava flows with simulation time, identically for equal step counts', async ({
    page,
  }, testInfo) => {
    const renderer = projectRenderer(testInfo);
    await openGame(page, renderer, { freeze: 30, settleFrames: 2 });
    const first = await lava(page);
    expect(first?.meshes).toBe(1);
    // Shader effects (flow, waves) are on for lava and water, not for the cloud sea.
    const all = await page.evaluate(() => window.__GAME__?.surfaces());
    expect([all?.lava?.fx, all?.water?.fx, all?.clouds?.fx]).toEqual([true, true, false]);
    await advanceSteps(page, 60);
    const later = await lava(page);
    expect(later?.offset).not.toEqual(first?.offset);

    // A fresh load frozen at the same step renders the same offset (deterministic screenshots).
    await openGame(page, renderer, { freeze: 30, settleFrames: 2 });
    expect(await lava(page)).toEqual(first);
  });

  test('the cloud sea drifts with simulation time (horizon view kept for review)', async ({
    page,
  }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 10, settleFrames: 2 });
    const clouds = () => page.evaluate(() => window.__GAME__?.surfaces().clouds);
    const first = await clouds();
    expect(first).toBeDefined();
    // Look up towards the horizon (lowest pitch), zoomed out.
    await page.evaluate(() =>
      window.__GAME__?.input.set({ cameraOrbit: { x: 0, y: -1e6 }, cameraZoom: 1e6 }),
    );
    await advanceSteps(page, 30);
    await page.evaluate(() => window.__GAME__?.input.clear());
    await advanceSteps(page, 30);
    expect((await clouds())?.offset).not.toEqual(first?.offset);
    await page.locator('#game-canvas').screenshot({ path: testInfo.outputPath('sky.png') });
  });

  test('water is as deadly as lava', async ({ page }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 10, settleFrames: 2 });
    // Both stage 3 pools merge into one water mesh.
    expect(await page.evaluate(() => window.__GAME__?.surfaces().water?.meshes)).toBe(1);
    // Drop onto stage 3's water under the ferry (top y −1.5).
    await page.evaluate(() => window.__GAME__?.debug.teleport(2, -1, 56));
    await advanceSteps(page, 20);
    const run = await page.evaluate(() => window.__GAME__?.run());
    expect(run?.deaths).toBe(1);
    expect(run?.lastDeath).toBe('hazard');
  });

  test('stage 3 water close-up', async ({ page }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 10, settleFrames: 2 });
    // Ride position on the ferry's start, looking down over the water.
    await page.evaluate(() => {
      window.__GAME__?.debug.teleport(0, 1.5, 48.5);
      window.__GAME__?.input.set({ cameraOrbit: { x: 0, y: 80 } });
    });
    await advanceSteps(page, 30);
    await page.evaluate(() => window.__GAME__?.input.clear());
    await advanceSteps(page, 5);
    expect(await page.evaluate(() => window.__GAME__?.run().deaths)).toBe(0);
    await page.locator('#game-canvas').screenshot({ path: testInfo.outputPath('water.png') });
  });

  test('stage 2 lava close-up', async ({ page }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 10, settleFrames: 2 });
    // Stand on the stepping stone in the middle of the stage 2 pool, looking down on it.
    await page.evaluate(() => {
      window.__GAME__?.debug.teleport(0, 2, 28);
      window.__GAME__?.input.set({ cameraOrbit: { x: 0, y: 60 } });
    });
    await advanceSteps(page, 30);
    await page.evaluate(() => window.__GAME__?.input.clear());
    await advanceSteps(page, 5);
    // The stone is safe; the lava around it is drawn as the lava surface.
    expect(await page.evaluate(() => window.__GAME__?.run().deaths)).toBe(0);
    expect((await lava(page))?.meshes).toBe(1);
    // Kept on disk for review (test-results/…/lava.png); the visual baselines guard regressions.
    const shot = await page
      .locator('#game-canvas')
      .screenshot({ path: testInfo.outputPath('lava.png') });
    await testInfo.attach('lava.png', { body: shot, contentType: 'image/png' });
  });
});
