import { properties, sections, materials } from './materials.js'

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

// A hollow steel section. Area is the actual steel in both faces, not
// the enclosing rectangle used for collision detection.
export function steel(width, area, name, joint = 'splice') {
  return { section: { material: 'steel', name, width, area, joint } }
}

// Household loads have private free nodes. Reuse a pair across multiple
// offset pieces of a machine to give it a bolted housing and a heavy bed.
export function prop(data, tag, x, y, length, width, mass, options = {}) {
  const { material = 'timber', nodes, offset = 0, group = 'contents', name = tag } = options
  const [a, b] = nodes ?? [data.node(x - length / 2, y), data.node(x + length / 2, y)]
  const section = {
    material,
    name,
    width,
    area: mass / (length * materials[material].density),
    joint: 'bolted',
  }
  return Object.assign(data.add('girder', a, b, { section, offset }), {
    prop: tag,
    group,
    locked: 'Contents',
    cost: 0,
  })
}
export function protect(data, group, reason) {
  for (const b of data.members)
    if (b.group === group) {
      b.protected = true
      b.locked = reason
    }
}
export function building(data, config) {
  return {
    ...structure(data),
    water: -Infinity,
    terrain: [
      [-150, 0],
      [150, 0],
    ],
    ...config,
    camera: { ...config.camera, cutaway: true },
    goal: config.conditions[0].percent ?? 100,
  }
}
