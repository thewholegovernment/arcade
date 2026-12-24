import * as THREE from './vendor/three.module.js'

// All distance is in bridge coordinates. One static batch per shading /
// shadow treatment keeps the terrain and forest cost independent of zoom.
const tau = Math.PI * 2
const clamp = (x) => Math.max(0, Math.min(1, x))
const mix = (a, b, t) => a + (b - a) * t
const slope = Math.tan(0.21)
const colors = new Map()
function color(hex) {
  if (typeof hex !== 'string') return hex
  if (!colors.has(hex)) colors.set(hex, new THREE.Color(hex))
  return colors.get(hex)
}
const tint = (hex, t) => color(hex).clone().multiplyScalar(t)
const blend = (a, b, t) => color(a).clone().lerp(color(b), clamp(t))
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
function batch(scene) {
  const pos = [],
    shade = []
  function tri(a, b, c, x, y = x, z = x) {
    for (const v of [a, b, c]) {
      // Fold the far foreground down in very tall windows. This preserves
      // the orthographic silhouette without pushing scenery behind the lens.
      const excess = Math.max(0, v[2] - 110) * 0.906
      pos.push(v[0], v[1] - excess * slope, v[2] - excess)
    }
    for (const s of [x, y, z]) {
      const pixel = color(s)
      shade.push(pixel.r, pixel.g, pixel.b)
    }
  }
  function quad(a, b, c, d, x, y = x, z = x, w = x) {
    tri(a, b, c, x, y, z)
    tri(c, d, a, z, w, x)
  }
  function build(receive = 0, cast = false) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3))
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    )
    mesh.castShadow = cast
    scene.add(mesh)
    if (receive) {
      geometry.computeVertexNormals()
      const catcher = new THREE.Mesh(
        geometry,
        new THREE.ShadowMaterial({
          side: THREE.DoubleSide,
          opacity: receive,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      )
      catcher.material.forceSinglePass = true
      catcher.receiveShadow = true
      catcher.renderOrder = 1
      scene.add(catcher)
    }
    pos.length = shade.length = 0
    return mesh
  }
  return { tri, quad, build }
}

