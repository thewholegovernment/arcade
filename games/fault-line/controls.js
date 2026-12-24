// One pointer taps a member or drags the valley. A pinch consumes both
// pointers until all are lifted so zooming can never add a stray cut.
export function controls(canvas, view, action, unlock) {
  // A native click may be suppressed just after a pinch or pan. Handle
  // completed taps on the same control exactly once, including view reset.
  document.addEventListener(
    'touchend',
    (e) => {
      const button = e.target.closest('button')
      if (!button || !e.cancelable || e.touches.length) return
      e.preventDefault()
      const t = e.changedTouches[0]
      if (button.contains(document.elementFromPoint(t.clientX, t.clientY))) {
        button.click()
        button.blur()
      }
    },
    { passive: false },
  )
  const points = new Map()
  let origin = null,
    drag = false,
    pinch = false,
    hold,
    inspected = false
  const separation = () => {
    const [a, b] = points.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  const point = (e) => ({
    x: e.clientX - canvas.offsetLeft,
    y: e.clientY - canvas.offsetTop,
    touch: e.pointerType === 'touch',
  })
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    unlock()
    // A button that still has keyboard focus consumes Space after panning.
    document.activeElement?.blur()
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const p = point(e)
    points.set(e.pointerId, p)
    clearTimeout(hold)
    if (points.size > 1) {
      pinch = true
      action('dismiss')
      return
    }
    origin = p
    inspected = false
    drag = false
    action('hover', p)
    if (p.touch)
      hold = setTimeout(() => {
        inspected = true
        action('inspect', p)
      }, 400)
  }
  canvas.onpointermove = (e) => {
    const prev = points.get(e.pointerId)
    const p = point(e)
    if (!prev) {
      if (!points.size && !p.touch) action('hover', p)
      return
    }
    if (points.size === 2) {
      const before = separation()
      points.set(e.pointerId, p)
      const [a, b] = points.values()
      view.magnify(separation() / before, (a.x + b.x) / 2, (a.y + b.y) / 2)
      view.pan((p.x - prev.x) / 2, (p.y - prev.y) / 2)
    } else if (!pinch) {
      if (!drag && Math.hypot(origin.x - p.x, origin.y - p.y) < (p.touch ? 8 : 4)) return
      if (!drag) {
        action('dismiss')
        clearTimeout(hold)
        canvas.style.cursor = 'grabbing'
      }
      drag = true
      view.pan(p.x - prev.x, p.y - prev.y)
      points.set(e.pointerId, p)
    }
  }
  function end(e) {
    if (!points.delete(e.pointerId)) return
    clearTimeout(hold)
    if (!drag && !pinch && !inspected && e.type === 'pointerup') action('tap', origin)
    if (!points.size) {
      pinch = drag = false
      action('hover', null)
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(type, end)
  canvas.onpointerleave = () => {
    if (!points.size) action('hover', null)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    const delta = e.deltaY * (e.deltaMode ? 16 : 1)
    view.magnify(Math.exp(-Math.max(-300, Math.min(delta, 300)) * 0.0016), point(e).x, point(e).y)
    action('hover', null)
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  addEventListener('keydown', (e) => {
    if (e.repeat || e.altKey) return
    if (e.code === 'Space' && e.target.closest('button:focus-visible')) return
    const command = e.ctrlKey || e.metaKey
    const name = command
      ? e.code === 'KeyZ'
        ? e.shiftKey
          ? 'redo'
          : 'undo'
        : e.code === 'KeyY'
          ? 'redo'
          : null
      : {
          Space: 'space',
          KeyR: 'replay',
          KeyS: 'stress',
          Digit0: 'home',
          Escape: 'plan',
          Period: 'step',
        }[e.code]
    if (name) {
      e.preventDefault()
      action(name)
    }
  })
}
