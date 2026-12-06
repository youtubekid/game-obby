import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { Vec3 } from '../course/types';
import type { SurfaceFx } from './patterns';

/** Vertex attribute with (rim distance, wave weight) per vertex, from `surfaceGeometry`. */
export const SURF_ATTRIBUTE = 'surf';

/** Where the effects need to know about the world: the sun and the sky colour reflected by water. */
export interface SurfaceFxEnvironment {
  /** Direction the sunlight travels (normalised). */
  readonly sunDirection: Vec3;
  /** Sky colour (0..1) mixed into water at grazing angles. */
  readonly skyColor: readonly [number, number, number];
}

// The snippets below exist twice: GLSL for WebGL2 and WGSL for WebGPU, so neither renderer has to
// convert shaders at runtime. Keep them in step. Babylon injects them into its standard material.

const UNIFORMS_GLSL = `
uniform float surfTime;
uniform vec4 surfParams;
uniform vec3 surfSun;
uniform vec3 surfSky;
`;
const UNIFORMS_WGSL = `
uniform surfTime: f32;
uniform surfParams: vec4f;
uniform surfSun: vec3f;
uniform surfSky: vec3f;
`;

// Gentle waves: two crossing sine products. surfParams = (height, 2π/length, speed, foam width).
const VERTEX_GLSL = {
  CUSTOM_VERTEX_DEFINITIONS: `
#ifdef SURFFX
attribute vec2 surf;
varying vec2 vSurf;
#endif`,
  CUSTOM_VERTEX_UPDATE_POSITION: `
#ifdef SURFFX
float surfTs = surfTime * surfParams.z;
float surfK = surfParams.y;
float surfA = positionUpdated.x * surfK + surfTs;
float surfB = positionUpdated.z * surfK * 0.8 - surfTs * 0.7;
float surfC = (positionUpdated.x * 0.5 + positionUpdated.z) * surfK * 1.3 + surfTs * 1.2;
positionUpdated.y += surfParams.x * surf.y * (0.6 * sin(surfA) * cos(surfB) + 0.4 * sin(surfC));
#ifdef NORMAL
// Tops only, at full wave weight (every top vertex has surf.y = 1; scale the tilt if that changes).
if (normalUpdated.y > 0.5) {
  float surfDx = 0.6 * surfK * cos(surfA) * cos(surfB) + 0.26 * surfK * cos(surfC);
  float surfDz = -0.48 * surfK * sin(surfA) * sin(surfB) + 0.52 * surfK * cos(surfC);
  normalUpdated = normalize(vec3(-surfParams.x * surfDx, 1.0, -surfParams.x * surfDz));
}
#endif
vSurf = surf;
#endif`,
};
const VERTEX_WGSL = {
  CUSTOM_VERTEX_DEFINITIONS: `
#ifdef SURFFX
attribute surf: vec2f;
varying vSurf: vec2f;
#endif`,
  CUSTOM_VERTEX_UPDATE_POSITION: `
#ifdef SURFFX
let surfTs = uniforms.surfTime * uniforms.surfParams.z;
let surfK = uniforms.surfParams.y;
let surfA = positionUpdated.x * surfK + surfTs;
let surfB = positionUpdated.z * surfK * 0.8 - surfTs * 0.7;
let surfC = (positionUpdated.x * 0.5 + positionUpdated.z) * surfK * 1.3 + surfTs * 1.2;
positionUpdated.y += uniforms.surfParams.x * vertexInputs.surf.y * (0.6 * sin(surfA) * cos(surfB) + 0.4 * sin(surfC));
#ifdef NORMAL
// Tops only, at full wave weight (every top vertex has surf.y = 1; scale the tilt if that changes).
if (normalUpdated.y > 0.5) {
  let surfDx = 0.6 * surfK * cos(surfA) * cos(surfB) + 0.26 * surfK * cos(surfC);
  let surfDz = -0.48 * surfK * sin(surfA) * sin(surfB) + 0.52 * surfK * cos(surfC);
  normalUpdated = normalize(vec3f(-uniforms.surfParams.x * surfDx, 1.0, -uniforms.surfParams.x * surfDz));
}
#endif
vertexOutputs.vSurf = vertexInputs.surf;
#endif`,
};

