import { expect, test, type Page } from '@playwright/test';
import { course1 } from '../../src/game/course/course1';
import { checkpoints, finishSolid, topCentre, type Vec3 } from '../../src/game/course/types';
import { MAX_RENDER_RATIO } from '../../src/engine/renderScale';
import { advanceSteps, hasWebGpuAdapter, openGame, projectRenderer } from './helpers';

/** Draw calls per frame, all passes (shadow map + main); see docs/qa/test-plan.md "Budgets". */
const DRAW_CALL_BUDGET = 60;

const stats = (page: Page) => page.evaluate(() => window.__GAME__?.stats());

test.describe('performance', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    if (projectRenderer(testInfo) === 'webgpu') {
      test.skip(!(await hasWebGpuAdapter(page)), 'No WebGPU adapter available in this browser');
    }
  });

  test('draw calls stay under budget across the course, zoomed out', async ({ page }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 10, settleFrames: 2 });
    // Widest view: camera zoomed all the way out and looking down over the course.
    await page.evaluate(() =>
      window.__GAME__?.input.set({ cameraOrbit: { x: 0, y: 1e6 }, cameraZoom: 1e6 }),
    );
    await advanceSteps(page, 1);
    await page.evaluate(() => window.__GAME__?.input.clear());

    const finish = finishSolid(course1);
    const spots: Vec3[] = [
      course1.stages[0]?.spawn ?? { x: 0, y: 0, z: 0 },
      ...checkpoints(course1).map(topCentre),
      ...(finish ? [topCentre(finish)] : []),
    ];
    const seen: { drawCalls: number; activeMeshes: number }[] = [];
    for (const spot of spots) {
      await page.evaluate(([x, y, z]) => window.__GAME__?.debug.teleport(x, y, z), [
        spot.x,
        spot.y,
        spot.z,
      ] as const);
      await advanceSteps(page, 2);
      // A couple of frames so the counters describe a frame rendered at this spot.
      const frame = await page.evaluate(() => window.__GAME__?.frameCount() ?? 0);
      await expect
        .poll(() => page.evaluate(() => window.__GAME__?.frameCount() ?? 0))
        .toBeGreaterThan(frame + 2);
      const s = await stats(page);
      if (!s) throw new Error('Debug API missing');
      seen.push({ drawCalls: s.drawCalls, activeMeshes: s.activeMeshes });
      expect(s.drawCalls).toBeGreaterThan(0);
      expect(s.activeMeshes).toBeLessThanOrEqual(s.totalMeshes);
    }
    const worst = Math.max(...seen.map((s) => s.drawCalls));
    testInfo.annotations.push({ type: 'draw calls', description: JSON.stringify(seen) });
    expect(worst).toBeLessThanOrEqual(DRAW_CALL_BUDGET);
  });

  test.describe('on a 3x screen', () => {
    test.use({ deviceScaleFactor: 3 });

    test('renders at most at the capped pixel ratio, also after the ratio changes', async ({
      page,
    }, testInfo) => {
      await openGame(page, projectRenderer(testInfo), { freeze: 5, settleFrames: 2 });
      await expectRenderRatio(page, MAX_RENDER_RATIO);

      // Browser zoom or a move to another screen changes the ratio while the game runs.
      const cdp = await page.context().newCDPSession(page);
      const viewport = page.viewportSize() ?? { width: 1280, height: 720 };
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        ...viewport,
        deviceScaleFactor: 1.5,
        mobile: false,
      });
      await expect.poll(() => page.evaluate(() => window.devicePixelRatio)).toBe(1.5);
      await expectRenderRatio(page, 1.5);

      await cdp.send('Emulation.setDeviceMetricsOverride', {
        ...viewport,
        deviceScaleFactor: 3,
        mobile: false,
      });
      await expectRenderRatio(page, MAX_RENDER_RATIO);
    });
  });

  test('renders at the full pixel ratio on a 1x screen', async ({ page }, testInfo) => {
    await openGame(page, projectRenderer(testInfo), { freeze: 5, settleFrames: 2 });
    await expectRenderRatio(page, 1);
  });
});

/** Waits until the game renders at `ratio` device pixels per CSS pixel of the canvas. */
async function expectRenderRatio(page: Page, ratio: number): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__GAME__?.stats();
        const canvas = document.getElementById('game-canvas');
        // Render pixels per CSS pixel, rounded to absorb the integer drawing-buffer size.
        return {
          scaling: s?.hardwareScaling,
          x: Math.round(((s?.renderWidth ?? 0) / (canvas?.clientWidth ?? 1)) * 100) / 100,
          y: Math.round(((s?.renderHeight ?? 0) / (canvas?.clientHeight ?? 1)) * 100) / 100,
        };
      }),
    )
    .toEqual({ scaling: 1 / ratio, x: ratio, y: ratio });
}
