import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Game } from '../game/Game';

/**
 * `?stats=1`: shows fps, draw calls and render size after `prefix` in `label`, refreshed twice a
 * second, for performance checks on devices without devtools (T-018).
 */
export function showStatsOverlay(
  label: HTMLElement,
  prefix: string,
  game: Game,
  engine: AbstractEngine,
): void {
  window.setInterval(() => {
    const s = game.renderStats;
    const fps = Math.round(engine.getFps());
    label.textContent = `${prefix} · ${String(fps)} fps · ${String(s.drawCalls)} draws · ${String(s.renderWidth)}×${String(s.renderHeight)}`;
  }, 500);
}
