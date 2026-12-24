# FAULT LINE · Four demolition sites

Open `games/fault-line/?levels` to choose a site, or use **Levels** above the scene. The original URL still starts at Pine River. Arrows move between sites. **Plan** restores the intact model and retains marks, **Clear** removes marks, **Replay** repeats a run and **Settings → Restart level** resets the view and plan. A successful run continues until you stop it. Spending more than the target still counts as completion.

| Site | Objective | Target | Screenshots |
| --- | --- | ---: | --- |
| Pine River Trestle | Drop 65% of the track by 6 m | $1,250 | [Intact](fault-line/1.webp) · [Collapse](fault-line/1-collapse.webp) |
| Mill Creek Water Tower | Lower the tank centre to 4.5 m or less | $700 | [Intact](fault-line/2.webp) · [Collapse](fault-line/2-collapse.webp) |
| Cedar Hollow Bridge | Bring 70% of the road below 4 m | $500 | [Intact](fault-line/3.webp) · [Collapse](fault-line/3-collapse.webp) |
| Granite Pass Viaduct | Drop 75% of the track by 10 m | $1,450 | [Intact](fault-line/4.webp) · [Collapse](fault-line/4-collapse.webp) |

[Campaign overview](fault-line/campaign.webp)

## Adding a site

1. Create a module in `games/fault-line/levels/` and register its named export `level` in `levels/index.js`. Use a unique permanent URL-safe `id`, a display `name`, a short `description`, numeric `difficulty`, `budget` and percentage `goal`. A direct link uses `?level=<id>`. The registry order controls numbering. The old `bridge.js` exports remain available for Pine River and the original structural tests.
2. Follow Cedar Hollow for a truss or Mill Creek for a tower. Call `builder()` from `construction.js`. Reuse the **same node object** for a shared bearing. Crossing two beams visually creates no connection. Use `footing(data,x,top,width,height)` to place a masonry rectangle and fixed node. Every fixed node should lie on a visible bearing.
3. Call `add(kind,left,right,options)`. Kinds are post, sill, brace, girder, tie, deck and rail. The optional `section(kind,width,label)` helper supplies options with the usual joint and material. Set an explicit section area for hollow or compound sections. Use `offset` for eccentric attachments and section `extra` for a distributed load. Density, capacity, inertia, cost and stiffness come from `materials.js`. Keep section choices consistent with what the player sees. Add a group or a detail flag to the returned member if needed. A locked payload participates in contacts and loads but cannot be marked.
4. Spread `structure(data)` into the definition to retain only cloneable nodes, members and foundations. Supply `terrain` as ordered [x,y] vertices in metres, left to right, including submerged slopes. Use repeated x coordinates for cliffs. Set `water` to the collision-plane water elevation or `-Infinity` for dry land. The farm stream is in the distance. The reservoir detail flag supplies a visual spill height for the tank. The current river paintings and wet timber tint assume a 0 m waterline.
5. Set `camera: {y,width,height}` for the vertical centre and nominal world frame. The camera reserves space for controls. The environment keys are pine, farm, autumn and alpine. Pine uses its dedicated valley. The others share `landscape.js` for cached projected scenery and masonry, `weather` for animated details and `trim` for the roof, handrail, ladder and vessel. Use the same terrain for the collision plane and the visible bank. Keep ornament attached to a moving parent. Only simulated members participate in picking.
6. Choose the objective and validate it with the search runner. Add the site to the case table and the browser routes. Run the browser test with `CAPTURE=1` to refresh the previews from the game canvas. The campaign looks up `levels/<id>.webp`. Check both orientations before accepting any new frame.

Each navigation creates a fresh game document. A level contains no running world, callbacks or renderer handles. `experiment.js` owns a settled baseline, history and live clone. `progress.js` stores `faultLine.v1.<id>` locally, including the cheapest successful plan and the fewest successful marks independently. Pine still reads and writes `faultBest`. Member IDs follow construction order, so revalidate stored plans if reordering a structure. Stored plans never run automatically.

## Objective and diagnostic conventions

- `objective.kinds` selects member kinds. A named `group` takes precedence. The default is railway deck and rail. Set level `drop` for a relative drop from each original centre or `objective.elevation` for an absolute plane. The dashed planning line is a guide at the specified elevation or the deck threshold. Rails start 0.55 m above the deck and have their own relative threshold.
- Length is clipped at the plane, so half of a tilted segment can count. Explicitly removed members count fully. Remaining elevated percentage is 100 minus progress. Cedar scores only the road group. Roof panels ride the structural upper chord and have no independent cuts.
- A numeric `objective.target` names a rigid member. Progress measures its centre's descent toward `elevation`. Set `goal: 100` to require arrival. Mill Creek uses a 6 m capsule with an offset saddle, 9 cubic metres of timber and 36 tonnes of additional distributed water load. Its staves, bands, roof and spray are visual. Water does not drain or slosh, and the capsule can roll more easily than a square side elevation suggests.
- To score a displaced group, set `objective.displacement` in metres. This counts the length of members whose centres moved at least that distance, including cuts. Optional `preserve: {group,limit}` requires the protected group to remain present and within the limit at the moment of success. The first successful step latches the result.
- In Stress, blue indicates tension and orange compression. Combined normal load or shear controls member colour, fading to red near capacity. Pink rings identify end connections at 80% or above. Hover or long-press for axial and bending demand at the governing end, peak shear and connector demand across both ends, overall utilization and the largest contributing mode. The peaks may occur at opposite ends. Damage still uses the original combined demand at each individual end.

