// Sky backdrop data: the gradient sky and where the cloud sea lies. Pure (no Babylon), so the
// placement rules are unit-testable against every shipped course.
import { allSolids, solidAabb, type Course, type Vec3 } from '../course/types';
import { rampColor, type ColorStop } from '../surfaces/patterns';

/**
 * Sky colour by direction: `at` is the height of the view direction, −1 straight down, 0 at the
 * horizon, 1 straight up (stops sorted by `at`). Below the horizon it fades to the haze above the
 * cloud sea.
 */
export const SKY_STOPS: readonly ColorStop[] = [
  { at: -1, rgb: [196, 218, 242] },
  { at: 0, rgb: [206, 230, 252] },
  { at: 0.25, rgb: [140, 196, 246] },
  { at: 1, rgb: [64, 140, 226] },
];

/** Horizon colour: the fog fades distant things into it, so far islands melt into the sky. */
export const HORIZON_RGB = SKY_STOPS[1]?.rgb ?? [206, 230, 252];

/** Linear fog distances (m): clear around the player, gone into the haze at the cloud sea's edge. */
export const FOG = { start: 160, end: 420 } as const;

/** Sky colour (0..1 per channel) for a view direction of height `y` (−1..1, see `SKY_STOPS`). */
export function skyColor(y: number): [number, number, number] {
  const [r, g, b] = rampColor(SKY_STOPS, Math.max(-1, Math.min(1, y)));
  return [r / 255, g / 255, b / 255];
}

/** Cloud-sea top above `killY` (m): the player sinks into the clouds before respawning. */
export const CLOUDS_ABOVE_KILL = 4;

/** Minimum clearance (m) between the cloud sea and the lowest solid. */
export const CLOUD_CLEARANCE = 2;

/** How far (m) the cloud sea extends beyond the course on every side, past the fog's end. */
export const CLOUD_MARGIN = 450;

export interface CloudLayer {
  /** Height of the cloud-sea surface. */
  readonly y: number;
  /** Centre of the sheet (x, z of the course's middle; y = `y`). */
  readonly center: Vec3;
  /** Edge lengths along x and z. */
  readonly width: number;
  readonly depth: number;
}

/**
 * Where the cloud sea goes for a course: `CLOUDS_ABOVE_KILL` above `killY`, but never closer than
 * `CLOUD_CLEARANCE` under the lowest solid (then it sits midway between both), and wide enough to
 * reach past the fog on every side.
 */
export function cloudLayer(course: Course): CloudLayer {
  const boxes = allSolids(course).map(solidAabb);
  const min = {
    x: Math.min(0, ...boxes.map((b) => b.min.x)),
    z: Math.min(0, ...boxes.map((b) => b.min.z)),
  };
  const max = {
    x: Math.max(0, ...boxes.map((b) => b.max.x)),
    z: Math.max(0, ...boxes.map((b) => b.max.z)),
  };
  // Infinity without solids: then only killY matters.
  const lowest = Math.min(...boxes.map((b) => b.min.y));
  const preferred = Math.min(course.killY + CLOUDS_ABOVE_KILL, lowest - CLOUD_CLEARANCE);
  // Too little room between killY and the course: split the difference.
  const y = preferred > course.killY ? preferred : (course.killY + lowest) / 2;
  return {
    y,
    center: { x: (min.x + max.x) / 2, y, z: (min.z + max.z) / 2 },
    width: max.x - min.x + 2 * CLOUD_MARGIN,
    depth: max.z - min.z + 2 * CLOUD_MARGIN,
  };
}
