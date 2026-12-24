import * as T from './vendor/three.module.js'
import { createTrestle } from './trestle.js'
import { createValley } from './valley.js'
import { viewpoint, framing } from './camera.js'
import { particles } from './particles.js'

function software() {
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) return true
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const name = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return /swiftshader|llvmpipe|software rasterizer|lavapipe/i.test(name)
}
export async function rendering(canvas, level) {
  const requested = new URLSearchParams(location.search).get('render')
  if (
    level.environment !== 'pine' ||
    requested === 'cpu' ||
    (requested !== 'webgl' && software())
  ) {
    const { cpuScene } = await import('./cpu.js')
    return cpuScene(canvas, level)
  }
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene()
  const sun = new T.DirectionalLight(0xfff1d5, 2.3)
  sun.position.set(-40, 65, 28)
  scene.add(new T.HemisphereLight(0xfff9e8, 0xc3adb0, 1.85), sun)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  const light = sun.shadow.camera
  light.left = light.bottom = -53
  light.right = light.top = 53
  light.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.035
  const view = viewpoint(canvas, framing(level))
  const valley = createValley(scene, level)
  const trestle = createTrestle(scene, level)
  const effects = particles(scene)
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches
  let frame = 0,
    envTime = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(2250000 / (w * h))))
    renderer.setSize(w, h, false)
    view.resize()
  }
  resize()
  addEventListener('resize', resize)
  let oldTick = -1
  function draw(state, dt, hover, dirty) {
    const { world, selected, stress, time } = state
    const moving = world.tick !== oldTick
    oldTick = world.tick
    const shake = effects.draw(time)
    const scale = view.update(dt, quiet ? 0 : shake)
    if (moving || dirty) trestle(world.bodies, selected, hover, stress, scale)
    if (!quiet) envTime += dt
    valley(envTime)
    renderer.shadowMap.needsUpdate = dirty || frame === 0 || (moving && frame % 3 === 0)
    renderer.render(scene, view.camera)
    frame++
  }
  return { view, draw, effects }
}