// A stack of distant mountain silhouettes on parallel planes. Each prominent
// ridge has a lit and shaded flank and a snow line broken by exposed spurs.
function skyline(scene) {
  const r = random(2090)
  const { tri, quad, build } = batch(scene)
  const pt = (x, y, z) => [x, y + z * slope, z]
  function band(z, low, high, a, b) {
    quad(pt(-180, low, z), pt(180, low, z), pt(180, high, z), pt(-180, high, z), a, a, b, b)
  }
  const haze = '#ffefcd'
  band(-289, -160, 24, haze, haze)
  band(-289, 24, 41, haze, '#74c9f1')
  band(-289, 41, 140, '#74c9f1', '#4288c3')
  function ridge(p, z, top, low, base = 10, fade = 10) {
    const shade = (y) => blend(low, top, (y - base) / fade)
    for (let i = 1; i < p.length; i++) {
      const [a, b] = p[i - 1],
        [x, y] = p[i]
      quad(
        pt(a, b, z),
        pt(x, y, z),
        pt(x, base - 1, z),
        pt(a, base - 1, z),
        shade(b),
        shade(y),
        low,
        low,
      )
    }
  }
  ridge(
    Array.from({ length: 67 }, (_, i) => [-165 + i * 5, 26 + r() * 7]),
    -239,
    '#bfd9e5',
    '#f0eddb',
    20,
    13,
  )
  const peaks = [
    [-98, 34, 27],
    [-69, 36, 28],
    [-42, 35, 25],
    [-12, 30, 17],
    [46, 34, 26],
    [73, 40, 28],
    [99, 30, 25],
    [31, 31, 19],
    [-26, 34.7, 24],
    [8, 37, 23],
  ]
  peaks.forEach(([cx, top, width], j) => {
    let layer = 0
    function face(a, b, c, ...ink) {
      // The artwork is planar. Small, projection-neutral offsets keep
      // intersecting flakes of snow from fighting on a 16-bit depth buffer.
      const distance = 0.021 * ++layer
      const plane = (v) => [v[0], v[1] + distance * slope, v[2] + distance]
      tri(plane(a), plane(b), plane(c), ...ink)
    }
    const z = -228 + j * 5,
      foot = top - width * 0.75
    const apex = pt(cx, top, z)
    const lean = (r() - 0.5) * 0.66,
      skirt = 0.8 + r() * 0.32
    const front = (dx, dy) => pt(cx + (dx + lean * dy) * width, top - dy * (top - foot) * skirt, z)
    const toe = front(0.13, 1)
    for (const side of [-1, 1]) {
      const sun = side === -1
      const crag = (u, v) => front(side * u * (0.83 + r() * 0.28), v)
      const edge = sun ? '#92beda' : '#739cc2',
        air = '#d6e9e0'
      const rock = sun ? '#709bb6' : '#527caa'
      const snow = sun ? '#fff9e8' : '#d0e6f5'
      const seam = front(0.025, 0.13)
      const outer = [
        apex,
        crag(0.119, 0.147),
        crag(0.222, 0.235),
        crag(0.32, 0.252 + r() * 0.09),
        crag(0.5, 0.478),
        crag(0.63, 0.55),
        crag(0.78, 0.82),
        crag(1, 1),
      ]
      const colorAt = (i, col) => blend(col, air, Math.pow(i / 7, 1.55))
      for (let i = 1; i < outer.length; i++) {
        const tone = tint(i % 2 ? edge : rock, 0.94 + r() * 0.1)
        face(toe, outer[i - 1], outer[i], air, colorAt(i - 1, tone), colorAt(i, tone))
      }
      const shoulder = front(side * (0.11 + r() * 0.05), 0.236 + r() * 0.08)
      // Set snow and ridgelines slightly forward of each broad flank.
      const near = (a) => [a[0], a[1], a[2] + 0.16]
      face(near(shoulder), near(outer[2]), near(outer[3]), snow)
      face(near(shoulder), near(outer[3]), near(front(side * 0.33, 0.47)), snow)
      face(near(apex), near(outer[1]), near(shoulder), snow)
      face(near(outer[1]), near(outer[2]), near(shoulder), snow)
      face(near(apex), near(shoulder), near(seam), snow)
      face(near(seam), near(shoulder), near(front(side * 0.04, 0.39)), snow)
      const ridge = (a) => [a[0], a[1], a[2] + 0.25]
      face(
        ridge(front(side * 0.076, 0.1)),
        ridge(shoulder),
        ridge(front(side * 0.34, 0.48)),
        blend(snow, rock, 0.73),
      )
      face(ridge(seam), ridge(front(0.03, 0.22)), ridge(front(0.035, 0.45)), snow)
      face(
        ridge(front(side * 0.21, 0.25)),
        ridge(front(side * 0.19, 0.29)),
        ridge(front(side * 0.26, 0.41)),
        blend(snow, rock, 0.19),
      )
      if (r() < 0.47)
        face(
          ridge(front(side * 0.05, 0.19)),
          ridge(front(side * 0.086, 0.18)),
          ridge(front(side * 0.092, 0.27)),
          blend(snow, rock, 0.48),
        )
      const e = front(side * 0.51, 0.86)
      face(
        near(shoulder),
        near(front(side * 0.31, 0.488)),
        near(e),
        edge,
        rock,
        blend(edge, air, 0.8),
      )
      face(
        near(shoulder),
        near(front(side * 0.19, 0.64)),
        near(e),
        rock,
        blend(rock, air, 0.42),
        blend(rock, air, 0.75),
      )
      face(
        near(outer[3]),
        near(front(side * 0.36, 0.46)),
        near(front(side * 0.68, 0.74)),
        rock,
        edge,
        blend(edge, air, 0.62),
      )
    }
  })
  for (let layer = 0; layer < 3; layer++) {
    const nodes = []
    const z = -145 + layer * 20
    const near = ['#83b4cc', '#68a2b9', '#468fa5'][layer]
    const far = ['#f5e8d3', '#bddbdc', '#c0ddd4'][layer]
    const top = [22, 18, 14.5][layer]
    for (let i = -32; i <= 32; i++) {
      const x = i * 5
      nodes.push([
        x,
        top +
          Math.sin(i * 0.54 + layer * 1.91) * 2.8 +
          r() * 1.9 +
          Math.min(5, Math.abs(x - 4) * 0.095),
      ])
    }
    const base = top - 9
    ridge(nodes, z, near, far, base, 11)
    for (let i = 1; i < nodes.length; i++) {
      const [x0, y0] = nodes[i - 1],
        [x1, y1] = nodes[i]
      if (Math.abs(x0) > 80) continue
      const step = layer === 2 ? 0.21 : 0.31
      for (let k = 0; k < 1; k += step * 0.2) {
        const x = mix(x0, x1, k),
          y = mix(y0, y1, k) - r() * 0.3
        const h = 0.12 + r() * (0.33 + layer * 0.24)
        const c = blend(far, near, (y - base) / 11)
        tri(
          pt(x - h * 0.32, y - 0.18, z + 0.05),
          pt(x, y + h, z + 0.05),
          pt(x + h * 0.32, y - 0.18, z + 0.05),
          c,
        )
      }
    }
  }
  build().renderOrder = 6

  for (const [x, y, w] of [
    [-49, 37, 13],
    [-20, 32, 15],
    [-6, 37, 14],
    [24, 34, 17],
    [50, 38, 23],
    [72, 33, 18],
    [-27, 48, 29],
    [18, 44, 15],
    [40, 55, 38],
    [-35, 69, 44],
    [12, 64, 24],
    [25, 81, 39],
    [-22, 101, 24],
  ]) {
    const z = -271
    const top = '#fffcf0',
      bottom = '#fff5df'
    const height = 0.5 + r() * 0.68,
      reflect = r() > 0.5 ? 1 : -1
    const p = (dx, dy) => pt(x + dx * w * reflect, y + dy * w * height, z)
    const border = [
      [-0.55, 0],
      [-0.41, 0.025],
      [-0.22, 0.033],
      [-0.16, 0.068],
      [-0.08, 0.074],
      [-0.01, 0.16],
      [0.09, 0.183],
      [0.15, 0.158],
      [0.18, 0.093],
      [0.3, 0.088],
      [0.36, 0.04],
      [0.5, 0.013],
      [0.55, 0],
    ]
    for (const v of border) if (v[1]) v[1] *= 0.69 + 0.44 * r()
    for (let j = 1; j < border.length; j++)
      tri(p(0, 0), p(...border[j - 1]), p(...border[j]), bottom, top, top)
    quad(p(-0.52, -0.025), p(-0.14, -0.018), p(-0.09, -0.023), p(-0.36, -0.027), bottom)
  }
  const clouds = build()
  clouds.renderOrder = 5
  return (t) => (clouds.position.x = Math.sin(t * 0.019) * 4)
}
// This profile traces the water's edge through depth. Its middle section
// is the simulation plane, the outer rows open onto a winding valley.
const riverPath = [
  [-63, -5, 2],
  [-55, -4, 6],
  [-49, -12, 3],
  [-44, -8, 6],
  [-40, 1, 10],
  [-34, 8, 14],
  [-29, 12, 17],
  [-22, 8, 18],
  [-16, 2, 15],
  [-11, -2, 12],
  [-7, -1, 13],
  [-4, 0, 14],
  [-2, 1.3, 14],
  [0, 2.5, 13.5],
  [2, 3, 14],
  [5, 3.4, 15],
  [9, 2, 17],
  [15, 1, 18],
  [21, -2, 20],
  [29, -5, 21],
  [37, -6, 20],
  [46, -5, 23],
  [54, -1, 24],
  [62, 2, 26],
  [74, 4, 25],
  [86, 5, 22],
  [100, 3, 23],
  [125, -1, 23],
  [156, -5, 25],
  [194, 4, 29],
  [222, 5, 24],
  [243, 3, 23],
  [269, -2, 25],
  [282, -2, 24],
  [310, -5, 24],
  [336, -4, 26],
  [365, 2, 28],
  [395, 6, 27],
  [444, 6, 28],
  [486, 0, 31],
  [552, -3, 28],
  [667, 1, 26],
]
function shore(z, s) {
  for (let i = 1; i < riverPath.length; i++) {
    const [z1, x1, w1] = riverPath[i]
    if (z > z1 && i < riverPath.length - 1) continue
    const [z0, x0, w0] = riverPath[i - 1]
    return mix(x0 + s * w0, x1 + s * w1, clamp((z - z0) / (z1 - z0)))
  }
}
const mist = (c, z) => blend(c, '#b6dbd4', clamp((-z - 5) / 61) ** 0.88 * 0.92)
function land(scene, level, r) {
  const ground = batch(scene)
  const slopes = []
  for (const side of [-1, 1]) {
    const profile = level.terrain.filter(([x, y]) => side * x > 0 && y >= 0)
    if (side === -1) profile.reverse()
    // Additional cuts along the high bank break up the cliffs into facets.
    const last = profile.pop()
    profile.push(
      [side * 41, 25],
      [side * 45, 25],
      [side * 50, 25],
      [side * 57, 25],
      [side * 66, 25],
      last,
    )
    const bank = profile[0][0]
    const rows = []
    for (const [z] of riverPath) {
      const fade = clamp((Math.abs(z) - 1) / 8)
      const row = profile.map(([x, y]) => {
        const d = side * (x - bank)
        const end = clamp((d - 3) / 25)
        let px =
          shore(z, side) +
          side * (d * (1 + Math.min(1, Math.abs(z) / 26) * 0.34) + fade * end * (r() - 0.5) * 3.5)
        let py
        if (z === 0 || (Math.abs(z) <= 2 && d > 20)) {
          px = x
          py = y
        } else {
          const h =
            z < 0 ? Math.max(0.11, Math.exp(z * 0.058)) : Math.max(0.37, Math.exp(-z * 0.048))
          py = y * h + fade * clamp(d / 4) * (r() - 0.45) * (y >= 20 ? 3 : 1.8)
          if (y >= 20) py += Math.max(0, d - 28) * fade * 0.15
          if (z < 0 && y === 25 && d > 24) py = mix(py, 24.5, clamp((z + 17) / 11))
          if (z < -18) py += (2.1 * Math.cos(d * 0.18 + z * 0.198) + 2.3) * clamp(d / 18)
          if (z > 10) py += Math.sin(z * 0.16 + side * 2) * clamp(d / 10) * 2
        }
        return [px, py, z]
      })
      row.unshift([row[0][0] - side * 1.8, -1.55, z])
      if (rows.length) {
        const prev = rows.at(-1)
        for (let i = 1; i < row.length; i++) {
          const a = prev[i - 1],
            b = prev[i],
            c = row[i],
            d = row[i - 1]
          const dy = profile[i - 1][1] - (i === 1 ? -2 : profile[i - 2][1])
          const dx = i === 1 ? 2 : Math.abs(profile[i - 1][0] - profile[i - 2][0])
          const slope = dy / Math.max(0.1, dx)
          const high = Math.max(a[1], c[1])
          const grass = i >= 3 && (slope < 0.66 || (Math.abs(z) > 16 && r() < 0.58))
          let main
          if (grass) {
            main = blend('#7da95a', '#dab854', r() * 0.4)
            if (z < 0) main = blend(main, '#57927a', -z / 33)
          } else {
            main = blend('#746b6c', '#b5a08a', r())
            if (slope > 1.4) main = tint(main, 0.66)
            if (i < 4) main = blend(main, '#dbc9a2', 0.45)
          }
          const k = grass ? 0.9 + 0.22 * r() : 0.82 + 0.34 * r()
          const bottom = tint(main, k * (grass ? 0.95 : 0.71))
          const bright = tint(main, k * (grass ? 1.04 : 1.1))
          ground.tri(a, b, c, mist(bottom, a[2]), mist(bright, b[2]), mist(bright, z))
          const shade = tint(main, k * (0.83 + r() * 0.27))
          ground.tri(a, c, d, mist(shade, a[2]), mist(shade, z), mist(bottom, z))
          if (i > 1 && i < row.length - 1) {
            slopes.push({ a, b, c, d, grass, high })
          }
        }
      }
      rows.push(row)
    }
  }
  ground.build(0.22)
  return slopes
}

