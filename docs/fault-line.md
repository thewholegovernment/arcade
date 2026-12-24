# FAULT LINE · Seven demolition sites

Open `games/fault-line/?levels` to choose a site. The original game URL opens Pine River. Select **Levels** or use the arrows above the scene to change sites. Tap a member to mark it. Hover or long-press to inspect it. Drag to pan and pinch or scroll to zoom.

On phones, tap the view icon to choose Cutaway, Structure or Stress. Settings holds navigation and camera controls when the strip is too narrow. The crossed eye hides controls during playback. Tap the small gear to bring them back.

**Plan** restores the intact model with the same marks and timing. **Clear** removes marks. **Replay** repeats a run. **Settings → Restart level** resets the view and plan. A result leaves the simulation running for inspection. Pause to step forward one tick at a time or change the playback speed.

**One star** requires every physical objective. **Two stars** also require a cost at or below the standard budget. **Three stars** require the expert budget. Spending is unrestricted. Tap the checklist beside the site name to inspect each condition and the budget targets.

| Site | Physical objectives | Standard | Expert | Cuts at expert | Screenshots |
| --- | --- | ---: | ---: | ---: | --- |
| Pine River Trestle | Drop 65% of the track by 6 m | $1,250 | $815 | 5 | [Intact](fault-line/1.webp) · [Collapse](fault-line/1-collapse.webp) |
| Mill Creek Water Tower | Lower the tank centre to 4.5 m or less | $700 | $640 | 2 | [Intact](fault-line/2.webp) · [Collapse](fault-line/2-collapse.webp) |
| Cedar Hollow Bridge | Bring 70% of the road below 4 m | $500 | $335 | 2 | [Intact](fault-line/3.webp) · [Collapse](fault-line/3-collapse.webp) |
| Granite Pass Viaduct | Drop 75% of the track by 10 m | $1,450 | $1,045 | 3 | [Intact](fault-line/4.webp) · [Collapse](fault-line/4-collapse.webp) |
| Willowbrook Manor | Bring 85% of the house below 5 m and preserve the conservatory | $575 | $330 | 3 | [Cutaway](fault-line/5.webp) · [Result](fault-line/5-e.webp) |
| Ironworks | Bring 80% of the sawtooth roof below 6 m and protect all three machines | $850 | $600 | 3 | [Cutaway](fault-line/6.webp) · [Result](fault-line/6-e.webp) |
| Meridian Apartments | Lower the block to at most 12 m, contain debris and protect both neighbours | $2,100 | $1,400 | 10 | [Cutaway](fault-line/7.webp) · [Result](fault-line/7-e.webp) |

[Campaign overview](fault-line/campaign.webp)

## Inspecting an attempt

Each row follows the same building through the three inspection modes and a successful run. The last column shows a separate failed plan. Opening the checklist shows which conditions failed, even if the main demolition percentage reached its target.

| Site | Cutaway | Structure | Stress | Mid-collapse | Success | Failure |
| --- | --- | --- | --- | --- | --- | --- |
| Willowbrook | [Estate](fault-line/5.webp) | [Frame](fault-line/5-frame.webp) | [Loads](fault-line/5-stress.webp) | [Rooms](fault-line/5-c.webp) | [Glasshouse saved](fault-line/5-e.webp) | [Glasshouse shifted](fault-line/5-loss.webp) |
| Ironworks | [Factory](fault-line/6.webp) | [Frame](fault-line/6-frame.webp) | [Loads](fault-line/6-stress.webp) | [Trusses](fault-line/6-c.webp) | [Machinery saved](fault-line/6-e.webp) | [Press damaged](fault-line/6-loss.webp) |
| Meridian | [Apartments](fault-line/7.webp) | [Frame](fault-line/7-frame.webp) | [Loads](fault-line/7-stress.webp) | [Floors](fault-line/7-c.webp) | [Contained](fault-line/7-e.webp) | [Boundary crossed](fault-line/7-loss.webp) |

Separate partial attempts leave [58% of the house down](fault-line/5-partial.webp), [33% of the factory roof down](fault-line/6-partial.webp) and [21.3 m of apartments standing](fault-line/7-partial.webp).

**Cutaway** shows rooms and movable loads. **Structure** exposes the frame. **Stress** shows forces and critical connections. **Objectives → Show guides** toggles the green shields, amber demolition height and red property lines. Keep significant debris between the red lines. These views share a single simulation and plan. A lock indicates a crew access restriction. A red shield means a protected group failed. A red property line and debris marker identify the first breach.

### Timing the cuts

