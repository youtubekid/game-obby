import { describe, expect, it } from 'vitest';
import { hardwareScalingFor, MAX_RENDER_RATIO } from '../../src/engine/renderScale';

describe('hardwareScalingFor', () => {
  it('renders at the device pixel ratio up to the cap', () => {
    expect(hardwareScalingFor(1)).toBe(1);
    expect(hardwareScalingFor(1.5)).toBeCloseTo(1 / 1.5);
    expect(hardwareScalingFor(MAX_RENDER_RATIO)).toBe(1 / MAX_RENDER_RATIO);
  });

  it('caps high-DPR screens', () => {
    expect(hardwareScalingFor(3)).toBe(1 / MAX_RENDER_RATIO);
    expect(hardwareScalingFor(2.625, 1.5)).toBeCloseTo(1 / 1.5);
  });

  it('keeps sub-1 ratios (zoomed-out browsers) as they are', () => {
    expect(hardwareScalingFor(0.5)).toBe(2);
  });

  it('treats invalid ratios as 1', () => {
    for (const ratio of [0, -2, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(hardwareScalingFor(ratio)).toBe(1);
    }
  });
});
