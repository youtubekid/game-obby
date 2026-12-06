// Geometry for animated surfaces (lava, water): boxes whose top is a grid of about one metre cells,
// so vertex waves have something to bend, with two extra per-vertex values for the shader:
// distance to the box's rim (foam) and a wave weight (1 on every vertex at the top, sides
// included, so the side's top edge rides the same wave as the top and no cracks open).
// Pure (no Babylon): unit-tested, then uploaded as vertex data.
import type { Vec3 } from '../course/types';

/** Rim distance given to vertices that are not on a top face: far beyond any foam band. */
export const NO_RIM = 99;

export interface SurfaceBox {
  readonly center: Vec3;
  readonly size: Vec3;
}

export interface SurfaceGeometry {
  readonly positions: number[];
  readonly normals: number[];
  readonly indices: number[];
  /** Per vertex: (distance to the top's rim in metres, wave weight 0..1). */
  readonly surf: number[];
}

/**
 * Merged geometry of `boxes`, top faces split into cells of at most `cell` metres. Rim distance is
 * per box, so a pool built from two touching boxes would show a foam line at the join: author each
 * pool as one box. Triangle winding
 * follows Babylon's `CreateGround` (front faces are those where (b − a) × (c − a) points against the
 * normal), so back-face culling keeps the outside.
 */
export function surfaceGeometry(boxes: readonly SurfaceBox[], cell = 1): SurfaceGeometry {
  const out: SurfaceGeometry = { positions: [], normals: [], indices: [], surf: [] };
  for (const { center: c, size: s } of boxes) {
    const x0 = c.x - s.x / 2;
    const x1 = c.x + s.x / 2;
    const y0 = c.y - s.y / 2;
    const y1 = c.y + s.y / 2;
    const z0 = c.z - s.z / 2;
    const z1 = c.z + s.z / 2;
    const nx = Math.max(1, Math.ceil(s.x / cell));
    const nz = Math.max(1, Math.ceil(s.z / cell));
    const rim = (p: Vec3) => Math.min(p.x - x0, x1 - p.x, p.z - z0, z1 - p.z);
    // Top: every vertex rides the waves; foam fades in from the rim.
    addGrid(
      out,
      { x: x0, y: y1, z: z1 },
      { x: s.x, y: 0, z: 0 },
      { x: 0, y: 0, z: -s.z },
      nx,
      nz,
      (p) => [Math.max(0, rim(p)), 1],
    );
    // Bottom: still.
    addGrid(
      out,
      { x: x0, y: y0, z: z0 },
      { x: s.x, y: 0, z: 0 },
      { x: 0, y: 0, z: s.z },
      nx,
      nz,
      () => [NO_RIM, 0],
    );
    // Sides, starting at their top edge (v points down): the top row rides the waves.
    const side = (origin: Vec3, u: Vec3, n: number) => {
      addGrid(out, origin, u, { x: 0, y: -s.y, z: 0 }, n, 1, (_p, _i, j) => [
        NO_RIM,
        j === 0 ? 1 : 0,
      ]);
    };
    side({ x: x1, y: y1, z: z0 }, { x: 0, y: 0, z: s.z }, nz); // +x
    side({ x: x0, y: y1, z: z1 }, { x: 0, y: 0, z: -s.z }, nz); // −x
    side({ x: x1, y: y1, z: z1 }, { x: -s.x, y: 0, z: 0 }, nx); // +z
    side({ x: x0, y: y1, z: z0 }, { x: s.x, y: 0, z: 0 }, nx); // −z
  }
  return out;
}

/**
 * Appends a flat grid spanning `origin + u·i/nu + v·j/nv`; its normal is normalize(u × v), and
 * triangles are wound like `CreateGround`.
 */
function addGrid(
  out: SurfaceGeometry,
  origin: Vec3,
  u: Vec3,
  v: Vec3,
  nu: number,
  nv: number,
  surf: (p: Vec3, i: number, j: number) => [number, number],
): void {
  const n = normalize({
    x: u.y * v.z - u.z * v.y,
    y: u.z * v.x - u.x * v.z,
    z: u.x * v.y - u.y * v.x,
  });
  const base = out.positions.length / 3;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const p = {
        x: origin.x + (u.x * i) / nu + (v.x * j) / nv,
        y: origin.y + (u.y * i) / nu + (v.y * j) / nv,
        z: origin.z + (u.z * i) / nu + (v.z * j) / nv,
      };
      out.positions.push(p.x, p.y, p.z);
      out.normals.push(n.x, n.y, n.z);
      out.surf.push(...surf(p, i, j));
    }
  }
  const at = (j: number, i: number) => base + i + j * (nu + 1);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      out.indices.push(at(j + 1, i + 1), at(j, i + 1), at(j, i));
      out.indices.push(at(j + 1, i), at(j + 1, i + 1), at(j, i));
    }
  }
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / length, y: v.y / length, z: v.z / length };
}
