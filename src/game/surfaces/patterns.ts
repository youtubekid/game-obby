// Procedural surface textures (lava, later water and clouds), generated in code per the GDD: no
// image files to download. Pure (no Babylon, no DOM), so patterns are unit-testable in Node.

/** A colour stop: at noise value `at` (0..1) the colour is `rgb` (0..255 per channel). */
export interface ColorStop {
  readonly at: number;
  readonly rgb: readonly [number, number, number];
}

export interface PatternOptions {
  /** Texture edge length in pixels (square). */
  readonly size: number;
  /** Seed for the noise; equal seeds give equal patterns. */
  readonly seed: number;
  /** Noise cells across the texture at the coarsest octave (≥ 1). */
  readonly cells: number;
  /** Octaves of noise summed (fBm); each doubles the cell count and halves the weight. */
  readonly octaves: number;
  /** Colour ramp over the noise value, sorted by `at`. */
  readonly palette: readonly ColorStop[];
}

/** Small, fast seeded PRNG (mulberry32): returns values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/**
 * Tileable fractal value noise in [0, 1] on a `size`² grid: the lattice wraps around, so the
 * texture repeats without seams. Row-major, `size * size` values.
 */
export function tileableNoise(
  size: number,
  seed: number,
  cells: number,
  octaves: number,
): Float32Array {
  const random = seededRandom(seed);
  const out = new Float32Array(size * size);
  let weight = 1;
  let total = 0;
  for (let octave = 0; octave < Math.max(1, octaves); octave++) {
    const n = Math.max(1, Math.round(cells)) << octave;
    const lattice = Float32Array.from({ length: n * n }, () => random());
    const at = (x: number, y: number): number => lattice[(y % n) * n + (x % n)] ?? 0;
    for (let py = 0; py < size; py++) {
      const fy = (py / size) * n;
      const y0 = Math.floor(fy);
      const ty = smooth(fy - y0);
      for (let px = 0; px < size; px++) {
        const fx = (px / size) * n;
        const x0 = Math.floor(fx);
        const tx = smooth(fx - x0);
        const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
        const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
        const i = py * size + px;
        out[i] = (out[i] ?? 0) + (top + (bottom - top) * ty) * weight;
      }
    }
    total += weight;
    weight /= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] ?? 0) / total;
  return out;
}

/** Colour of the ramp at `value` (clamped to the first/last stop), linearly interpolated. */
export function rampColor(palette: readonly ColorStop[], value: number): [number, number, number] {
  const first = palette[0];
  if (!first) return [0, 0, 0];
  if (value <= first.at) return [...first.rgb];
  for (let i = 1; i < palette.length; i++) {
    const a = palette[i - 1];
    const b = palette[i];
    if (a && b && value <= b.at) {
      const t = b.at > a.at ? (value - a.at) / (b.at - a.at) : 1;
      return [0, 1, 2].map((c) =>
        Math.round((a.rgb[c] ?? 0) + ((b.rgb[c] ?? 0) - (a.rgb[c] ?? 0)) * t),
      ) as [number, number, number];
    }
  }
  const last = palette[palette.length - 1] ?? first;
  return [...last.rgb];
}

/** RGBA pixels (row-major, opaque) of a tileable noise pattern coloured by `palette`. */
export function generatePattern(options: PatternOptions): Uint8Array {
  const { size, seed, cells, octaves, palette } = options;
  const noise = tileableNoise(size, seed, cells, octaves);
  const pixels = new Uint8Array(size * size * 4);
  noise.forEach((value, i) => {
    const [r, g, b] = rampColor(palette, value);
    pixels.set([r, g, b, 255], i * 4);
  });
  return pixels;
}

/**
 * Lava: dark crust, molten orange, hot yellow veins. The base (texture 1) and a finer glow layer
 * (texture 2) scroll in different directions; together they read as a slowly churning flow.
 */
export const LAVA_BASE: PatternOptions = {
  // 256 px over LAVA_TILE_METERS (≈ 26 px/m); 10 cells ≈ 1 m blobs, repeating only every 10 m so
  // pools don't show the same hot spot twice.
  size: 256,
  seed: 7,
  cells: 10,
  octaves: 4,
  palette: [
    { at: 0.35, rgb: [120, 18, 0] },
    { at: 0.52, rgb: [232, 60, 0] },
    { at: 0.66, rgb: [255, 118, 0] },
    { at: 0.8, rgb: [255, 206, 64] },
  ],
};

/** Glow layer of lava: mostly black, with bright veins where the noise peaks (added as emission). */
export const LAVA_GLOW: PatternOptions = {
  size: 256,
  seed: 31,
  cells: 14,
  octaves: 3,
  palette: [
    { at: 0.55, rgb: [0, 0, 0] },
    { at: 0.7, rgb: [150, 60, 0] },
    { at: 0.8, rgb: [255, 170, 40] },
  ],
};

/** Metres of world space one texture repeat covers on lava surfaces. */
export const LAVA_TILE_METERS = 10;

/** Brightness of the sides of a lava pool relative to its top (a cooler crust). */
export const LAVA_SIDE_SHADE = 0.45;

/** UV scroll of the two lava layers in texture repeats per second (base, glow). */
export const LAVA_FLOW = {
  // ≈ 0.16 m/s and 0.23 m/s at a 10 m tile: a slow ooze, the layers drifting apart.
  base: { u: 0.014, v: 0.008 },
  glow: { u: -0.02, v: 0.012 },
} as const;

/** UV offset of a scrolling layer at simulation time `timeMs`, wrapped to [0, 1) for precision. */
export function flowOffset(
  rate: { u: number; v: number },
  timeMs: number,
): { u: number; v: number } {
  const wrap = (x: number): number => x - Math.floor(x);
  const seconds = timeMs / 1000;
  return { u: wrap(rate.u * seconds), v: wrap(rate.v * seconds) };
}

/**
 * Texture coordinates projected from world space, so a texel covers the same area on every box
 * whatever its size (no stretching on long pools): tops and bottoms use (x, z), sides facing ±x
 * use (z, y), sides facing ±z use (x, y). `positions`/`normals` are xyz triples in world space.
 */
export function worldUvs(
  positions: ArrayLike<number>,
  normals: ArrayLike<number>,
  tile: number,
): Float32Array {
  const count = Math.floor(positions.length / 3);
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3] ?? 0;
    const y = positions[i * 3 + 1] ?? 0;
    const z = positions[i * 3 + 2] ?? 0;
    const nx = Math.abs(normals[i * 3] ?? 0);
    const ny = Math.abs(normals[i * 3 + 1] ?? 0);
    const nz = Math.abs(normals[i * 3 + 2] ?? 0);
    // Project along the dominant normal axis.
    const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
    uvs[i * 2] = u / tile;
    uvs[i * 2 + 1] = v / tile;
  }
  return uvs;
}

/** Per-vertex RGBA shade: 1 on upward faces, `sideShade` elsewhere (sides and bottoms). */
export function faceShades(normals: ArrayLike<number>, sideShade: number): Float32Array {
  const count = Math.floor(normals.length / 3);
  const colors = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const shade = (normals[i * 3 + 1] ?? 0) > 0.5 ? 1 : sideShade;
    colors.set([shade, shade, shade, 1], i * 4);
  }
  return colors;
}
