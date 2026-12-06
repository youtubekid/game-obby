# Changelog

## 1.0.0 (2026-12-06)


### Features

* **build:** fail builds over the initial JS gzip budget (T-002) ([c8875f8](https://github.com/youtubekid/game-obby/commit/c8875f88262875538c445d4a0883acf3c67f3418))
* **camera:** add third-person follow camera with orbit and zoom (T-007) ([4e96d68](https://github.com/youtubekid/game-obby/commit/4e96d68e84ec351afaf9855a30b4a85f5cea9608))
* **camera:** widen the field of view in portrait (T-021) ([13241c6](https://github.com/youtubekid/game-obby/commit/13241c6a63d27da94fa4e6e729f7ad4f53e96617))
* **course:** build the course from declarative stage data (T-004) ([413313e](https://github.com/youtubekid/game-obby/commit/413313ef03e7931920bcc8ec642bde753f3f2f62))
* **course:** five-stage course 1 with a reachability check (T-017) ([8d56778](https://github.com/youtubekid/game-obby/commit/8d5677815e3510cecd5433f808caabaeb7374da1))
* **game:** fixed-step sky test scene replaces the placeholder (T-003) ([fd199e1](https://github.com/youtubekid/game-obby/commit/fd199e10f5cfa74ab82b331057d6253972b9ad5d))
* **input:** add gamepad input source (T-009) ([c09d4a8](https://github.com/youtubekid/game-obby/commit/c09d4a826e8052c20ad1d1962f8abd681a5dcb0c))
* **input:** add touch joystick, jump button, drag orbit and pinch zoom (T-008) ([3a6b3d6](https://github.com/youtubekid/game-obby/commit/3a6b3d6ef416403f21561f258d0f1f3127171a6b))
* **obstacles:** add lava kill floors and spinning bars (T-012) ([d6da4fa](https://github.com/youtubekid/game-obby/commit/d6da4fa7327ab0d2774024e8ee3d2623533ad4d5))
* **obstacles:** add moving and vanishing platforms (T-013) ([27c3070](https://github.com/youtubekid/game-obby/commit/27c3070130d433256b5ecdb2747a1799b3f38999))
* **player:** add blocky character with procedural animation (T-010) ([2e74183](https://github.com/youtubekid/game-obby/commit/2e741833b4b9c23e879bf4be34c7bda811985493))
* **player:** add box player with keyboard input and input actions (T-006) ([9980b39](https://github.com/youtubekid/game-obby/commit/9980b3952789d7750c5c7d699562bb9f71fec7e0))
* **player:** add climbable walls and balance beams (T-014) ([fef8bcc](https://github.com/youtubekid/game-obby/commit/fef8bcc8f912c206de8deddc6ca598376836259c))
* **player:** add pure kinematic character controller (T-005) ([18288b2](https://github.com/youtubekid/game-obby/commit/18288b24feb05742349ee1b70e095b43aebc0702))
* **run:** add checkpoints, falling into the void and respawn (T-011) ([184a3dd](https://github.com/youtubekid/game-obby/commit/184a3dda1c1873ad8492019098891ae74a7c77b2))
* **run:** add run timer, stage splits, finish and results screen (T-015) ([cee0ff5](https://github.com/youtubekid/game-obby/commit/cee0ff54a4a7e9efd387530ffb4ae768ede27a60))
* **save:** save best times and resume a run from its checkpoint (T-016) ([72f392b](https://github.com/youtubekid/game-obby/commit/72f392b7780d3ab3e848cd0c9919eac20a6605bf))
* **sky:** gradient sky, drifting cloud sea and retuned lighting (T-001) ([ce9639d](https://github.com/youtubekid/game-obby/commit/ce9639da5d9eccedf233b78af5712a54cb70e025))
* **surfaces:** add deadly water as a second hazard look (T-024) ([9bb0e7f](https://github.com/youtubekid/game-obby/commit/9bb0e7f1908f9c075cd8c7ee1f81f20d050879bf))
* **surfaces:** animated lava generated in code (T-023) ([7906a18](https://github.com/youtubekid/game-obby/commit/7906a18b46463e7e484389735ab36fda442ac6c0))
* **surfaces:** shader effects for lava and water on WebGPU and WebGL2 (T-025) ([1128aac](https://github.com/youtubekid/game-obby/commit/1128aac23f3e63a7986166859007f0bf37631fcc))


### Bug Fixes

* **claude:** skip files on other drives in format hook ([89e4ae5](https://github.com/youtubekid/game-obby/commit/89e4ae57322620c257a854873dfe69a092fefc30))
* **render:** remove shadow acne on platform tops (T-020) ([ed6cd04](https://github.com/youtubekid/game-obby/commit/ed6cd04ca275cf8d33bf0ff8f04d93fcf59e09a2))


### Performance Improvements

* **engine:** cap render ratio, add stats() and draw-call budget (T-018) ([497aff8](https://github.com/youtubekid/game-obby/commit/497aff8696ada7d5cd4898fa202a79d0a80f5409))
