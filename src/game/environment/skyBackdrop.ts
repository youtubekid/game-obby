import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Scene } from '@babylonjs/core/scene';
import type { Course } from '../course/types';
import { createSurfaceMaterial, type SurfaceMaterial } from '../surfaces/surfaceMaterials';
import { cloudLayer, FOG, HORIZON_RGB, skyColor } from './sky';

/**
 * Sky dome radius (m); drawn around the camera (`infiniteDistance`), inside the camera's maxZ (500)
 * and beyond the cloud sheet's reach past the fog, so the dome never hides visible clouds.
 */
const SKY_RADIUS = 480;

export interface SkyBackdrop {
  /** Drifts the cloud sea to simulation time `timeMs`. */
  update(timeMs: number): void;
  /** Cloud sea height and its base layer's UV offset, for tests. */
  readonly clouds: { readonly y: number; readonly offset: { u: number; v: number } };
  dispose(): void;
}

/**
 * Gradient sky dome, a sea of slowly drifting clouds below the course and distance fog in the
 * horizon colour, so far islands fade into the sky instead of ending at a hard edge. All
 * generated in code (no texture files).
 */
export function createSkyBackdrop(scene: Scene, course: Course): SkyBackdrop {
  const horizon = new Color3(HORIZON_RGB[0] / 255, HORIZON_RGB[1] / 255, HORIZON_RGB[2] / 255);
  scene.clearColor = horizon.toColor4(1);
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = FOG.start;
  scene.fogEnd = FOG.end;
  scene.fogColor = horizon;

  // Sky dome: vertex colours from the gradient, unlit and unfogged; always centred on the camera.
  const sky: Mesh = CreateSphere('sky', { diameter: SKY_RADIUS * 2, segments: 24 }, scene);
  const positions = sky.getVerticesData(VertexBuffer.PositionKind) ?? [];
  const colors = new Float32Array((positions.length / 3) * 4);
  for (let i = 0; i < positions.length / 3; i++) {
    const [r, g, b] = skyColor((positions[i * 3 + 1] ?? 0) / SKY_RADIUS);
    colors.set([r, g, b, 1], i * 4);
  }
  sky.setVerticesData(VertexBuffer.ColorKind, colors, false, 4);
  const skyMaterial = new StandardMaterial('sky-mat', scene);
  skyMaterial.disableLighting = true;
  skyMaterial.emissiveColor = Color3.White();
  skyMaterial.diffuseColor = Color3.Black();
  skyMaterial.specularColor = Color3.Black();
  skyMaterial.backFaceCulling = false;
  skyMaterial.fogEnabled = false;
  sky.material = skyMaterial;
  sky.infiniteDistance = true;
  sky.isPickable = false;

  // Cloud sea: one big sheet below the course; texture coordinates in world space.
  const layer = cloudLayer(course);
  const clouds = CreateGround(
    'clouds',
    { width: layer.width, height: layer.depth, subdivisions: 1 },
    scene,
  );
  clouds.position.set(layer.center.x, layer.center.y, layer.center.z);
  clouds.bakeCurrentTransformIntoVertices();
  const cloudSurface: SurfaceMaterial = createSurfaceMaterial(scene, 'clouds');
  cloudSurface.prepare(clouds);
  clouds.material = cloudSurface.material;
  clouds.isPickable = false;
  clouds.freezeWorldMatrix();

  const info = { y: layer.y, offset: cloudSurface.offset };
  return {
    clouds: info,
    update(timeMs) {
      cloudSurface.update(timeMs);
    },
    dispose() {
      sky.dispose();
      skyMaterial.dispose();
      clouds.dispose();
      cloudSurface.dispose();
      scene.fogMode = Scene.FOGMODE_NONE;
    },
  };
}