Tap the clock in the action bar to open the stage picker. The number on the clock shows the active stage. Ironworks and Meridian support up to three stages. Leaving all marks in stage 1 makes every intervention simultaneous. Choose a numbered stage and tap a member to assign or move it there. Tap again in the same stage to unmark it. The clock adjusts the two gaps from 0.25 to 4 seconds in quarter-second steps. The strip shows absolute times and counts. Undo and redo restore assignments and timing together.

`experiment.js` queues nonempty stages at fixed ticks measured from the start. Empty stages still contribute their delay. The first stage runs before integration. Later stages remove members in their current poses, including any loose pieces that have already lost their connections. Remaining attachments are released. The plan charges each unique mark once regardless of subsequent fractures. Replay starts from the same settled clone and re-integrates deterministically. It supports pause, speed changes and single stepping. It does not store a seekable video.

## Adding a site

1. Create a module in `games/fault-line/levels/` and register its named export `level` in `levels/index.js`. Use a unique permanent URL-safe `id`, a display `name`, a short `description`, numeric `difficulty`, `budget`, `expert` and percentage `goal`. A direct link uses `?level=<id>`. The registry order controls numbering. The old `bridge.js` exports remain available for Pine River and the original structural tests.
2. Follow Cedar Hollow for a truss or Mill Creek for a tower. Call `builder()` from `construction.js`. Reuse the **same node object** for a shared bearing. Crossing two beams visually creates no connection. Use `footing(data,x,top,width,height)` to place a masonry rectangle and fixed node. Every fixed node should lie on a visible bearing.
3. Call `add(kind,left,right,options)`. Kinds are post, sill, brace, girder, tie, deck and rail. The optional `section(kind,width,label)` helper supplies options with the usual joint and material. Set an explicit section area for hollow or compound sections. Use `offset` for eccentric attachments and section `extra` for a distributed load. Density, capacity, inertia, cost and stiffness come from `materials.js`. Keep section choices consistent with what the player sees. Add a group or a detail flag to the returned member if needed. A locked payload participates in contacts and loads but cannot be marked.
4. Spread `structure(data)` into the definition to retain only cloneable nodes, members and foundations. Supply `terrain` as ordered [x,y] vertices in metres, left to right, including submerged slopes. Use repeated x coordinates for cliffs. Set `water` to the collision-plane water elevation or `-Infinity` for dry land. The farm stream is in the distance. The reservoir detail flag supplies a visual spill height for the tank. The current river paintings and wet timber tint assume a 0 m waterline.
5. Set `camera: {y,width,height}` for the vertical centre and nominal world frame. The canvas excludes both edge bars and device safe areas. The default frame derives from nodes and masonry bounds. Update the roof and accessory allowance in `framing` in `camera.js` when adding a tall decorative feature. The four original environment keys are pine, farm, autumn and alpine. Pine uses its dedicated valley. The others share `landscape.js` for cached projected scenery and masonry, `weather` for animated details and `trim` for the roof, handrail, ladder and vessel. Use the same terrain for the collision plane and the visible bank. Keep ornament attached to a moving parent. Only simulated members participate in picking.
6. Choose the objective and validate it with the search runner. Add the site to the case table and the browser routes. Run the browser test with `CAPTURE=1` to refresh the previews from the game canvas. The campaign looks up `levels/<id>.webp`. Check both orientations before accepting any new frame.

Each navigation creates a fresh game document. A level contains no running world, callbacks or renderer handles. `experiment.js` owns a settled baseline, history and live clone. `progress.js` stores `faultLine.v1.<id>` locally, including the cheapest successful plan and the fewest successful marks independently. Saved plans include stage assignments and delays where applicable. Existing records derive their rating from the saved cost, retaining any higher star count already earned. Pine still reads and writes `faultBest`. Member IDs follow construction order, so revalidate stored plans if reordering a structure. Stored plans never run automatically.

## Constructing a cutaway

Start from `levels/willowbrook-manor.js`. Call `building(data, config)` with the usual site fields plus `conditions`, `expert` and optionally `sequential: true`. The helper supplies a flat dry lot and single-face camera picking. Override the terrain if needed and paint matching ground. Build from shared floor nodes. The manor shares a bearing with its conservatory. The factory has an open central bay, a hanging hoist and interrupted service platforms. Meridian uses a timber frame, cantilevered balconies and two independently supported neighbouring frames. These choices change the available load paths.

