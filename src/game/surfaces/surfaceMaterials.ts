import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import type { Scene } from '@babylonjs/core/scene';
import {
  faceShades,
  flowOffset,
  generatePattern,
  LAVA_BASE,
  LAVA_FLOW,
  LAVA_GLOW,
  LAVA_SIDE_SHADE,
  LAVA_TILE_METERS,
  worldUvs,
  type PatternOptions,
} from './patterns';

/** Animated surface looks; each is one merged mesh with its own material. */
export type SurfaceLook = 'lava';

export interface SurfaceMaterial {
  readonly material: StandardMaterial;
  /** Projects world-space UVs and face shading onto a merged mesh (vertices in world space). */
  prepare(mesh: Mesh): void;
  /** Scrolls the layers to simulation time `timeMs` (deterministic in test mode). */
  update(timeMs: number): void;
  /** Current UV offset of the base layer, for tests. */
  readonly offset: { u: number; v: number };
  dispose(): void;
}

function patternTexture(scene: Scene, name: string, pattern: PatternOptions): RawTexture {
  const texture = RawTexture.CreateRGBATexture(
    generatePattern(pattern),
    pattern.size,
    pattern.size,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  );
  texture.name = name;
  texture.wrapU = Texture.WRAP_ADDRESSMODE;
  texture.wrapV = Texture.WRAP_ADDRESSMODE;
  return texture;
}

/**
 * Lava: a scrolling molten base plus a finer glow layer moving the other way, added as emission so
 * the pool stays bright in shadow. Sides are darker (vertex shade) like a cooling crust.
 */
export function createLavaMaterial(scene: Scene): SurfaceMaterial {
  const base = patternTexture(scene, 'lava-base', LAVA_BASE);
  const glow = patternTexture(scene, 'lava-glow', LAVA_GLOW);
  const material = new StandardMaterial('surface-lava-mat', scene);
  material.diffuseTexture = base;
  material.emissiveTexture = glow;
  // Some self-light on top of the sun, so the base colours read even in shade.
  material.emissiveColor = new Color3(0.45, 0.4, 0.4);
  material.specularColor = Color3.Black();
  const offset = { u: 0, v: 0 };
  return {
    material,
    offset,
    prepare(mesh) {
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
      if (!positions || !normals) return;
      mesh.setVerticesData(
        VertexBuffer.UVKind,
        worldUvs(positions, normals, LAVA_TILE_METERS),
        false,
        2,
      );
      mesh.setVerticesData(VertexBuffer.ColorKind, faceShades(normals, LAVA_SIDE_SHADE), false, 4);
    },
    update(timeMs) {
      const b = flowOffset(LAVA_FLOW.base, timeMs);
      const g = flowOffset(LAVA_FLOW.glow, timeMs);
      base.uOffset = b.u;
      base.vOffset = b.v;
      glow.uOffset = g.u;
      glow.vOffset = g.v;
      offset.u = b.u;
      offset.v = b.v;
    },
    dispose() {
      material.dispose();
      base.dispose();
      glow.dispose();
    },
  };
}
