# Roadmap

Milestones in order. Status: `Not started` · `In progress` · `Done`. `/plan` breaks the first milestone that
isn't done into tasks in `backlog.md`.

| #   | Milestone                                                                       | Status      |
| --- | ------------------------------------------------------------------------------- | ----------- |
| M0  | Foundation: toolchain, rendering, tests, CI/CD, agent loop                      | Done        |
| M1  | Design: game design document complete enough to plan M2 (`/design`)             | Done        |
| M2  | Playable prototype: core loop with placeholder art, controls, win/lose          | In progress |
| M3  | Vertical slice: one polished level/area with final art style, audio and UI      | Not started |
| M4  | Content and progression                                                         | Not started |
| M5  | Release polish: performance, accessibility, loading, mobile/touch (if in scope) | Not started |

Exit criteria for each milestone are refined in `game-design.md` and `backlog.md` as the design settles.

## Current status (2026-12-05)

- M0 done (commit 083c5a7): foundation, CI/CD config, agent loop.
- M1 design interview done: `game-design.md` has no blocking `TBD` for M2 (third-person camera, one ~5-stage
  sky-island course with checkpoints, timer and deaths, Roblox-style blocky figure, low-poly from primitives,
  mobile first-class, SFX only, local best times). ADR 0005 (kinematic controller, no Havok) and ADR 0006
  (mobile/touch first-class).
- M2 planned: T-002…T-018 in `backlog.md` (T-001 retargeted to M3 as the sky backdrop). T-002 done (bundle
  budget enforced on every build), T-003 done (fixed-step sky test scene; initial JS 360/450 kB),
  T-004 done (course as data + builder), T-005 done (pure kinematic controller, 21 unit tests),
  T-006 done (box player + keyboard input; input injection and `advance(n)` in the debug API).
  T-019 done (visual tolerance now catches a 1 m move; build label hidden rather than masked).
  T-007 done (third-person follow camera, mouse orbit/zoom, camera-relative movement), T-020 done (shadow
  acne fixed with depth/normal bias), T-008 done (touch joystick, jump, orbit, pinch; `mobile` e2e project);
  T-021 done (portrait widens the vertical FOV), T-009 done (gamepad; real-controller check deferred to the
  T-017 playtest), T-010 done (blocky figure with run/jump/fall animation), T-011 done (checkpoint
  islands, killY, respawn; debug `run()`/`teleport`), T-012 done (lava and spinning bars; course 1 has
  a hazard stage 2), T-013 done (moving and vanishing platforms, crush detection; stage 3).
  T-014 done (climbing, wall kick, top-out, beams; stage 4; fixed a two-box collision bug).
  T-015 done (finish, run timer and splits, HUD and results screen with play again).
  T-016 done (best times and resume saved per course layout; continue prompt).
  T-017 built (five-stage course 1 with a gauntlet finale, reachability check) but **blocked on a manual
  playtest by the user** (`docs/qa/playtest-m2.md`: desktop, phone, gamepad; course length).
  T-018 built (render ratio capped at 2×, `stats()` with draw calls, budgets in the test plan, `?stats=1`
  fps label) but **blocked on the user's fps check on a real phone** (same playtest).
  **Next step: the user's playtest (`docs/qa/playtest-m2.md`) closes T-017 and T-018 and with them M2.**
  M3 started at the user's request with code-generated, animated surfaces: T-023 done (flowing lava),
  T-024 done (deadly water, stage 3), T-001 done (gradient sky, drifting cloud sea, fog, retuned
  lighting with the sun behind the start), T-025 done (GLSL + WGSL shader effects: lava flow and pulse, water
  sky tint, sparkles and rim foam, waves). **Next: `/next` → T-022 (sharp player shadow); the rest of M3
  needs `/plan`.**
- Not yet done: GitHub remote + Cloudflare secrets, production `GAME_BASE_PATH` and `routes` in `wrangler.toml`,
  Linux visual baselines (CI skips visual tests until they are committed).
