# space-exploration-game-01 — STARLIGHT SURVEY

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/6czjrpycfp-prog/space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/6czjrpycfp-prog/space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

**STARLIGHT SURVEY** is a 2D space exploration game. You pilot the survey ship *Kestrel* across the Helios system: fly to each of the 8 worlds, hold the scan beam on it until its survey completes, collect the resource caches it releases, and mind your fuel and hull. Asteroids drift through the system, solar flares swell the star's radiation zone, and Meridian Station is the only place to refuel and repair. Survey all 8 worlds and dock home to complete the mission.

The one core verb is **SCAN** — hold E, SPACE or the mouse button near a planet, slow and close, and watch the ring fill. Every survey fills the discovery log, pays out ore, helium-3 and data, and moves you up the visible rank ladder (Rookie Surveyor → Surveyor → Pathfinder → Star Cartographer → Master of the Void), each rank scanning faster and further. Title screen, pause, mission-complete and ship-lost screens, a live minimap, synthesized WebAudio sounds (thrust, scan ticks, pickups, flare alarms, win fanfare), and a best score kept between visits. Pure static files, no network: the whole game is canvas-drawn in `game/`.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

W A S D / arrows — thrust & steer · Click — set a nav beacon · Hold E / SPACE / mouse — scan · S — brake · P / Esc — pause · M — sound · R — restart

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by `game/src/shots.js` (`?shot=start|play|scan|end&seed=1`): the title screen, mid-mission play, a scan in progress on the gas giant Threnody, and the mission-complete screen.