function river(scene, water, r) {
  // Use a soft shallow shelf, a deep turquoise thread, and the broken
  // reflection of the pale sky in the middle distance. A translucent
  // surface keeps beams visible just after they enter the river.
  const bottom = batch(scene),
    surface = batch(scene)
  const base = '#0c5972'
  bottom.quad([-120, -8, -70], [120, -8, -70], [120, -8, 110], [-120, -8, 110], base)
  bottom.quad([-120, -8, 110], [120, -8, 110], [120, -8, 670], [-120, -8, 670], base)
  bottom.build().renderOrder = 4
  let prev
  for (const [z] of riverPath) {
    const row = [-1.16, -0.99, -0.94, -0.83, -0.63, -0.29, 0.22, 0.59, 0.81, 0.94, 0.99, 1.16].map(
      (f) => {
        const x = shore(z, f)
        let c
        if (Math.abs(f) > 0.97) c = '#9ee6c1'
        else if (Math.abs(f) > 0.86) c = '#51bcab'
        else if (Math.abs(f) > 0.56) c = '#238e95'
        else c = '#34b7c4'
        const shade = blend('#d7f5eb', c, clamp((z + 46) / 49))
        return { p: [x, water, z], c: blend(shade, '#137c9c', 0.5 * clamp(z / 64)) }
      },
    )
    if (prev)
      for (let i = 1; i < row.length; i++) {
        const a = prev[i - 1],
          b = prev[i],
          c = row[i],
          d = row[i - 1]
        surface.quad(a.p, b.p, c.p, d.p, a.c, b.c, c.c, d.c)
      }
    prev = row
  }
  const mesh = surface.build(0.13)
  mesh.material.dispose()
  const noise = new Uint8Array(128 * 128)
  for (let i = 0; i < noise.length; i++) noise[i] = r() * 255
  const map = new THREE.DataTexture(noise, 128, 128, THREE.RedFormat)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.needsUpdate = true
  const material = new THREE.ShaderMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { stamp: { value: map }, time: { value: 0 } },
    vertexShader: `
      varying vec3 tint;
      varying vec2 coord;
      void main(){
        tint=color;
        coord=position.xz;
        coord.y-=position.y*4.69;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D stamp;
      uniform float time;
      varying vec2 coord;
      varying vec3 tint;
      void main(){
        vec2 uv=coord/128.;
        float wave=texture2D(stamp,uv*vec2(.6,1.3)-vec2(0.,time*.006)).r;
        float band=texture2D(stamp,uv*vec2(.19,.43)-vec2(time*.0006,time*.002)).r;
        float bright=texture2D(stamp,uv*vec2(.7,2.1)+vec2(.005*band,-time*.009)).r;
        vec3 water=tint*(.98+.21*(band-.5)+.09*(wave-.5));
        water+=.36*smoothstep(.76,.93,bright)*smoothstep(.39,.73,wave);
        gl_FragColor=vec4(water,.81);
        #include <colorspace_fragment>
      }`,
  })
  material.forceSinglePass = true
  mesh.material = material
  mesh.renderOrder = 0.5
  return (t) => (material.uniforms.time.value = t)
}
export function createValley(scene, level) {
  const rng = random(94)
  const cloud = skyline(scene)
  const terrain = land(scene, level, rng)
  const flow = river(scene, level.water, rng)
  const foam = wakes(scene, level)
  const foliage = forest(scene, terrain, rng)
  tracks(scene, level)
  const wind = drift(scene)
  return (t) => {
    cloud(t)
    flow(t)
    foliage(t)
    foam(t)
    wind(t)
  }
}

