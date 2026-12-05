import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import {
  createLavaMaterial,
  type SurfaceLook,
  type SurfaceMaterial,
} from '../surfaces/surfaceMaterials';
import { meshGroups, solidPieces } from './palette';
import { allSolids, type Course, type Vec3 } from './types';

interface Piece {
  readonly id: string;
  readonly center: Vec3;
  readonly size: Vec3;
}

export interface BuiltCourse {
  readonly meshes: readonly Mesh[];
  /** Animates the surface looks (lava flow) to simulation time `timeMs`. */
  update(timeMs: number): void;
  /** Per surface look: merged meshes using it and the base layer's current UV offset. */
  surfaces(): Partial<Record<SurfaceLook, { meshes: number; offset: { u: number; v: number } }>>;
  dispose(): void;
}

const SURFACE_FACTORIES: Record<SurfaceLook, (scene: Scene) => SurfaceMaterial> = {
  lava: createLavaMaterial,
};

const isSurfaceLook = (key: string): key is SurfaceLook => key in SURFACE_FACTORIES;

/**
 * Builds the static meshes of a course. Solids are merged per colour (or per animated surface look,
 * e.g. lava) so the whole course costs one draw call per group, which keeps mobile GPUs happy
 * (ADR 0006).
 */
export function buildCourse(scene: Scene, course: Course, shadows?: ShadowGenerator): BuiltCourse {
  // Most solids are one box; climbable walls are drawn as a stack of stripes (solidPieces).
  const groups = new Map<string, Piece[]>();
  for (const solid of allSolids(course)) {
    const keys = meshGroups(solid);
    solidPieces(solid).forEach((piece, i) => {
      const key = keys[i] ?? piece.color;
      const entry = { id: `${solid.id}-${i}`, center: piece.center, size: piece.size };
      const group = groups.get(key);
      if (group) group.push(entry);
      else groups.set(key, [entry]);
    });
  }

  const meshes: Mesh[] = [];
  const materials: StandardMaterial[] = [];
  const surfaces = new Map<SurfaceLook, SurfaceMaterial>();
  for (const [key, pieces] of groups) {
    const boxes = pieces.map((piece) => {
      const box = CreateBox(
        piece.id,
        { width: piece.size.x, height: piece.size.y, depth: piece.size.z },
        scene,
      );
      box.position.set(piece.center.x, piece.center.y, piece.center.z);
      return box;
    });
    // Merging bakes the positions into world space, which the surface UV projection relies on.
    const merged = Mesh.MergeMeshes(boxes, true, true);
    if (!merged) throw new Error(`Could not merge course meshes for ${key}`);
    merged.name = `course-${key}`;

    if (isSurfaceLook(key)) {
      const surface = SURFACE_FACTORIES[key](scene);
      surface.prepare(merged);
      merged.material = surface.material;
      surfaces.set(key, surface);
    } else {
      const material = new StandardMaterial(`course-${key}-mat`, scene);
      const diffuse = Color3.FromHexString(key);
      material.diffuseColor = diffuse;
      material.ambientColor = diffuse;
      material.specularColor = Color3.Black();
      merged.material = material;
      materials.push(material);
    }
    merged.receiveShadows = true;
    merged.freezeWorldMatrix();
    shadows?.addShadowCaster(merged);
    meshes.push(merged);
  }

  return {
    meshes,
    update(timeMs) {
      for (const surface of surfaces.values()) surface.update(timeMs);
    },
    surfaces() {
      return Object.fromEntries(
        [...surfaces].map(([look, surface]) => [
          look,
          {
            meshes: meshes.filter((m) => m.material === surface.material).length,
            offset: { u: surface.offset.u, v: surface.offset.v },
          },
        ]),
      );
    },
    dispose() {
      for (const mesh of meshes) {
        shadows?.removeShadowCaster(mesh);
        mesh.dispose();
      }
      for (const material of materials) material.dispose();
      for (const surface of surfaces.values()) surface.dispose();
    },
  };
}