- Use `steel(width, area, name, joint)` for hollow steel. Width controls the contact envelope. Area gives the actual steel cross section across both faces. No site changes the common material, joint, collision or integration constants.
- Set a member's `group` and, where access is prohibited, `locked` to the explanation shown on inspection. A locked part still loads its neighbours, sustains damage, breaks and collides. Call `protect(data, group, reason)` after assembling a group to mark all its parts for impact tracking and restricted access. Add a matching preservation condition to score it.
- `prop(data, tag, x, y, length, width, mass, options)` creates a freely moving collision capsule with private nodes. Supply mass in tonnes. Its section area follows from density and length. Use `options.material`, `group`, `name` and a pair of shared `nodes` with a vertical `offset` for compound bodies. Ironworks couples a four-tonne machine bed to a two-tonne upper housing with bolted joints. Add the housing immediately after the base and mark it `machinePart` so the renderer splits its artwork across the two bodies. Freestanding items use the same friction and inelastic contact solver as the frame.
- Tag horizontal ceiling beams with `room: {name, height}`. Add new room details in `architecture.js` under `room` or `fittings`. Give roof panels, platforms and balconies the matching member flags. Add a drawing in `item` for each new prop tag. Keep furnishings with significant mass separate from the painted room. A desk, bathtub or rooftop tank can slide and tumble. Small fittings, curtains and books travel with their room.
- `bake` caches local canvas artwork per member. Each frame `place` translates and rotates it with the body. Removed parts have no artwork. Room backing tears as the lintel moves relative to the sill, preserving intact rooms in free fall. Align the spans and x centres of stacked rooms so the lower beam can be found. The tear is a visual approximation without collision mass. Detailed backgrounds use `places.js` with the keys `manor`, `works` and `city`. Register a new environment in `landscape` and add subtle motion in `weather`. Keep fixed scenery outside the active demolition plane.

## Combining physical conditions

`objective.js` compiles `conditions` once per run. Each rule has a human-readable `label` and selects bodies by `id`, `group` or `groups`. Without a selector it considers the whole world. Optional `minMass` filters by individual body mass. Empty selections are configuration errors. Put the main demolition or height rule first for the progress bar. All rules must pass. A precision demolition pairs a named demolition target with one or more preserved groups.

| Type | Measurement |
| --- | --- |
| `demolition` | Require `percent` of the group's original length below an absolute `elevation`, down by `drop`, or displaced by at least `displacement`. Count directly removed parts and clip tilted centre lines proportionally. |
| `height` | The highest point of any remaining capsule in the group must be at or below `elevation`. Meridian includes balconies and the tank. The progress bar measures the reduction towards the requested height. The checklist reports metres. |
| `preserve` | Reject removal, a broken joint, optional end `damage` or a peak normal contact impulse at least `impact`. A shift beyond `limit` metres or tilt beyond `rotation` radians must persist for 30 ticks. Use `name` to identify the damaged asset. |
| `contain` | Check the full rotated capsule against `left` and `right` every step. Latch the first crossing even if the piece rolls back. Meridian checks the block and contents weighing at least 0.25 t between −14.6 and +14.6 m. |
| `clearance` | At decision time, no selected surviving body envelope may overlap the open rectangle given by `left`, `right`, `bottom`, `top`. |
| `delivery` | At decision time, every selected body must still exist with its entire envelope inside the closed rectangle. |

The conservatory tolerates 0.38 m translation and 0.13 rad rotation. Each machine tolerates 0.55 m and 0.22 rad, with a hard strike threshold of 6 in solver impulse units. Each neighbour tolerates 0.32 m and 0.15 rad. The peak is measured per contact after the last solver pass. Dust, leaves, painted surfaces and chips are never in the body list. Zone checks use axis-aligned bounds around rotated capsules, so corner tests are conservative.

Protection and containment start immediately. Adjudication waits until at least 3.5 seconds after the last nonempty stage and one continuous second of quiet. New fractures, active ends above 101.5% utilization or significant motion reset the quiet interval. Motion uses centre speed plus angular speed times half-length. The limit is 0.62 m/s for bodies above 0.12 t and 0.12 m/s for protected bodies. Unresolved movement after 12 seconds from the last cut fails the attempt. The checklist records the decision while the simulation continues. This is a finite observation window. Very late changes after the decision cannot revoke a result. The four original sites retain their immediate threshold scoring.

## Original objectives and diagnostic conventions

