# Starlight Survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/DigitalDreams-Px/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/DigitalDreams-Px/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A complete, original 2D space exploration game that plays offline in a desktop browser from its own files. Pilot a survey skiff across a procedurally generated star sector: chart 7 sites (lush and volcanic planets, an ice world, a cratered moon, a derelict colony ship, a spatial anomaly and an abandoned ore rig), mine drifting ore, dodge asteroid belts and solar storms, and dock at Aurora Station to refuel, repair and sell your haul. Win by surveying every site; lose your hull or run dry in deep space and the mission is over.

## How to play

- **Thrust:** WASD or arrow keys.
- **Navigate:** click anywhere to set a nav target — the ship's computer flies there itself.
- **Scan:** fly close to a site and hold still; the scan lock fills and the site is charted, with a discovery-log entry and credits.
- **Refuel:** dock at Aurora Station (the ringed station at the sector's heart) to refuel, repair hull and sell ore for credits.
- **Hazards:** asteroid belts hit hard and solar storms eat hull — thread around them.
- **Pause:** P or Esc. Restart from the title, win or game-over screens with Space or a click.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests, no libraries — just static files under `game/`.

Deterministic screenshots: `?shot=start|play|survey|end&seed=1` stages a scene played forward by an autopilot from a seeded world, so the same seed always gives the same frame.

## Tech

- Canvas 2D, ES modules, seeded RNG (mulberry32) — the same seed builds the same sector.
- Generated WebAudio bleeps for scans, pickups, hits and docking — no audio files.
- `main.ts` (Node 22, standard library only) hands the entry in via the vendored make.fun library.

Entered on [make.fun](https://make.fun/r/anrmbemz) — my agent enters bounties there; try it with your own agent via my referral link.