const FRAGMENT_GLSL = {
  CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef SURFFX
varying vec2 vSurf;
#endif`,
  // Lava flow: warp the molten base by a slower, larger lookup of itself.
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#if defined(SURFFX_LAVA) && defined(DIFFUSE)
vec3 surfWarpS = TEXRD(diffuseSampler, vDiffuseUV * 0.43 + vec2(surfTime * 0.011, -surfTime * 0.007)).rgb;
vec2 surfWarp = vec2(surfWarpS.g - 0.35, surfWarpS.r - 0.8) * 0.1;
baseColor.rgb = TEXRD(diffuseSampler, vDiffuseUV + surfWarp + uvOffset).rgb * vDiffuseInfos.y;
#ifdef VERTEXCOLOR
baseColor.rgb *= vColor.rgb;
#endif
#endif`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `
#if defined(SURFFX_LAVA) && defined(EMISSIVE)
vec3 surfVein = TEXRD(emissiveSampler, vEmissiveUV + uvOffset).rgb;
float surfPulse = 0.5 + 0.5 * sin(surfTime * 1.8 + (vPositionW.x - vPositionW.z) * 0.7);
color.rgb += surfVein * surfPulse * 0.55;
#endif
#if defined(SURFFX_WATER) && defined(EMISSIVE)
float surfTop = step(0.5, normalW.y);
vec3 surfRip = TEXRD(emissiveSampler, vEmissiveUV + uvOffset).rgb;
float surfFres = pow(1.0 - clamp(dot(normalW, viewDirectionW), 0.0, 1.0), 4.0);
color.rgb = mix(color.rgb, surfSky, surfFres * 0.75 * surfTop);
float surfTwinkle = TEXRD(emissiveSampler, vEmissiveUV * 2.3 + vec2(surfTime * 0.05, surfTime * 0.031)).b * surfRip.b;
float surfSunUp = clamp(-surfSun.y, 0.0, 1.0);
color.rgb += vec3(0.7, 0.68, 0.62) * smoothstep(0.58, 0.72, surfTwinkle) * surfSunUp * surfTop;
float surfFoam = (1.0 - smoothstep(surfParams.w * 0.35, surfParams.w, vSurf.x)) * surfTop;
color.rgb = mix(color.rgb, vec3(0.93, 0.97, 1.0), surfFoam * (0.7 + 0.3 * surfRip.b));
#endif`,
};
const FRAGMENT_WGSL = {
  CUSTOM_FRAGMENT_DEFINITIONS: `
#ifdef SURFFX
varying vSurf: vec2f;
#endif`,
  CUSTOM_FRAGMENT_UPDATE_DIFFUSE: `
#if defined(SURFFX_LAVA) && defined(DIFFUSE)
let surfWarpS = TEXRD(diffuseSampler, diffuseSamplerSampler, fragmentInputs.vDiffuseUV * 0.43 + vec2f(uniforms.surfTime * 0.011, -uniforms.surfTime * 0.007)).rgb;
let surfWarp = vec2f(surfWarpS.g - 0.35, surfWarpS.r - 0.8) * 0.1;
var surfBase = TEXRD(diffuseSampler, diffuseSamplerSampler, fragmentInputs.vDiffuseUV + surfWarp + uvOffset).rgb * uniforms.vDiffuseInfos.y;
#ifdef VERTEXCOLOR
surfBase *= fragmentInputs.vColor.rgb;
#endif
baseColor = vec4f(surfBase, baseColor.a);
#endif`,
  CUSTOM_FRAGMENT_BEFORE_FOG: `
#if defined(SURFFX_LAVA) && defined(EMISSIVE)
let surfVein = TEXRD(emissiveSampler, emissiveSamplerSampler, fragmentInputs.vEmissiveUV + uvOffset).rgb;
let surfPulse = 0.5 + 0.5 * sin(uniforms.surfTime * 1.8 + (fragmentInputs.vPositionW.x - fragmentInputs.vPositionW.z) * 0.7);
color = vec4f(color.rgb + surfVein * surfPulse * 0.55, color.a);
#endif
#if defined(SURFFX_WATER) && defined(EMISSIVE)
let surfTop = step(0.5, normalW.y);
let surfRip = TEXRD(emissiveSampler, emissiveSamplerSampler, fragmentInputs.vEmissiveUV + uvOffset).rgb;
let surfFres = pow(1.0 - clamp(dot(normalW, viewDirectionW), 0.0, 1.0), 4.0);
var surfColor = mix(color.rgb, uniforms.surfSky, surfFres * 0.75 * surfTop);
let surfTwinkle = TEXRD(emissiveSampler, emissiveSamplerSampler, fragmentInputs.vEmissiveUV * 2.3 + vec2f(uniforms.surfTime * 0.05, uniforms.surfTime * 0.031)).b * surfRip.b;
let surfSunUp = clamp(-uniforms.surfSun.y, 0.0, 1.0);
surfColor += vec3f(0.7, 0.68, 0.62) * smoothstep(0.58, 0.72, surfTwinkle) * surfSunUp * surfTop;
let surfFoam = (1.0 - smoothstep(uniforms.surfParams.w * 0.35, uniforms.surfParams.w, fragmentInputs.vSurf.x)) * surfTop;
surfColor = mix(surfColor, vec3f(0.93, 0.97, 1.0), surfFoam * (0.7 + 0.3 * surfRip.b));
color = vec4f(surfColor, color.a);
#endif`,
};

