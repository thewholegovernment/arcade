import * as T from './vendor/three.module.js'
import { tuning } from './materials.js'

// Cosmetic only. The structural members themselves never enter this pool.
export function particles(scene) {
  function batch(geometry, material, max) {
    const mesh = new T.InstancedMesh(geometry, material, max)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.renderOrder = 3
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return mesh
  }
  const cube = batch(new T.BoxGeometry(), new T.MeshLambertMaterial(), 480)
  const halo = batch(
    new T.RingGeometry(0.945, 1, 36),
    new T.MeshBasicMaterial({
      color: 0xe0ffff,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    42,
  )
  const mask = document.createElement('canvas')
  mask.width = mask.height = 64
  const c = mask.getContext('2d')
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#ffffff')
  g.addColorStop(0.48, '#ffffff86')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  const dust = batch(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(mask),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
    140,
  )
  const point = new T.Object3D(),
    color = new T.Color(),
    pool = []
  let lastImpact = -10,
    power = 0
  function emit(e) {
    const water = e.type === 'water',
      hit = e.type === 'ground' || e.type === 'hit'
    const t = e.tick * tuning.dt
    if (e.type === 'ground' && e.power > 1.7 && t - lastImpact > 0.35) {
      lastImpact = t
      power = e.power
    }
    let seed = (e.id + 1) * (e.tick + 55)
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    const n = Math.round((water ? 12 : 3) * e.power)
    for (let i = 0; i < n && pool.length < 600; i++) {
      const f = random()
      pool.push({
        mesh: cube,
        t,
        x: e.x,
        y: e.y,
        z: (random() - 0.3) * 3,
        vx: (random() - 0.5) * 5 * e.power,
        vy: (1 + 4 * f) * (water ? 1.6 : 1),
        vz: random() * 2,
        size: water ? 0.11 : 0.07,
        ratio: water ? 1 : 1.5 + random() * 4,
        life: 0.3 + 0.68 * random(),
        color: water
          ? i % 2
            ? 0xcdffff
            : 0x81dce8
          : e.material === 'steel'
            ? 0x798587
            : i % 2
              ? 0xf1bc75
              : 0x9d5628,
      })
    }
    if (water) {
      for (let i = 0; i < 2; i++)
        pool.push({
          mesh: halo,
          t: t + 0.15 * i,
          x: e.x,
          y: 0.15,
          z: 0,
          size: e.power * 0.98,
          life: 1.2,
        })
    }
    const puffs = hit ? 3 : 1
    for (let i = 0; i < puffs && pool.length < 630; i++)
      pool.push({
        mesh: dust,
        t,
        x: e.x + (random() - 0.5) * 1.2,
        y: e.y,
        z: 1.85,
        size: (hit ? 1.7 : 1.15) * e.power,
        life: 0.42 + random() * 0.5,
        color: water ? 0xddffff : 0xffdfbc,
      })
  }
  const batches = [cube, halo, dust]
  function draw(t) {
    for (const b of batches) b.count = 0
    for (let i = pool.length - 1; i >= 0; i--) {
      const p = pool[i],
        age = t - p.t,
        k = age / p.life,
        mesh = p.mesh
      if (k >= 1) {
        pool[i] = pool.at(-1)
        pool.pop()
        continue
      }
      if (k < 0 || mesh.count >= mesh.instanceMatrix.count) continue
      point.position.set(p.x, p.y, p.z)
      point.rotation.set(0, 0, 0)
      if (mesh === halo) {
        point.rotation.x = -Math.PI / 2
        point.scale.setScalar(p.size * (0.1 + Math.sqrt(k)))
        if (k > 0.82) continue
      } else {
        mesh.setColorAt(mesh.count, color.setHex(p.color))
        if (mesh === dust) {
          point.position.y += age * 1.1
          point.scale.setScalar(p.size * (0.24 + 3 * k) * (1 - k))
        } else {
          point.position.x += p.vx * age
          point.position.y += (p.vy - 9 * age) * age
          point.position.z += age * p.vz
          point.rotation.set(k * 4, k * 5, k * 12 + i)
          const s = p.size * (1 - k * k)
          point.scale.set(s * p.ratio, s, s)
        }
      }
      point.updateMatrix()
      mesh.setMatrixAt(mesh.count++, point.matrix)
    }
    for (const b of batches)
      if (b.count) {
        b.instanceMatrix.needsUpdate = true
        if (b.instanceColor) b.instanceColor.needsUpdate = true
      }
    const age = t - lastImpact
    return 0.036 * power * Math.sin(age * 79) * Math.max(0, 1 - age * 6)
  }
  function clear() {
    pool.length = 0
    lastImpact = -10
    power = 0
  }
  return { emit, draw, clear }
}