- `objective.kinds` selects member kinds. A named `group` takes precedence. The default is railway deck and rail. Set level `drop` for a relative drop from each original centre or `objective.elevation` for an absolute plane. The dashed planning line is a guide at the specified elevation or the deck threshold. Rails start 0.55 m above the deck and have their own relative threshold.
- Length is clipped at the plane, so half of a tilted segment can count. Explicitly removed members count fully. Remaining elevated percentage is 100 minus progress. Cedar scores only the road group. Roof panels ride the structural upper chord and have no independent cuts.
- A numeric `objective.target` names a rigid member. Progress measures its centre's descent toward `elevation`. Set `goal: 100` to require arrival. Mill Creek uses a 6 m capsule with an offset saddle, 9 cubic metres of timber and 36 tonnes of additional distributed water load. Its staves, bands, roof and spray are visual. Water does not drain or slosh, and the capsule can roll more easily than a square side elevation suggests.
- To score a displaced group, set `objective.displacement` in metres. This counts the length of members whose centres moved at least that distance, including cuts. Optional `preserve: {group,limit}` requires the protected group to remain present and within the limit at the moment of success. The first successful step latches the result.
- In Stress, blue indicates tension and orange compression. Combined normal load or shear controls member colour, fading to red near capacity. Pink rings identify end connections at 80% or above. Hover or long-press for axial and bending demand at the governing end, peak shear and connector demand across both ends, overall utilization and the largest contributing mode. The peaks may occur at opposite ends. Damage still uses the original combined demand at each individual end.

## Calibration

From the repository root, run `node tests/fault-line-search.mjs 2` for the member catalogue and a 30-second intact simulation. With plans, each argument starts from a fresh copy of the settled structure. Commas separate marks, vertical bars start a new stage, and slashes supply the two delays in seconds. Quote the sequence to keep the shell from interpreting the bars.

```sh
node tests/fault-line-search.mjs 2 0 0,9 9,12
node tests/fault-line-search.mjs 6 '1,6,11,16' '1,6|11|16/1/0.5'
STEPS=3600 node tests/fault-line-search.mjs 7 '50,51,53,55,57'
```

The runner reports cost, stars, peak progress, decision time, feedback, failures and peak utilization among the remaining members at the final tick. Use the decision and checklist for scoring. A transient peak can be misleading. The default candidate run ends on a decision or at the step limit. `STEPS` continues integrating after a decision.

1. Establish stability before trying cuts. Test 3,600 ticks after the normal gravity ramp. Require visible bearings, no failures, no growth in end damage, utilization below capacity and less than 1 cm of frame drift. The loose contents test allows 3 cm of contact creep. Initial seating of the heavier loads can accumulate a small damage fraction under 0.004. Inspect any growth before changing a threshold.
2. Try single cuts, pairs, loss of whole storeys, and independent or simultaneous releases. When a plan wins, substitute cheaper members, remove redundant cuts and vary the delays. Keep the solver identical. Change geometry or the measurable objective if the result depends on a fragile numerical accident.
3. Verify distinct successful plans and an instructive failure. The estate has a $565 five-cut win. A $440 plan demolishes 99% and loses the conservatory. At Ironworks the same $800 plan destroys the press all at once and saves it when staged. At Meridian both $1,960 and $2,100 simultaneous plans work. A staged $1,400 plan also works. A $560 collapse drops below 6 m and still fails containment.
4. Set a standard threshold that admits an approachable plan and an expert threshold tied to a cheaper verified result. The four existing targets remain unchanged. The tower has the tightest price spread. Testing individual and paired cuts followed by 405 cheaper multi-cut candidates found no improvement on $640. The table reports the lowest successful costs found in these trials. No mathematical optimum is claimed.
5. Record the winning plans in `tests/fault-line-campaign.test.js` and `tests/fault-line-objectives.test.js`. Add a browser route and a failure case to `tests/fault-line-campaign.cjs`. Recheck replay determinism, failed-attempt persistence, phone picking and actual collapse footage.

## Load paths

- Each simulated rigid member represents a matched pair of front and rear members in a vertical plane. Sleepers and fasteners travel with the parent member. The rails have their own mass, joints and collision geometry. Visible masonry forms fixed terrain and anchor points.
- `materials.js` defines cross sections, density, axial and rotational stiffness, tension, shear, bending and connector limits. Longer slender members have a lower Euler-style compressive capacity. The brace coefficient represents less favorable end restraint.
- `connections.js` solves coincident ends around a massless pin. Each end applies its own impulse using its anchor position, inertia and compliance. At a free node the reactions sum to zero. Ground bearings react against the masonry. Bolted and spliced ends transfer bending moments through rotational springs. Pins rotate freely.
- The inspector shows the end with the highest utilization. Axial load is signed in the solver and divided by tensile or compressive capacity. Bending is moment divided by bending capacity. The largest of combined axial and bending demand, shear demand and fastener demand controls failure. Ratios above 100% accumulate damage at a rate increasing with overload. A slipped or broken connection can leave the other end attached.
- `physics.js` integrates gravity and drag at 120 Hz, using ten iterations per step and the previous joint reactions as an initial guess. Gravity ramps up during initial settling. Planning keeps the resulting state untouched. Running or replaying clones this state, including its reactions, and applies the first stage before the first step. Render timing, camera and sound do not enter the solver.
- `collisions.js` sorts projected bounds and uses capsule end contacts with friction and predictive normal impulses. Overlaps that exist by construction, such as crossed braces mounted on opposite sides, are filtered until they separate. Impacts load the surviving joints. Five samples along a member approximate displaced water volume and resisting torque.
- `objective.js` clips each railway deck and rail centre line against a horizontal plane 6 m below its own original elevation. Removed members count fully. Rotated members count proportionally. The fraction uses original length, including both deck and rail length in the denominator. Reaching 65% saves the result without stopping the simulation.