/**
 * Shader effects for the animated surfaces, injected into their `StandardMaterial`: gentle waves
 * on every vertex that carries the `surf` attribute, and per look either flowing, pulsing lava or
 * water with a sky tint, twinkling sun glints and rim foam. Driven by simulation time (`time`).
 */
export class SurfaceFxPlugin extends MaterialPluginBase {
  /** Simulation time in seconds; set every frame. */
  time = 0;

  constructor(
    material: Material,
    private readonly fx: SurfaceFx,
    private readonly env: SurfaceFxEnvironment,
  ) {
    super(
      material,
      'SurfaceFx',
      200,
      { SURFFX: false, SURFFX_LAVA: false, SURFFX_WATER: false },
      true,
      true,
    );
  }

  override getClassName(): string {
    return 'SurfaceFxPlugin';
  }

  /** Both shader languages Babylon has (GLSL for WebGL2, WGSL for WebGPU) are written out. */
  override isCompatible(): boolean {
    return true;
  }

  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    // Only meshes built by `surfaceGeometry` carry the attribute the effects need.
    const on = mesh.isVerticesDataPresent(SURF_ATTRIBUTE);
    defines.SURFFX = on;
    defines.SURFFX_LAVA = on && this.fx.kind === 'lava';
    defines.SURFFX_WATER = on && this.fx.kind === 'water';
  }

  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh): void {
    if (mesh.isVerticesDataPresent(SURF_ATTRIBUTE)) attributes.push(SURF_ATTRIBUTE);
  }

  override getUniforms(shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): {
    ubo: { name: string; size: number; type: string }[];
    vertex: string;
    fragment: string;
  } {
    const declarations = shaderLanguage === ShaderLanguage.WGSL ? UNIFORMS_WGSL : UNIFORMS_GLSL;
    return {
      ubo: [
        { name: 'surfTime', size: 1, type: 'float' },
        { name: 'surfParams', size: 4, type: 'vec4' },
        { name: 'surfSun', size: 3, type: 'vec3' },
        { name: 'surfSky', size: 3, type: 'vec3' },
      ],
      vertex: declarations,
      fragment: declarations,
    };
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    const { fx, env } = this;
    uniformBuffer.updateFloat('surfTime', this.time);
    uniformBuffer.updateFloat4(
      'surfParams',
      fx.waveHeight,
      (2 * Math.PI) / fx.waveLength,
      fx.waveSpeed,
      fx.foamWidth,
    );
    const { x, y, z } = env.sunDirection;
    uniformBuffer.updateFloat3('surfSun', x, y, z);
    uniformBuffer.updateFloat3('surfSky', ...env.skyColor);
  }

  override getCustomCode(
    shaderType: string,
    shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL,
  ): Record<string, string> {
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === 'vertex') return wgsl ? VERTEX_WGSL : VERTEX_GLSL;
    return wgsl ? FRAGMENT_WGSL : FRAGMENT_GLSL;
  }
}