// Scatter detail on the actual triangular ground surface, using the slope
// toward the sun to light each polygon and darkening contact at the base.
function surfacePoint({ a, b, c, d }, u, v) {
  const p = u > v ? b : d
  return [0, 1, 2].map(
    (i) => a[i] * (1 - Math.max(u, v)) + p[i] * Math.abs(u - v) + c[i] * Math.min(u, v),
  )
}
function forest(scene, slopes, r) {
  const { tri, quad, build } = batch(scene)
  const near = batch(scene)
  const leaves = batch(scene)
  function pine([x, y, z], h, light = r()) {
    const w = h * (0.128 + r() * 0.11)
    const distant = z < -24
    const base = blend('#174f50', '#578b46', light)
    const green = mist(base, z)
    const trunk = mist('#553a29', z)
    if (distant || z >= 92) {
      // Far woods use two shaded silhouettes, keeping the skyline
      // angular without spending dozens of triangles on tiny trees.
      const peak = [x, y + h, z]
      const tip = [x, y + h * 0.74, z]
      const bottom = [x + w * 0.24, y - h * 0.1, z + w * 0.4]
      const dark = blend(tint(base, 0.52), '#b0dad3', clamp((-z - 5) / 65) ** 1.17 * 0.8)
      const highlight = blend(tint(base, 1.51), '#c9e4d4', clamp((-z - 5) / 65) ** 1.14 * 0.7)
      tri(tip, [x - w, y, z], bottom, highlight, highlight, green)
      tri(tip, bottom, [x + w, y, z], dark, green, dark)
      const mid = [x + w * 0.15, y + h * 0.27, z + w * 0.5]
      tri(peak, [x - w * 0.83, y + h * 0.32, z], mid, highlight, highlight, green)
      tri(peak, mid, [x + w * 0.83, y + h * 0.32, z], dark, green, dark)
      return
    }
    const n = 6
    const chain = z > 0 ? near : { tri, quad }
    chain.quad(
      [x - 0.13 * w, y - h * 0.09, z],
      [x + 0.12 * w, y - h * 0.09, z],
      [x + 0.08 * w, y + h * 0.55, z],
      [x - 0.1 * w, y + h * 0.55, z],
      trunk,
    )
    const angle = r() * tau
    for (let band = 0; band < 3; band++) {
      const peak = [x, y + h * (0.68 + band * 0.16), z]
      const points = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * tau + angle + band * 1.2
        const radius = w * (1 - band * 0.19) * (0.84 + r() * 0.38)
        points.push([
          x + Math.sin(a) * radius,
          y + h * (0.17 + r() * 0.113 + band * 0.166),
          z + Math.cos(a) * radius,
        ])
      }
      for (let i = 0; i < n; i++) {
        const a = points[i],
          b = points[(i + 1) % n]
        const lightness = (x - (a[0] + b[0]) * 0.5) / w
        const face = mist(tint(base, 0.77 + 0.75 * lightness + band * 0.19 + r() * 0.15), z)
        chain.tri(a, b, peak, face, face, mist(tint(face, 1.78), z))
        if (!band && a[2] + b[2] > 2 * z)
          chain.tri(a, b, [x, y + h * 0.16, z], mist(tint(base, 0.52), z))
      }
    }
  }
  function boulder([x, y, z], w, h, base, stone = true) {
    const n = stone ? 5 : 4
    const xy = [],
      top = []
    const angle = r() * tau,
      rx = (r() - 0.5) * 0.36
    const cap = [x + rx * w, y + h, z]
    for (let i = 0; i < n; i++) {
      const a = (i / n) * tau + angle
      const dx = w * Math.sin(a) * (0.73 + 0.38 * r()),
        dz = w * Math.cos(a) * (0.6 + 0.51 * r())
      xy.push([x + dx * (stone ? 0.94 : 0.78), y - h * (stone ? 1.34 : 0.72), z + dz])
      top.push([x + dx * 0.79 + rx * w, y + h * (0.53 + 0.37 * r()), z + dz * 0.76])
    }
    const shade = mist(tint(base, 0.35), z)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const sun = ((x * 2 - xy[i][0] - xy[j][0]) / w) * 0.21
      const bright = mist(tint(base, 0.8 + sun + r() * 0.36), z)
      if ((xy[i][2] + xy[j][2]) * 0.5 > z - w * 0.32) {
        near.quad(xy[i], xy[j], top[j], top[i], shade, shade, bright, bright)
        if (!stone) near.tri(xy[i], xy[j], [x, y - h, z], shade)
      }
      near.tri(cap, top[i], top[j], mist(tint(base, 1.41 + sun), z))
    }
  }
  function cluster(pos, size, stone) {
    const [x, y, z] = pos
    const base = stone ? blend('#756968', '#b9ab93', r()) : blend('#519245', '#cbbd43', r())
    boulder(pos, size, size * (0.6 + r() * 0.5), base, stone)
    for (let j = 0; j < 2; j++) {
      const off = (j === 1 ? -1 : 1) * (0.6 + 0.46 * r()) * size
      boulder(
        [x + off, y - size * 0.14, z + r() * 0.62 * size],
        size * (0.31 + r() * 0.43),
        size * (0.28 + r() * 0.34),
        tint(base, 0.77 + r() * 0.61),
        stone,
      )
    }
  }

  for (const cell of slopes) {
    const { a, b, grass, high } = cell
    const z = a[2]
    if (Math.abs(a[0]) > 65) continue
    if (z > 92) {
      if (z < 346 && Math.abs(a[0]) < 50 && a[1] > 0.04 && r() < 0.84) {
        const p = surfacePoint(cell, r(), r())
        pine(p, 4 + r() * 8)
      }
      continue
    }
    const far = z < -24
    const cliff = Math.abs(a[1] - b[1]) > 1.4
    if (far) {
      for (let j = 0; j < 5; j++) {
        const pos = surfacePoint(cell, r(), r())
        if (pos[1] > 0.4) pine(pos, 1 + r() * 2.85)
      }
      continue
    }
    if (Math.abs(z) <= 2 && Math.abs(b[0]) > 34) continue
    if (z < 0 && grass && high > 4 && r() < 0.62) {
      const count = 1 + Math.round(r() * 2)
      for (let i = 0; i < count; i++) {
        const p = surfacePoint(cell, r(), r())
        pine(p, 2 + r() * 4.6)
      }
    }
    if (grass && z >= 2) {
      const pos = surfacePoint(cell, r(), r())
      const x = Math.abs(pos[0]),
        y = pos[1] - slope * pos[2]
      const maxHeight = x < 40 ? Math.max(0, (x - 14) * 0.49 - y) : 10
      if (maxHeight > 3 && r() < 0.43) {
        const h = Math.min(maxHeight, 3 + r() * 6.5)
        if (y + h > -22) pine(pos, h)
      }
    }
    if (z >= -16 && high > 1.25 && z < 68 && r() < 0.65) {
      const pos = surfacePoint(cell, r(), r())
      const rock = !grass && cliff
      const size = rock ? 0.69 + 1.12 * r() : 0.33 + 0.57 * r()
      if (Math.abs(pos[2]) > 2.5) cluster(pos, size, rock || r() < 0.26)
    }
    if (z > -8 && grass && z < 63 && high > 0.85) {
      for (let j = 0; j < 4; j++) {
        const [x, y, z] = surfacePoint(cell, r(), r())
        const gold = blend('#f8dc62', '#849b33', r())
        for (let k = 0; k < 3; k++) {
          const u = x + r() * 0.59
          const h = 0.16 + r() * 0.31
          leaves.tri(
            [u - 0.09, y - 0.05, z],
            [u + 0.1, y - 0.05, z],
            [u + (r() - 0.44) * 0.35, y + h, z],
            gold,
          )
        }
      }
    }
  }
  for (const side of [-1, 1])
    for (let j = 0; j < 38; j++) {
      const z = r() * 78 - 18
      if (Math.abs(z) < 4) continue
      const x = shore(z, side) - side * r() * 1.45
      cluster([x, -0.07, z], 0.21 + Math.pow(r(), 1.8) * 1.33, true)
    }
  // Herbaceous clusters in the gaps beside the two track approaches.
  for (const cell of slopes) {
    const { a, b } = cell
    if (a[2] !== 2 || Math.abs(a[0]) < 38 || Math.abs(a[0]) > 51 || a[0] === b[0]) continue
    for (let j = 0; j < 2; j++) {
      const pos = surfacePoint(cell, 0.22 + r() * 0.66, 0.26 + r() * 0.5)
      cluster(pos, 0.43 + r() * 0.47, false)
      if (j === 0 && Math.abs(a[0]) > 40) pine(pos, 1.9 + 2.1 * r())
    }
  }
  // Evergreen stands behind the rail bed at each abutment.
  for (const side of [-1, 1]) {
    for (const [offset, z, h] of [
      [40, -5, 6.5],
      [43, -4.2, 9],
      [45, -5.8, 5],
      [47, -3.3, 6.8],
      [49, -8, 8],
      [52, -3.7, 9],
      [57, -6, 6],
      [54, -9, 9],
    ]) {
      const x = (offset + r() - 0.5) * side
      pine([x, 23.3, z], h * (0.86 + 0.5 * r()))
    }
  }
  for (const [x, h] of [
    [-53, 18],
    [-48.5, 14],
    [-44, 11],
    [43, 8],
    [47, 12],
    [51, 16],
    [54, 13],
  ]) {
    pine([x, 1.7, 88], h, 0.11 + r() * 0.22)
  }
  build()
  near.build(0, true)
  const brush = leaves.build()
  return (t) => (brush.position.x = Math.sin(t * 2.2) * 0.046)
}

