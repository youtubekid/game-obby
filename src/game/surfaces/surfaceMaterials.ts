import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  faceShades,
  flowOffset,
  generatePattern,
  SURFACE_SPECS,
  worldUvs,
  type PatternOptions,
  type SurfaceLook,
  type SurfaceSpec,
} from './patterns';
import { SurfaceFxPlugin, type SurfaceFxEnvironment } from './surfaceFxPlugin';

export type { SurfaceLook } from './patterns';

export interface SurfaceMaterial {
  readonly material: StandardMaterial;
  /** Projects world-space UVs and face shading onto a merged mesh (vertices in world space). */
  prepare(mesh: Mesh): void;
  /** Scrolls the layers to simulation time `timeMs` (deterministic in test mode). */
  update(timeMs: number): void;
  /** Current UV offset of the base layer, for tests. */
  readonly offset: { u: number; v: number };
  /** Whether the shader effects (`SurfaceFxPlugin`) are attached. */
  readonly fx: boolean;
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
 * An animated surface look (`SURFACE_SPECS`): a scrolling base texture plus a glow layer moving
 * the other way, added as emission (lava veins, water ripple highlights). Sides are darker
 * through vertex shading. Generated in code: nothing is downloaded. Looks with `fx` (lava, water)
 * also get the shader effects of `SurfaceFxPlugin` when `env` is given and the mesh was built by
 * `surfaceGeometry`.
 */
export function createSurfaceMaterial(
  scene: Scene,
  look: SurfaceLook,
  env?: SurfaceFxEnvironment,
): SurfaceMaterial {
  const spec: SurfaceSpec = SURFACE_SPECS[look];
  const base = patternTexture(scene, `${look}-base`, spec.base);
  const glow = patternTexture(scene, `${look}-glow`, spec.glow);
  const material = new StandardMaterial(`surface-${look}-mat`, scene);
  material.diffuseTexture = base;
  material.emissiveTexture = glow;
  material.emissiveColor = new Color3(...spec.emissive);
  material.specularColor = Color3.Black();
  const fx = spec.fx && env ? new SurfaceFxPlugin(material, spec.fx, env) : null;
  const offset = { u: 0, v: 0 };
  return {
    material,
    offset,
    fx: fx !== null,
    prepare(mesh) {
      const positions = mesh.getVerticesData(VertexBuffer.PositionKind);
      const normals = mesh.getVerticesData(VertexBuffer.NormalKind);
      if (!positions || !normals) return;
      mesh.setVerticesData(
        VertexBuffer.UVKind,
        worldUvs(positions, normals, spec.tileMeters),
        false,
        2,
      );
      mesh.setVerticesData(VertexBuffer.ColorKind, faceShades(normals, spec.sideShade), false, 4);
    },
    update(timeMs) {
      const b = flowOffset(spec.flow.base, timeMs);
      const g = flowOffset(spec.flow.glow, timeMs);
      base.uOffset = b.u;
      base.vOffset = b.v;
      glow.uOffset = g.u;
      glow.vOffset = g.v;
      offset.u = b.u;
      offset.v = b.v;
      if (fx) fx.time = timeMs / 1000;
    },
    dispose() {
      material.dispose();
      base.dispose();
      glow.dispose();
    },
  };
}
