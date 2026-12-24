# Arcade

[Play the arcade](https://thewholegovernment.github.io/arcade/) · [ZENO](https://thewholegovernment.github.io/arcade/zeno/) · [FLUX](https://thewholegovernment.github.io/arcade/games/flux/) · [TENSION](https://thewholegovernment.github.io/arcade/games/tension/) · [PERIAPSIS](https://thewholegovernment.github.io/arcade/games/periapsis/) · [SPIRAL](https://thewholegovernment.github.io/arcade/games/spiral/) · [AFTERIMAGE](https://thewholegovernment.github.io/arcade/games/afterimage/) · [FAULT LINE](https://thewholegovernment.github.io/arcade/games/fault-line/) · [Orbit](https://thewholegovernment.github.io/orbit-game/)

The arcade is a collection of small static browser games. Give each game a directory under `site/` with its own `index.html`. Use relative asset URLs and add a card to `site/index.html`. Orbit lives in a separate repository.

## Run locally

Serve `site/` with `python3 -m http.server 3000 --directory site` or `npm start`. Open the server root to choose a game. There is no compilation step. The browser needs no external assets, runtime packages, accounts or keys.

## FAULT LINE

[Play Pine River Trestle](https://thewholegovernment.github.io/arcade/games/fault-line/) in landscape. Mark individual timbers and rails, then **Run simulation**. Drop at least 65% of the railway by 6 metres. The $1,250 budget is a target. Spend as much as you like to explore, then try to beat your lowest successful cost. A cut affects the matching member on both faces of the bridge.

| Action | Control |
| --- | --- |
| Mark or unmark a cut | Click or tap in planning mode |
| Inspect without cutting | Hover, hold a finger still or tap during simulation |
| Move the camera | Drag, wheel or pinch. Press **0** to reset. |
| Undo or redo | **Ctrl/Cmd + Z** or **Ctrl/Cmd + Shift + Z** |
| Stress view | **S**. Blue indicates tension, orange compression and red high utilization. |
| Run, pause or resume | **Space** |
| Single physics step while paused | **.** |
| Replay the current attempt | **R** |
| Restore the bridge with the same marks and camera | **Esc** |

The settings menu has independent controls for river ambience and effects. The [model notes](docs/fault-line.md) cover load transfer, scoring, simplifications, reproduction and licenses. The site uses the same relative directory link as the other games.

## AFTERIMAGE

[Survive yourself](https://thewholegovernment.github.io/arcade/games/afterimage/) in a single enclosed arena. Hold a finger, mouse button or **Space** to turn clockwise. Release to turn counterclockwise. Tap in short, even bursts for a straighter path. The walls reflect you. Only solid colored heads are dangerous. Trails and hollow heads are safe. Gold stars count separately from your survival time. Press **P** or **Esc** to pause.

The first copy enters at five seconds. Later copies can arrive up to 0.95 seconds early on a fixed schedule to break up repeating loops. Each copy keeps its own exact delay forever. Its dashed line shows where it will go over the next quarter second when close. On contact the game highlights the responsible path and shows how long ago you drew it. Tap anywhere in the arena to retry.

### Testing and tuning

Open `/games/afterimage/` with one of these query strings. Lab runs leave the personal best untouched.

| URL suffix | Experiment |
| --- | --- |
| `?lab&empty` | Practice continuous curves, turns and wall rebounds alone. |
| `?lab&mode=B` | Alternate the turn direction on each press and coast on release. |
| `?lab&mode=C` | Drag to steer toward a point just above your finger. |
| `?lab&shape=circle` or `?lab&shape=box` | Compare the circle and tighter corners with the default rounded rectangle. |
| `?lab&interval=5&variation=0` | Use exact five-second offsets. |
| `?lab&stress=24` | Preload two minutes of movement and play without dying. |
| `?lab&speed=136&radius=52&accel=57` | Tune forward speed, turn radius and angular acceleration. |
| `?lab&preview=off&pickups=off` | Disable close-range trajectory previews and stars independently. |

- Run `npm run lab:afterimage` for fixed inputs, perimeter following, varied turns and 1,296 repeating rhythms. Mode A also compares automated steering with 0.25 and 0.5 seconds of foresight. Pass settings with `npm run lab:afterimage -- 'mode=B&shape=circle&variation=0'`.
- `games/afterimage/motion.js` contains the movement model and tuning. `recording.js` stores one shared 120 Hz trajectory, including the instant and headings of each reflection. `run.js` checks every active head using swept collisions. `view.js` and `ink.js` render interpolated playback. The game reuses the arcade font and FLUX effects bank.
- `tests/afterimage-route.js` records a touch run that collects three stars and ends at 28.13 seconds. The browser tests replay it at 20 and 60 fps, verify the age of the copy, then check retries, controls and progress.

## SPIRAL

Open [SPIRAL](https://thewholegovernment.github.io/arcade/games/spiral/) or serve `/games/spiral/` locally. Hold a finger, the mouse button or **Space** to spiral in and speed up. Release to spiral out and slow down. Alternate short presses and releases to stay near a chosen radius. Press **P** or **Esc** to pause.

Pass inside the first red spoke, then let go to swing around the next one. The gold ring around the score tracks your current lap. Each tenth of a revolution earns one point. Gold diamonds mark optional routes worth two extra points each. The best score stays on this device.

### Practice and tuning

Try [the empty arena](https://thewholegovernment.github.io/arcade/games/spiral/?sandbox) to draw without hazards or scoring. Hold for about half a second, release for the same duration, and repeat to trace petals. Normal play uses a repeatable seed. Change the course with `?seed=27`.

| Practice URL suffix | Movement |
| --- | --- |
| `?sandbox` | Damped acceleration and softened inverse radius. A full crossing takes 0.96 seconds. Revolutions take 1.76 seconds at the inner edge and 4.96 seconds at the outer edge. |
| `?sandbox&drive=direct` | Immediate changes in radial velocity create sharp corners. |
| `?sandbox&drive=ramp` | Constant acceleration preserves more radial drift between short taps. |
| `?sandbox&curve=linear` | Angular speed varies linearly with radius. |
| `?sandbox&curve=inverse` or `?sandbox&curve=square` | Compare reciprocal and inverse-square curves between the same speed limits. |
| `?sandbox&curve=uniform` | A fixed three-second revolution isolates radial control. |

- `games/spiral/` is served through the relative link `site/games/spiral`. It shares the arcade font and has no runtime dependencies.
- `physics.js` contains the 120 Hz polar model and tuning. `patterns.js` combines authored sequences with seeded variations and estimates the angle needed to switch lanes. `run.js` handles moving geometry, collisions and scoring.
- `view.js`, `instrument.js`, `light.js`, `hazards.js` and `demo.js` draw the fixed dial, trails and rotating mechanisms. `audio.js` generates the music and effects.
- `tests/spiral-route.js` records a 97-point run. `tests/spiral.test.js` checks steering, geometry and long seeded runs. `tests/spiral-browser.cjs` plays the recorded touch sequence at two frame rates and checks desktop controls.

## PERIAPSIS

Open `/games/periapsis/`. Hold a finger, the mouse button or **Space** to curve. Release to fly straight. The arrow beside the particle shows the next turn. Violet curves clockwise and mint curves counterclockwise. A quick tap changes the next direction with very little steering. Press **P** or **Esc** to pause.

Try a half-second hold, coast along the first gold motes, then hold for another half second to straighten out. Red edges end the run. You can fly back down, circle and line up another approach. Each metre of new height scores one point. Gold motes add two points each. Looping back through a collected mote earns no extra points. The results screen shows the whole flight and saves your best locally.

### Movement lab

Append `?sandbox` for an open practice space, or `?seed=27` to try a different course. The three steering models can also be compared on the same course by omitting `sandbox&`. Practice and alternative control models leave the stored best alone.

| URL suffix | What to try | What happens |
| --- | --- | --- |
| `?sandbox&mode=a` | Two equal holds separated by a coast | The second turn restores the original heading. The straight segment lets you choose how far sideways to travel. |
| `?sandbox&mode=b` | Keep a steady press and release rhythm | The particle weaves smoothly but holding a straight line takes constant corrections. |
| `?sandbox&mode=c` | Correct a clockwise overshoot | With only clockwise turns, returning to the old heading requires most of a loop. |

A is the default. At the current settings a 75 ms tap changes heading by about 2°, a half-second hold by 39°, and a sustained hold completes the first revolution in about 1.94 seconds.

- `games/periapsis/` is served via the relative link at `site/games/periapsis`. The game uses the arcade font and has no runtime dependencies.
- `flight.js` contains the 120 Hz movement model and tuning. `course.js` generates a moving window of seeded formations, including a channel traced from the actual steering model. `run.js` handles contacts and scoring.
- `view.js` follows the tangent or the centre of a tight loop. `ribbon.js` draws the trail, direction cue and final flight path. `forms.js`, `demo.js` and `audio.js` provide the hazards, opening and sound.
- `tests/periapsis-route.js` records a 614 m touch run. The simulation and browser checks replay it, including inputs that land between rendered frames.

## TENSION

Open `/games/tension/`. Tap anywhere, click or press **Space** to switch anchors. Lock the moving particle just as it swings above the other one to climb. Tap early to steer right, or wait longer to turn left. Half-turns build momentum. Press **P** or **Esc** to pause.

![TENSION’s orange-edged static core, sliding core and rotating arm, and its pink tether cutter](docs/tension-hazards.webp)

Both particles must clear the orange rims and moving arms. Only pink blades cut the connecting line. Your highest anchor earns one point per metre. Gold diamonds add bonus points once per altitude band. The double diamonds inside tighter passages are worth more. Your best score stays on this device.

- The game lives in `games/tension/` and is served through the relative link `site/games/tension`. Open `?sandbox` to practice without obstacles or changing your best. Use `?seed=27` to try another reproducible course.
- `physics.js` defines the 120 Hz spring model, transfer, launch limits and tuning. `course.js` generates a bounded window of the shaft. `run.js` handles contacts and scoring.
- `view.js` contains camera tuning, motion trails and the filament. `demo.js` and `obstacles.js` draw the opening loops and mechanisms. `audio.js` synthesizes the instrument and sound effects.
- `tests/tension.test.js` checks steering, recovery, stability, scoring and blade contact. `tests/tension-route.js` records the 425 m run used in simulation and browser touch tests.

**Obstacle design shortlist**

- Try lighter obstacles drawn with flowing lines.
- Experiment with new obstacle shapes and alternate routes.

## FLUX

Open `/games/flux/`. Try the droplet on the title screen, then press **Play**. Hold a finger, the mouse button or **Space** to become a solid sphere. Release to flow. Press **P** or **Esc** to pause.

Use solid impacts to bounce off graphite, cross amber absorbers and break cracked glass. Liquid slips through cyan grates and narrow throats. Melt before the red rollers catch the sphere or the pistons close. Collect small silver droplets to replace lost mass. Depth and score records are saved separately on this device.

The game source is in `games/flux/`. A relative link at `site/games/flux` exposes the same files to the local server and Pages. No runtime dependencies are required. The font is shared with the rest of Arcade.

- `tuning.js` sets the 120 Hz physics constants. `physics.js` handles the sphere, liquid constraints, contacts, detached mass and scoring.
- `course.js` builds the shaft from 15 section types. Use `?seed=1` to replay a course with the same input timing. The generator also takes the current trajectory and mass into account.
- `metal.js` reconstructs the liquid surface and shades it with a generated reflection map. `view.js`, `machine.js` and `demo.js` draw the shaft and interactive title scene.
- `tests/flux.test.js` contains the isolated physics chamber, timing checks and a long-distance input policy. `tests/flux-browser.cjs` replays touch, keyboard and mouse input in Chromium.

## ZENO

Tap to set the chamber in motion. Hold anywhere to stop time within a circle, drag the circle to reposition it, and release to restore motion. Glowing cores mark what you can freeze. You can stop the white particle too. Reach the gold portal.

Red mechanisms are dangerous in motion. Freeze them to make solid silver surfaces. Put the edge of the field over a pivot to leave the particle free. Pause for a chamber clue. Use **R** to retry or **Esc** to pause and resume on desktop. The title screen and pause menu have sound and fullscreen controls on supported browsers. Progress and the fastest run for each chamber stay in local storage.

- `site/zeno/levels.js` defines the chambers, mechanism helpers and clues.
- `site/zeno/physics.js` contains tuning parameters, the 120 Hz simulation, local motor clocks and capsule contacts. The logical board is 360 × 640.
- `site/zeno/view.js`, `audio.js` and `game.js` handle drawing, Web Audio, input, menus and persistence.
- `tests/solutions.js` stores one winning input sequence per chamber. Times are in simulation seconds. When one hold ends as another starts, the browser replay moves the same pointer.

## Verify and publish

Run `npm test` with Node 24 for the physics and replay checks. For the touch and desktop browser checks, start the local server and run the following in a second terminal.

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

To use an existing installation, skip the browser download and set `CHROMIUM` to the executable path. Set `ARCADE_URL` with a trailing slash to test another server. The mobile checks send touch events to Chromium using a controlled animation clock. The desktop check plays in real time.

Every HTML document served by Arcade includes a robots meta tag requesting `noindex, nofollow`. Crawlers need access to the page to read that request. The public GitHub repository and separate Orbit host control their own indexing. `tests/indexing.test.js` checks new HTML pages.

The Pages workflow checks pushes to `main` and publishes only `site/` after the tests pass. Select **GitHub Actions** as the publishing source in the repository’s Pages settings.

Space Grotesk is distributed under the [SIL Open Font License](site/assets/Space-Grotesk-LICENSE.txt).
