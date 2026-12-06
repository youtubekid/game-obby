import { describe, expect, it } from 'vitest';
import { course1 } from '../../src/game/course/course1';
import { allSolids, solidAabb, vec3, type Course } from '../../src/game/course/types';
import {
  CLOUD_CLEARANCE,
  CLOUD_MARGIN,
  cloudLayer,
  FOG,
  skyColor,
} from '../../src/game/environment/sky';

describe('skyColor', () => {
  it('is deeper blue overhead than at the horizon', () => {
    const [zr, zg, zb] = skyColor(1);
    const [hr, hg, hb] = skyColor(0);
    expect(zb).toBeGreaterThan(zr);
    expect(zr + zg + zb).toBeLessThan(hr + hg + hb);
  });

  it('clamps directions outside −1..1 and stays within 0..1', () => {
    expect(skyColor(5)).toEqual(skyColor(1));
    expect(skyColor(-5)).toEqual(skyColor(-1));
    for (const c of [...skyColor(0.3), ...skyColor(-0.7)]) {
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThanOrEqual(1);
    }
  });

  it('fades out before the far end of the cloud sea', () => {
    expect(FOG.start).toBeLessThan(FOG.end);
    expect(FOG.end).toBeLessThan(CLOUD_MARGIN);
  });
});

describe('cloudLayer', () => {
  const course = (killY: number, bottom: number): Course => ({
    name: 'test',
    killY,
    stages: [
      {
        name: 's',
        spawn: vec3(0, bottom + 1, 0),
        solids: [
          { id: 'a', kind: 'platform', center: vec3(0, bottom + 0.5, 10), size: vec3(4, 1, 20) },
        ],
      },
    ],
  });

  it('sits between killY and the course, clear of the lowest solid (course1)', () => {
    const layer = cloudLayer(course1);
    const lowest = Math.min(...allSolids(course1).map((s) => solidAabb(s).min.y));
    expect(layer.y).toBeGreaterThan(course1.killY);
    expect(layer.y).toBeLessThanOrEqual(lowest - CLOUD_CLEARANCE);
  });

  it('covers the course plus the margin on every side', () => {
    const layer = cloudLayer(course(-12, 0));
    expect(layer.center).toEqual({ x: 0, y: layer.y, z: 10 });
    expect(layer.width).toBe(4 + 2 * CLOUD_MARGIN);
    expect(layer.depth).toBe(20 + 2 * CLOUD_MARGIN);
  });

  it('splits the difference when the course is close to killY', () => {
    // Lowest solid at y −10, killY −12: no room for the usual 4 m + 2 m clearance.
    expect(cloudLayer(course(-12, -10)).y).toBe(-11);
  });
});
