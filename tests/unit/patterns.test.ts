import { describe, expect, it } from 'vitest';
import {
  faceShades,
  flowOffset,
  generatePattern,
  LAVA_BASE,
  LAVA_GLOW,
  rampColor,
  seededRandom,
  SURFACE_SPECS,
  tileableNoise,
  worldUvs,
} from '../../src/game/surfaces/patterns';

describe('seededRandom', () => {
  it('repeats for equal seeds and differs between seeds', () => {
    const a = seededRandom(5);
    const b = seededRandom(5);
    const c = seededRandom(6);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const v of first) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('tileableNoise', () => {
  const size = 64;
  const noise = tileableNoise(size, 3, 4, 3);
  const at = (x: number, y: number) => noise[y * size + x] ?? Number.NaN;

  it('is deterministic', () => {
    expect(tileableNoise(size, 3, 4, 3)).toEqual(noise);
    expect(tileableNoise(size, 4, 4, 3)).not.toEqual(noise);
  });

  it('stays within 0..1 and is not flat', () => {
    const values = [...noise];
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    expect(Math.max(...values) - Math.min(...values)).toBeGreaterThan(0.3);
  });

  it('tiles: the last column/row continues smoothly into the first', () => {
    // Neighbouring pixels across the seam differ no more than neighbours inside the texture.
    let inside = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size - 1; x++)
        inside = Math.max(inside, Math.abs(at(x + 1, y) - at(x, y)));
    }
    for (let i = 0; i < size; i++) {
      expect(Math.abs(at(0, i) - at(size - 1, i))).toBeLessThanOrEqual(inside + 1e-6);
      expect(Math.abs(at(i, 0) - at(i, size - 1))).toBeLessThanOrEqual(inside + 1e-6);
    }
  });
});

describe('rampColor', () => {
  const ramp = [
    { at: 0.2, rgb: [0, 0, 0] as const },
    { at: 0.6, rgb: [200, 100, 50] as const },
  ];

  it('clamps outside the stops and interpolates between them', () => {
    expect(rampColor(ramp, 0)).toEqual([0, 0, 0]);
    expect(rampColor(ramp, 1)).toEqual([200, 100, 50]);
    expect(rampColor(ramp, 0.4)).toEqual([100, 50, 25]);
  });
});

describe('generatePattern', () => {
  it('produces opaque RGBA pixels of the requested size, deterministically', () => {
    const patterns = Object.values(SURFACE_SPECS).flatMap((spec) => [spec.base, spec.glow]);
    expect(Object.keys(SURFACE_SPECS)).toEqual(['lava', 'water', 'clouds']);
    expect(patterns).toContain(LAVA_GLOW);
    for (const pattern of patterns) {
      expect(pattern.size).toBeLessThanOrEqual(256);
      const pixels = generatePattern(pattern);
      expect(pixels).toHaveLength(pattern.size * pattern.size * 4);
      expect(generatePattern(pattern)).toEqual(pixels);
      for (let i = 3; i < pixels.length; i += 4) expect(pixels[i]).toBe(255);
    }
  });

  it('water is blue: blue outweighs red in every pixel', () => {
    const pixels = generatePattern(SURFACE_SPECS.water.base);
    for (let i = 0; i < pixels.length; i += 4) {
      expect(pixels[i + 2] ?? 0).toBeGreaterThan(pixels[i] ?? 0);
    }
  });

  it('lava has both dark crust and bright molten pixels', () => {
    const pixels = generatePattern(LAVA_BASE);
    let darkest = 255;
    let brightest = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      darkest = Math.min(darkest, pixels[i] ?? 0);
      brightest = Math.max(brightest, pixels[i + 1] ?? 0);
    }
    expect(darkest).toBeLessThan(140);
    expect(brightest).toBeGreaterThan(100);
  });
});

describe('flowOffset', () => {
  it('scrolls with time and wraps into [0, 1)', () => {
    expect(flowOffset({ u: 0.5, v: -0.25 }, 0)).toEqual({ u: 0, v: 0 });
    expect(flowOffset({ u: 0.5, v: -0.25 }, 1000)).toEqual({ u: 0.5, v: 0.75 });
    const late = flowOffset({ u: 0.035, v: 0.02 }, 3_600_000);
    expect(late.u).toBeGreaterThanOrEqual(0);
    expect(late.u).toBeLessThan(1);
  });
});

describe('worldUvs and faceShades', () => {
  // One vertex each on a top face, a +x side and a +z side, at world position (2, 3, 4).
  const positions = [2, 3, 4, 2, 3, 4, 2, 3, 4];
  const normals = [0, 1, 0, 1, 0, 0, 0, 0, -1];

  it('projects by face direction in tile units', () => {
    expect([...worldUvs(positions, normals, 2)]).toEqual([1, 2, 2, 1.5, 1, 1.5]);
  });

  it('keeps texel size independent of box size', () => {
    // Two points 4 m apart on a top face are always 1 repeat apart at a 4 m tile.
    const uvs = worldUvs([0, 0, 0, 4, 0, 0], [0, 1, 0, 0, 1, 0], 4);
    expect((uvs[2] ?? 0) - (uvs[0] ?? 0)).toBe(1);
  });

  it('shades tops fully and the rest darker', () => {
    expect([...faceShades(normals, 0.5)]).toEqual([1, 1, 1, 1, 0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 1]);
  });
});