## Scope and approximations

Distances and elapsed time use metres and seconds. Stiffnesses and capacities are tuned for play. Elastic deflection is concentrated at joints. Simulated failures release a member end, with cosmetic fracture details and chips. Midspan crack propagation, continuous beam curvature, out-of-plane torsion, masonry fracture and permanent steel yielding are outside this model. The solver limits extreme tip speeds. Dense piles can shift or interpenetrate slightly and hanging pieces may continue to swing. Buoyancy uses a flat surface. The flowing highlights, spray and ripples are visual effects. This model is unsuitable for engineering assessment.

## Rendering and assets

`render.js` uses an orthographic 3D camera, instanced bridge details and a batched valley. The local Three.js 0.160.1 module is the minified ES module from the npm distribution with its [MIT license](../games/fault-line/vendor/LICENSE.txt). See [sound credits](../games/fault-line/sounds/credits.txt) for the Minetest Game recordings, modifications and licenses.

The other six sites use a layered Canvas renderer with orthographic depth and painted lighting. Pine River uses Canvas when accelerated WebGL is unavailable. The fallback draws two cached renders of the same valley, including fixed masonry, and projects both faces of the moving bridge. Lighting on rotated hardware and shadows are approximations. The high-detail plate covers a 110 × 82 orthographic frame at 3080 × 2296. The extended portrait plate covers 110 × 228 at 1100 × 2280. Both are centered at (0, 12, 0) with camera elevation 0.21 radians. If terrain or masonry changes, regenerate both from the valley and trestle with an empty member list. For Pine River use `?render=cpu` or `?render=webgl` to inspect either renderer on a capable machine.

## Verification

Run `node --test tests/fault-line*.test.js` for isolated structural cases and full bridge experiments. With the arcade server running via `npm start`, `node tests/fault-line-browser.cjs` performs a touch demolition in both orientations, exercises desktop controls and plays every site at 1366 × 768 and 844 × 390. The script accepts the same `CHROMIUM` and `ARCADE_URL` settings as the rest of the arcade.

The browser suite checks the new views, delay adjustment, replay, successful and excessive demolition, saved results and the canvas transforms of rooms, roof sections and movable items. The campaign uses a controlled frame clock for reproducibility. For performance checks use a real frame clock and sample `requestAnimationFrame` during the collapse. Measure listener counts and garbage-collected heap separately across replays. Emulated phone viewports do not measure physical phone hardware.

### Performance observations

In cloud Chromium, a real-time 7.8-second sample from the start of one collapse per site averaged the following frame rates. The runs used three simultaneous marks at Willowbrook and Ironworks and fifteen at Meridian.

| Site | 1366 × 768 | 844 × 390 touch viewport |
| --- | ---: | ---: |
| Willowbrook | 58.7 fps | 59.6 fps |
| Ironworks | 59.5 fps | 59.6 fps |
| Meridian | 59.7 fps | 59.7 fps |

The browser reported 82 event listeners at the manor and 86 at the two staged sites, unchanged after five rapid replays per site. Used JavaScript heap after garbage collection ranged from 5.0 to 6.2 MB across the samples. That figure excludes canvas backing stores and graphics memory. These are short cloud-browser observations, with no long-session or physical-device guarantee.

<details>
<summary>Reproduce a successful attempt and compare alternative cuts (spoilers)</summary>

Count towers from the left and storeys from the ground. Cut the two main posts of the second storey of tower two, and the two main posts of the third storey of tower four. Cut the two short vertical truss members directly above the left and right edges of tower five, between the lower chord and the deck. The six marks cost $1,210. Watch the track continue downward after its first joints release. The recorded browser run passes 65% and reaches 67%.

For comparison, try removing one lowest post of tower three. Watch the opposing diagonal in stress view for several seconds. Then remove both lowest posts and compare the pattern of joint failures.

</details>
