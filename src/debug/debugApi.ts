import type { Game } from '../game/Game';
import type { RendererKind } from '../engine/createEngine';
import type { Vec3 } from '../game/course/types';
import type { SurfaceLook } from '../game/surfaces/patterns';
import { NO_ACTIONS, type InputActions, type PartialActions } from '../input/actions';

/**
 * Stable surface used by automated tests and agents to inspect the running game.
 * Exposed as `window.__GAME__`. Keep it small, serialisable and backwards compatible.
 */
export interface GameDebugApi {
  ready: boolean;
  renderer: RendererKind | null;
  version: string;
  error: string | null;
  frameCount(): number;
  stepCount(): number;
  fps(): number;
  meshCount(): number;
  /** Size of the loaded course; `meshes` is the number of merged course meshes (one per colour). */
  course(): { stages: number; solids: number; meshes: number };
  /**
   * Player feet position, velocity, ground contact and whether they are climbing a wall, after the
   * latest simulation step.
   */
  player(): { position: Vec3; velocity: Vec3; grounded: boolean; climbing: boolean };
  /** Rendered centre of the player mesh (feet + half height, interpolated between steps). */
  playerMesh(): Vec3;
  /**
   * Follow camera after the latest step: yaw (0 looks along +z, positive turns right), pitch
   * (positive looks down), wanted zoom `distance`, `renderedDistance` after pull-in when geometry is
   * in the way, the rendered camera position and look-at target, and the vertical (`fov`) and
   * horizontal field of view in radians for the current screen shape.
   */
  camera(): {
    yaw: number;
    pitch: number;
    distance: number;
    renderedDistance: number;
    position: Vec3;
    target: Vec3;
    fov: number;
    horizontalFov: number;
  };
  /**
   * Player figure after the latest step: `facing` yaw (0 = +z, positive towards +x), limb angles in
   * radians (positive swings forward; all 0 when standing still) and the number of meshes.
   */
  avatar(): {
    facing: number;
    pose: { leftArm: number; rightArm: number; leftLeg: number; rightLeg: number };
    meshes: number;
  };
  /**
   * Run progress: last checkpoint reached (-1 = none, else index in course order), deaths and
   * what caused the last one (`null` before the first); run time in ms of simulation time (starts
   * with the first move/jump input, frozen at the finish); cumulative `splits` per stage (null =
   * not completed); `finished`; and whether the results screen is showing.
   */
  run(): {
    checkpoint: number;
    deaths: number;
    lastDeath: 'fall' | 'hazard' | 'spinner' | 'crush' | null;
    elapsedMs: number;
    splits: (number | null)[];
    finished: boolean;
    resultsVisible: boolean;
    /** The "Continue your run?" prompt is showing (a saved run was found on load). */
    resumeVisible: boolean;
  };
  /**
   * Saved data for the current course: best total time, best time per stage (ms, null = none) and
   * the run in progress (last checkpoint, deaths, time and splits; null = none).
   */
  save(): {
    bestTotalMs: number | null;
    bestStageMs: readonly (number | null)[];
    progress: {
      checkpoint: number;
      deaths: number;
      elapsedMs: number;
      splits: readonly (number | null)[];
    } | null;
  };
  /**
   * Moving and vanishing platforms after the latest step: each mover's box centre, and whether each
   * vanishing platform is solid (collides) and visible (drawn; flickers while about to vanish).
   */
  platforms(): {
    movers: { id: string; center: Vec3 }[];
    vanishers: { id: string; solid: boolean; visible: boolean }[];
  };
  /**
   * Moving obstacles after the latest step: each spinner's angle (rad, from simulation time) and
   * its mesh's rendered `rotation.y` (equal in test mode, where frames render the latest step).
   */
  obstacles(): { spinners: { id: string; angle: number; meshAngle: number }[] };
  /**
   * Animated surface looks as last rendered: merged meshes using the look and the base texture
   * layer's UV offset, which follows simulation time. Hazard looks (`lava`, `water`) are absent when
   * the course has none; `clouds` (the cloud sea) is always there.
   */
  surfaces(): Partial<Record<SurfaceLook, { meshes: number; offset: { u: number; v: number } }>>;
  /**
   * Rendering cost of the last frame: draw calls across all passes (shadow map included), meshes
   * in the camera view, meshes in the scene, the render size in device pixels and Babylon's
   * hardware scaling level (1 / rendered pixels per CSS pixel; capped for high-DPR screens).
   */
  stats(): {
    drawCalls: number;
    activeMeshes: number;
    totalMeshes: number;
    renderWidth: number;
    renderHeight: number;
    hardwareScaling: number;
  };
  debug: {
    /** Test mode only: moves the player's feet to (x, y, z), at rest; the camera follows at once. */
    teleport(x: number, y: number, z: number): void;
  };
  /** Touch overlay state: shown after the first touch, or from the start with `?touch=1`. */
  touch(): { visible: boolean };
  /** Test mode only: lets the frozen simulation run `steps` more steps; returns the new freeze step. */
  advance(steps: number): number;
  input: {
    /**
     * Test mode only: injects actions (merged into earlier injections); real devices are ignored.
     * `cameraOrbit`/`cameraZoom` are deltas and apply to the next step only.
     */
    set(actions: PartialActions): void;
    /** Test mode only: stops injecting. */
    clear(): void;
    /** Actions used by the latest simulation step. */
    actions(): InputActions;
  };
}

