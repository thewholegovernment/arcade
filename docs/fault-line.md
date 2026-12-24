# FAULT LINE model notes

Pine River Trestle is a single 76 m crossing. Its 180 selectable members connect at 76 nodes. All six towers, the railway web and the end bearings come from `games/fault-line/bridge.js`. There is no demolition script. Each attempt changes the network and integrates the consequences.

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

Browsers without accelerated WebGL use Canvas. The fallback draws two cached renders of the same valley, including fixed masonry, and projects both faces of the moving bridge. Lighting on rotated hardware and shadows are approximations. The high-detail plate covers a 110 × 82 orthographic frame at 3080 × 2296. The extended portrait plate covers 110 × 228 at 1100 × 2280. Both are centered at (0, 12, 0) with camera elevation 0.21 radians. If terrain or masonry changes, regenerate both from the valley and trestle with an empty member list. Use `?render=cpu` or `?render=webgl` to inspect either renderer on a capable machine.

## Verification

Run `node --test tests/fault-line*.test.js` for isolated structural cases and full bridge experiments. With the arcade server running, `node tests/fault-line-browser.cjs` performs a touch demolition in both orientations and exercises desktop controls. The script accepts the same `CHROMIUM` and `ARCADE_URL` settings as the rest of the arcade.

<details>
<summary>Reproduce a successful attempt and compare alternative cuts (spoilers)</summary>

Count towers from the left and storeys from the ground. Cut the two main posts of the second storey of tower two, and the two main posts of the third storey of tower four. Cut the two short vertical truss members directly above the left and right edges of tower five, between the lower chord and the deck. The six marks cost $1,210. Watch the track continue downward after its first joints release. The recorded browser run passes 65% and reaches 67%.

For comparison, try removing one lowest post of tower three. Watch the opposing diagonal in stress view for several seconds. Then remove both lowest posts and compare the pattern of joint failures.

</details>
