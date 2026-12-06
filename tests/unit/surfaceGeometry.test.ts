import { describe, expect, it } from 'vitest';
import { vec3 } from '../../src/game/course/types';
import { NO_RIM, surfaceGeometry } from '../../src/game/surfaces/surfaceGeometry';

const box = { center: vec3(0, 0.5, 0), size: vec3(3, 1, 2) };
const g = surfaceGeometry([box], 1);
const vertex = (i: number) => ({
  p: vec3(g.positions[i * 3] ?? 0, g.positions[i * 3 + 1] ?? 0, g.positions[i * 3 + 2] ?? 0),
  n: vec3(g.normals[i * 3] ?? 0, g.normals[i * 3 + 1] ?? 0, g.normals[i * 3 + 2] ?? 0),
  rim: g.surf[i * 2] ?? Number.NaN,
  weight: g.surf[i * 2 + 1] ?? Number.NaN,
});
const count = g.positions.length / 3;

describe('surfaceGeometry', () => {
  it('splits the top into ≤ 1 m cells and keeps the other faces coarse', () => {
    // Top and bottom 3 × 2 cells (4 × 3 vertices each), ±x sides 2 × 1 cells, ±z sides 3 × 1 cells.
    expect(count).toBe(12 + 12 + 6 + 6 + 8 + 8);
    expect(g.indices.length).toBe(3 * 2 * (6 + 6 + 2 + 2 + 3 + 3));
    expect(g.surf.length).toBe(count * 2);
    expect(g.normals.length).toBe(g.positions.length);
  });

  it('stays inside the box', () => {
    for (let i = 0; i < count; i++) {
      const { p } = vertex(i);
      expect(Math.abs(p.x)).toBeLessThanOrEqual(1.5 + 1e-9);
      expect(p.y).toBeGreaterThanOrEqual(-1e-9);
      expect(p.y).toBeLessThanOrEqual(1 + 1e-9);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('winds every triangle like CreateGround (front faces keep the outside)', () => {
    for (let t = 0; t < g.indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => vertex(g.indices[t + k] ?? 0).p) as [
        ReturnType<typeof vec3>,
        ReturnType<typeof vec3>,
        ReturnType<typeof vec3>,
      ];
      const ab = vec3(b.x - a.x, b.y - a.y, b.z - a.z);
      const ac = vec3(c.x - a.x, c.y - a.y, c.z - a.z);
      const cross = vec3(
        ab.y * ac.z - ab.z * ac.y,
        ab.z * ac.x - ab.x * ac.z,
        ab.x * ac.y - ab.y * ac.x,
      );
      const n = vertex(g.indices[t] ?? 0).n;
      // CreateGround's (b − a) × (c − a) points against the face normal; so must ours.
      expect(cross.x * n.x + cross.y * n.y + cross.z * n.z).toBeLessThan(0);
      // And it points outwards: away from the box centre.
      const mid = vec3((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3 - 0.5, (a.z + b.z + c.z) / 3);
      expect(mid.x * n.x + mid.y * n.y + mid.z * n.z).toBeGreaterThan(0);
    }
  });

  it('gives every vertex at the top the full wave weight, sides included (no cracks)', () => {
    for (let i = 0; i < count; i++) {
      const { p, weight } = vertex(i);
      expect(weight).toBe(Math.abs(p.y - 1) < 1e-9 ? 1 : 0);
    }
  });

  it('measures rim distance on the top only', () => {
    for (let i = 0; i < count; i++) {
      const { p, n, rim } = vertex(i);
      if (n.y > 0.5) {
        expect(rim).toBeCloseTo(Math.min(1.5 - Math.abs(p.x), 1 - Math.abs(p.z)));
      } else {
        expect(rim).toBe(NO_RIM);
      }
    }
  });

  it('concatenates several boxes with correct index offsets', () => {
    const two = surfaceGeometry([box, { center: vec3(10, 0.5, 0), size: vec3(3, 1, 2) }], 1);
    expect(two.positions.length).toBe(g.positions.length * 2);
    expect(Math.max(...two.indices)).toBe(two.positions.length / 3 - 1);
    expect(Math.min(...two.indices.slice(g.indices.length))).toBe(count);
  });
});