function tracks(scene, level) {
  const { quad, build } = batch(scene)
  const end = level.span * 0.5
  for (const side of [-1, 1]) {
    function prism(a, b, y, z, h, w, front, top) {
      const p = a * side,
        q = b * side
      const za = z + w * 0.5,
        zb = z - w * 0.5
      const ya = y + h * 0.5,
        yb = y - h * 0.5
      quad([p, ya, za], [p, yb, za], [q, yb, za], [q, ya, za], front)
      quad([p, ya, zb], [p, ya, za], [q, ya, za], [q, ya, zb], top)
    }
    prism(end, 105, 25.095, 0, 0.23, 4.32, '#63544b', '#938475')
    for (let i = 0; i < 87; i++) {
      const dx = end + i * 0.63
      prism(
        dx + 0.07,
        dx + 0.37,
        25.36,
        0,
        0.2,
        3.65,
        i % 3 === 0 ? '#653923' : '#724127',
        i % 2 ? '#aa7045' : '#b77c47',
      )
    }
    for (const z of [-0.85, 0.85]) {
      prism(end, 100, 25.54, z, 0.16, 0.15, '#343b45', '#c2cccd')
      prism(end, 100, 25.62, z, 0.045, 0.185, '#707e84', '#c2cccd')
    }
  }
  build(0, true)
}
// Foam forms along the upstream face and splits into two narrow wakes.
function wakes(scene, level) {
  const { tri, quad, build } = batch(scene)
  const r = random(9)
  for (const { x, width, y, height } of level.foundations) {
    if (y - height / 2 > level.water) continue
    const c = '#b9f1e6'
    for (const s of [-1, 1]) {
      const bank = x + s * width * 0.5
      const point = (u, v) => [bank + u * s, level.water + 0.018, v]
      quad(
        point(-width * 0.5, 2.18),
        point(0.02, 2.18),
        point(0.35, 2.36),
        point(-width * 0.5, 2.52),
        c,
      )
      tri(point(0.02, 2.12), point(0.11, 2.32), point(0.42, 2.63), c)
      for (let i = 0; i < 10; i++) {
        const z = r() * 6 - 1.7,
          dx = 0.09 + r() * 0.52 + 0.07 * z
        tri(point(dx, z), point(dx + 0.17, z + 0.25), point(dx + 0.01, z + 0.34), c)
      }
      tri(point(-0.5, 3.08), point(0.56, 3.41), point(-0.34, 3.43), c)
    }
  }
  const foam = build()
  foam.renderOrder = 1.25
  foam.material.transparent = true
  foam.material.forceSinglePass = true
  foam.material.depthWrite = false
  return (t) => {
    foam.position.z = 0.16 * Math.sin(t * 2.4)
    foam.material.opacity = 0.61 + 0.14 * Math.sin(t * 3.5)
  }
}
// A handful of leaves catches the light on the banks. Keep movement
// behind the structural plane, independent of demolition and replay.
function drift(scene) {
  const { tri, build } = batch(scene)
  for (let i = 0; i < 14; i++) tri([0, 0, 0], [0, 0, 0], [0, 0, 0], i % 2 ? '#fff6bd' : '#f0bd59')
  const mesh = build()
  mesh.frustumCulled = false
  const position = mesh.geometry.attributes.position
  position.setUsage(THREE.DynamicDrawUsage)
  return (time) => {
    for (let i = 0; i < 14; i++) {
      const t = (time * 0.092 + i * 0.618) % 1
      const x =
        (i % 2 ? -1 : 1) * (16 + 22 * ((i * 0.21) % 1)) + t * 7 + Math.cos(21 * t + i * 3) * 0.8
      const y = (7 + (i % 6) * 2.1) * (1 - t) + Math.sin(14 * t - i) * 0.69
      const z = -5 - (i % 3) * 2.66
      const w = 0.164 * Math.sin(t * Math.PI)
      const k = 0.85 * Math.cos(t * 49) * w
      position.setXYZ(i * 3, x - w, y + k, z)
      position.setXYZ(i * 3 + 1, x + w, y - k, z)
      position.setXYZ(i * 3 + 2, x + 0.55 * k, y + w * 0.7, z)
    }
    position.needsUpdate = true
  }
}
