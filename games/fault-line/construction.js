import { properties, sections } from './materials.js'

export function builder() {
  const nodes = [],
    members = []
  function node(x, y, fixed = false) {
    const n = { x, y, fixed, id: nodes.length }
    nodes.push(n)
    return n
  }
  function add(kind, left, right, options = {}) {
    const dx = right.x - left.x,
      dy = right.y - left.y
    const { offset = 0, section = sections[kind] } = options
    const body = {
      id: members.length,
      from: left.id,
      to: right.id,
      x: (left.x + right.x) / 2,
      y: (left.y + right.y) / 2 + offset,
      a: Math.atan2(dy, dx),
      ...properties(kind, Math.hypot(dx, dy), section),
    }
    members.push(body)
    return body
  }
  return { nodes, members, node, add, terrain: [], foundations: [], water: -Infinity }
}

export function section(kind, width, name = sections[kind].name) {
  return { section: { ...sections[kind], width, name } }
}
export function footing(data, x, top, width, height) {
  data.foundations.push({ x, y: top - height / 2, width, height })
  return data.node(x, top, true)
}
export function structure({ nodes, members, foundations }) {
  return { nodes, members, foundations }
}