## Calibration

Run `node tests/fault-line-search.mjs 2` for the member catalogue and a 30-second intact check. Supply space-separated candidate sets, for example `node tests/fault-line-search.mjs 2 0 0,9 9,12`. Each starts from the same settled snapshot. Output lists site, cuts, cost, peak progress, failures and final maximum utilization. Set `STEPS=3600` for 30-second trials. Inspect delayed overloads as well as rapid collapse.

Check intact drift, joint damage and bearing support first. Test single cuts, paired load paths, isolated partial failures and a full collapse. If unstable, revisit spans, bracing, post sections, footing positions and connections before choosing a budget. Find multiple plans, leave some price margin, and verify the winning cuts with touch input. The fixtures in `tests/fault-line-campaign.test.js` document achievable results, not global optima.

## Load paths

- Each simulated rigid member represents a matched pair of front and rear members in a vertical plane. Sleepers and fasteners travel with the parent member. The rails have their own mass, joints and collision geometry. Visible masonry forms fixed terrain and anchor points.
- `materials.js` defines cross sections, density, axial and rotational stiffness, tension, shear, bending and connector limits. Longer slender members have a lower Euler-style compressive capacity. The brace coefficient represents less favorable end restraint.
- `connections.js` solves coincident ends around a massless pin. Each end applies its own impulse using its anchor position, inertia and compliance. At a free node the reactions sum to zero. Ground bearings react against the masonry. Bolted and spliced ends transfer bending moments through rotational springs. Pins rotate freely.
- The inspector shows the end with the highest utilization. Axial load is signed in the solver and divided by tensile or compressive capacity. Bending is moment divided by bending capacity. The largest of combined axial and bending demand, shear demand and fastener demand controls failure. Ratios above 100% accumulate damage at a rate increasing with overload. A slipped or broken connection can leave the other end attached.
- `physics.js` integrates gravity and drag at 120 Hz, using ten iterations per step and the previous joint reactions as an initial guess. Gravity ramps up during initial settling. Planning keeps the resulting state untouched. Running or replaying clones this state, including its reactions, and removes all marked members before the first step. Render timing, camera and sound do not enter the solver.
- `collisions.js` sorts projected bounds and uses capsule end contacts with friction and predictive normal impulses. Overlaps that exist by construction, such as crossed braces mounted on opposite sides, are filtered until they separate. Impacts load the surviving joints. Five samples along a member approximate displaced water volume and resisting torque.
- `objective.js` clips each railway deck and rail centre line against a horizontal plane 6 m below its own original elevation. Removed members count fully. Rotated members count proportionally. The fraction uses original length, including both deck and rail length in the denominator. Reaching 65% saves the result without stopping the simulation.

## Scope and approximations

Distances and elapsed time use metres and seconds. Stiffnesses and capacities are tuned for play. Elastic deflection is concentrated at joints. Simulated failures release a member end, with cosmetic fracture details and chips. Midspan crack propagation, continuous beam curvature, out-of-plane torsion, masonry fracture and permanent steel yielding are outside this model. The solver limits extreme tip speeds. Dense piles can shift or interpenetrate slightly and hanging pieces may continue to swing. Buoyancy uses a flat surface. The flowing highlights, spray and ripples are visual effects. This model is unsuitable for engineering assessment.

## Rendering and assets

`render.js` uses an orthographic 3D camera, instanced bridge details and a batched valley. The local Three.js 0.160.1 module is the minified ES module from the npm distribution with its [MIT license](../games/fault-line/vendor/LICENSE.txt). See [sound credits](../games/fault-line/sounds/credits.txt) for the Minetest Game recordings, modifications and licenses.

The three new sites use the layered Canvas renderer on all devices, with orthographic depth and painted lighting. Pine River uses Canvas when accelerated WebGL is unavailable. The fallback draws two cached renders of the same valley, including fixed masonry, and projects both faces of the moving bridge. Lighting on rotated hardware and shadows are approximations. The high-detail plate covers a 110 × 82 orthographic frame at 3080 × 2296. The extended portrait plate covers 110 × 228 at 1100 × 2280. Both are centered at (0, 12, 0) with camera elevation 0.21 radians. If terrain or masonry changes, regenerate both from the valley and trestle with an empty member list. For Pine River use `?render=cpu` or `?render=webgl` to inspect either renderer on a capable machine.

## Verification

Run `node --test tests/fault-line*.test.js` for isolated structural cases and full bridge experiments. With the arcade server running, `node tests/fault-line-browser.cjs` performs a touch demolition in both orientations, exercises desktop controls and plays every site at 1366 × 768 and 844 × 390. The script accepts the same `CHROMIUM` and `ARCADE_URL` settings as the rest of the arcade.

<details>
<summary>Reproduce a successful attempt and compare alternative cuts (spoilers)</summary>

Count towers from the left and storeys from the ground. Cut the two main posts of the second storey of tower two, and the two main posts of the third storey of tower four. Cut the two short vertical truss members directly above the left and right edges of tower five, between the lower chord and the deck. The six marks cost $1,210. Watch the track continue downward after its first joints release. The recorded browser run passes 65% and reaches 67%.

For comparison, try removing one lowest post of tower three. Watch the opposing diagonal in stress view for several seconds. Then remove both lowest posts and compare the pattern of joint failures.

</details>