declare global {
  interface Window {
    __GAME__?: GameDebugApi;
  }
}

export function installDebugApi(version: string): GameDebugApi {
  const api: GameDebugApi = {
    ready: false,
    renderer: null,
    version,
    error: null,
    frameCount: () => 0,
    stepCount: () => 0,
    fps: () => 0,
    meshCount: () => 0,
    course: () => ({ stages: 0, solids: 0, meshes: 0 }),
    player: () => ({
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      grounded: false,
      climbing: false,
    }),
    playerMesh: () => ({ x: 0, y: 0, z: 0 }),
    camera: () => ({
      yaw: 0,
      pitch: 0,
      distance: 0,
      renderedDistance: 0,
      position: { x: 0, y: 0, z: 0 },
      target: { x: 0, y: 0, z: 0 },
      fov: 0,
      horizontalFov: 0,
    }),
    avatar: () => ({
      facing: 0,
      pose: { leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
      meshes: 0,
    }),
    run: () => ({
      checkpoint: -1,
      deaths: 0,
      lastDeath: null,
      elapsedMs: 0,
      splits: [],
      finished: false,
      resultsVisible: false,
      resumeVisible: false,
    }),
    save: () => ({ bestTotalMs: null, bestStageMs: [], progress: null }),
    obstacles: () => ({ spinners: [] }),
    platforms: () => ({ movers: [], vanishers: [] }),
    surfaces: () => ({}),
    stats: () => ({
      drawCalls: 0,
      activeMeshes: 0,
      totalMeshes: 0,
      renderWidth: 0,
      renderHeight: 0,
      hardwareScaling: 1,
    }),
    debug: { teleport: () => undefined },
    touch: () => ({ visible: false }),
    advance: () => 0,
    input: { set: () => undefined, clear: () => undefined, actions: () => NO_ACTIONS },
  };
  window.__GAME__ = api;
  return api;
}

export function attachGame(api: GameDebugApi, game: Game, renderer: RendererKind): void {
  api.renderer = renderer;
  api.frameCount = () => game.frameCount;
  api.stepCount = () => game.stepCount;
  api.fps = () => game.scene.getEngine().getFps();
  api.meshCount = () => game.scene.meshes.length;
  api.course = () => game.courseStats;
  api.player = () => game.playerState;
  api.playerMesh = () => game.playerMeshPosition;
  api.camera = () => game.cameraInfo;
  api.touch = () => ({ visible: game.touchControlsVisible });
  api.avatar = () => game.avatarInfo;
  api.run = () => game.runInfo;
  api.save = () => game.saveInfo;
  api.obstacles = () => game.obstacleInfo;
  api.platforms = () => game.platformInfo;
  api.stats = () => game.renderStats;
  api.surfaces = () => game.surfaceInfo;
  api.debug = {
    teleport: (x, y, z) => {
      game.teleport({ x, y, z });
    },
  };
  api.advance = (steps) => game.advance(steps);
  api.input = {
    set: (actions) => {
      game.injectInput(actions);
    },
    clear: () => {
      game.clearInput();
    },
    actions: () => game.currentActions,
  };
  api.ready = true;
}
