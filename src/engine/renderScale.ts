// Render resolution: cap the device pixel ratio so high-DPR phones (often 3×) don't render 9× the
// pixels of a 1× screen. Mobile is a first-class target (ADR 0006); 2× keeps edges sharp enough
// for the flat low-poly look. Pure (no DOM, no Babylon): unit-testable in Node.

/** Highest device pixel ratio rendered at; screens above it are upscaled by the browser. */
export const MAX_RENDER_RATIO = 2;

/**
 * Babylon's hardware scaling level for a device pixel ratio: rendered pixels per CSS pixel is
 * 1 / level. Ratios above `max` are capped; invalid ratios count as 1.
 */
export function hardwareScalingFor(devicePixelRatio: number, max = MAX_RENDER_RATIO): number {
  const ratio = devicePixelRatio > 0 && Number.isFinite(devicePixelRatio) ? devicePixelRatio : 1;
  return 1 / Math.min(ratio, max);
}
