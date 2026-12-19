# EMBERLINE — The Last Mail Run

[![make.fun best flight game](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/UbeAn1/emberline/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/UbeAn1/emberline/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A hand-built 3D chase-view flight game for the make.fun **best-flight-game** bounty. One clay
courier aircraft, twelve ember gates, a canyon at dusk, and a lit strip at Lantern Field that
wants you on the ground before the light goes.

Everything is drawn and synthesised in code: no images, no libraries, no network requests, no
WebGL. One 1280×720 canvas, 17 small ES modules, a fixed 1/120 s simulation step and a seeded
route. Warm woodsmoke embers drift down the canyon and a soft pool of shade keeps the dusk clock
crisp when a gate hoop or the low sun passes behind it.

![EMBERLINE cover](screenshots/1-cover.jpg)

## The run

Lift off the shadowed valley strip, thread all **12 ember gates** before the dusk clock runs
out, then line up with **Lantern Field** and put the Kestrel down on the strip. A clean gate
extends the chain (up to ×2.00) and buys a little more light; a perfect centre pass pays the
most; clipping the hoop still counts but breaks the chain. Three hull points absorb canyon
walls; a fourth knock, or an empty clock, ends the mail run.

| | |
|---|---|
| ![Title and controls](screenshots/2-title.jpg) | ![Canyon and river](screenshots/3-valley.jpg) |
| **Title & controls** — keyboard or mouse/touch | **Dusk Valley** — river, ridges, gate chain, live HUD |
| ![Lantern Field approach](screenshots/4-landing.jpg) | |

## Controls

| Keyboard | Mouse / touch | Action |
|---|---|---|
| `W` / `S` | hold button / finger | raise / ease the throttle |
| `Shift` | hold button / finger | full power (also raises the throttle base) |
| `↑` / `↓` | push pointer up / down | climb / dive |
| `←` / `→` | push pointer left / right | bank and turn |
| `A` / `D` | — | rudder |
| `G` | — | lower / raise landing gear (it retracts at take-off) |
| `P` or `Esc` | — | pause / resume (`Esc` on the title does nothing; on the result it returns to title) |
| `R` | — | restart the run |
| `M` | — | sound on / off |
| `Enter` / `Space` | click / tap the canvas | start, resume, fly again, return from pause |

To fly with the mouse or a touchscreen: **press and hold** anywhere on the canvas for power, and
move away from the centre to steer — right and left bank the wings, up and down climb and dive.
A short click starts a run; keep the button down to take off. Keyboard axes take over whenever
an arrow key is held.

## Scoring

- **Gate grades** (distance from the hoop centre, in ring radii): PERFECT ≤ 0.32, GOOD ≤ 0.68,
  EDGE ≤ 0.90, GRAZE ≤ 1.00. Base points 300 / 220 / 140 / 90, multiplied by the chain.
- **Chain**: consecutive clean gates (perfect/good/edge/graze) build ×1.00 → ×2.00 in quarter
  steps; a miss resets it. A perfect pass also bumps the clock by more than a good one.
- **Dusk clock**: 86 seconds, extended by each gate, capped at 86; when it reaches zero the
  night wins. A fast, clean run is worth more.
- **Landing**: Lantern Field opens the final approach after the last gate. Touch down on the
  strip with the gear down and wings level; smoothness, centreline and speed set the landing
  bonus, and the seconds left on the clock are worth 15 each.
- **Hull**: three hearts. Canyon walls cost one and a short invulnerability window; the hills
  and the ridge are real geometry, not a backdrop.

## Run it

Needs Node 22 (no packages) and a desktop browser.

```bash
node serve.ts            # http://localhost:8080  (serves game/ only)
```

Or open `game/index.html` through any static server; there is no build step.

Two URL hooks make screenshots and probes reproducible:

- `?seed=1` — route seed: the same canyon bends, gate positions, dust and clouds.
- `?shot=cover|title|cruise|landing|result` — jump straight to a staged frame and freeze it.

`window.__EMBERLINE__` exposes `debug.state()`, `debug.autoplay()`, `debug.stage()`, and the
live world/flight/camera objects; `window.__flightState()` is a read-only alias of `state()`.

## Hand-in

```bash
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` with the vendored `vendor/makefun-game.ts` `buildDossier`. It reads no clock, no
random source and nothing outside this repository, so two runs over an empty output directory
produce the same dossier bytes. The build prints the file counts, screenshot list and SHA-256.

The entry ships four 1280×720 JPEG screenshots (all ≤ 256 KiB). The first by name, `1-cover.jpg`,
is the cover.

## How it is built

- **`src/world.js`, `src/terrain.js`, `src/sky.js`** — an analytic canyon: a meandering river
  channel, two stepped ridge walls, layered far silhouettes, a low dusk sun with haze and
  shadowed facets. Terrain height is a pure function of `(x, z)`; geometry is projected in
  software (painter-sorted, near-plane clipped).
- **`src/rings.js`, `src/runway.js`** — twelve glowing hoops floating over the canyon, each
  with lamp studs, inner rings and a passing arc; the two strips, threshold bars, centreline,
  edge lights and the hand-painted LANTERN FIELD gantry are all canvas polygons.
- **`src/aircraft.js`** — a hand-drawn Kestrel built from layered tapered polygons and paths:
  spinning propeller disc, spinning wheels, control surfaces that move with the stick, landing
  gear, wingtip strobes, exhaust embers and a projected ground shadow.
- **`src/camera.js`** — the chase camera: spring-followed height, yaw and roll, partial climb
  pitch tracking (so the aircraft stays above the instrument panel), landing and crash shake,
  and a 3D projector used by every world-space layer.
- **`src/flight.js`** — fixed-step flight model: ground roll, rotate, lift, throttle spool,
  stall buffet, bank-induced turn, gear drag, canopy / wall collision, ring crossing, the
  landing flare and roll-out. The autopilot used for the soak test is part of this module.
- **`src/hud.js`, `src/screens.js`, `src/effects.js`** — the cream-and-brass HUD (score, best,
  gate pips, timer, hull, chain, speed/altitude/heading blocks, target lock, reticle, horizon,
  IAS and altitude dials, attitude ball), title and result cards, pause card, toasts, sparks and
  screen flashes.
- **`src/audio.js`** — Web Audio synthesis only: a two-voice engine whose pitch follows
  throttle and airspeed, band-passed wind, gate bells, a stall horn, landing and crash cues.
  The context is created on the first gesture, so autoplay policies never block the game.
- **`src/game.js`, `main.js`** — state machine, keyboard + pointer input, best-score storage
  (`localStorage`, optional), staging for the screenshot hooks, and the debug hooks.

No third-party code, fonts, images, samples or data are included. The type is drawn with the
system serif/sans/mono faces the canvas provides. The only vendored file is make.fun's
`vendor/makefun-game.ts`, used unchanged for `dossier.json`.

## Verification

- Autopilot soak (headless Edge, real render): 12/12 gates, clean landing, result and best
  score written, no console errors.
- Flow probe (headless Edge, scripted keyboard and mouse): title → mute → enter → idle roll does
  not auto-take-off → Shift take-off → pause freeze → `R` restart → time-up result → `Esc` title
  → click start → `Esc` resume → mouse-only take-off and bank. **All pass, clean console.**
- `main.ts` run twice into fresh output directories: identical `dossier.json` bytes; dossier
  holds all 18 source files, 4 screenshots and is ~0.8 MiB.

## License

MIT — see [LICENSE](LICENSE).
