import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { Engine } from '@babylonjs/core/Engines/engine';
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import type { RendererPreference } from '../core/options';
import { hardwareScalingFor } from './renderScale';

export type RendererKind = 'webgpu' | 'webgl2';

export interface EngineResult {
  engine: AbstractEngine;
  renderer: RendererKind;
}

/**
 * Creates a WebGPU engine when available (and allowed), otherwise a WebGL2 engine.
 * `preserveDrawingBuffer` stays off for performance; tests read pixels via screenshots.
 */
export async function createEngine(
  canvas: HTMLCanvasElement,
  preference: RendererPreference,
): Promise<EngineResult> {
  if (preference !== 'webgl2' && (await WebGPUEngine.IsSupportedAsync)) {
    try {
      // The pixel ratio is handled by `keepRenderScale` (capped); Babylon's own adaptation would
      // rescale again on every ratio change and undo the cap.
      const engine = new WebGPUEngine(canvas, { antialias: true, adaptToDeviceRatio: false });
      await engine.initAsync();
      return { engine, renderer: 'webgpu' };
    } catch (error) {
      if (preference === 'webgpu') throw error;
      console.warn('WebGPU initialisation failed, falling back to WebGL2.', error);
    }
  } else if (preference === 'webgpu') {
    throw new Error('WebGPU was requested but is not supported by this browser.');
  }

  const engine = new Engine(canvas, true, { stencil: true }, false);
  return { engine, renderer: 'webgl2' };
}

/** Sets the hardware scaling for the current device pixel ratio (capped); no-op when unchanged. */
function applyRenderScale(engine: AbstractEngine): void {
  const level = hardwareScalingFor(window.devicePixelRatio);
  // setHardwareScalingLevel resizes the drawing buffer itself.
  if (engine.getHardwareScalingLevel() !== level) engine.setHardwareScalingLevel(level);
}

/**
 * Renders at the device pixel ratio, capped at `MAX_RENDER_RATIO` (high-DPR phones would otherwise
 * render up to 9× the pixels). Applies it now and re-checks before every frame, since the ratio
 * changes with browser zoom and when a window moves to another screen (which doesn't always fire
 * `resize`). Engines must be created with `adaptToDeviceRatio: false`.
 */
export function keepRenderScale(engine: AbstractEngine): void {
  applyRenderScale(engine);
  engine.onBeginFrameObservable.add(() => {
    applyRenderScale(engine);
  });
}
