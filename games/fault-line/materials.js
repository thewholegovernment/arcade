// Metres and seconds for geometry and motion. Load units and strengths
// are calibrated for the game. One beam represents a pair across the track.
export const tuning = {
  dt: 1 / 120,
  gravity: 9.81,
  iterations: 10,
  settle: 2.8,
  jointDamping: 0.028,
  angularDamping: 0.055,
  fatigue: 0.38,
  friction: 0.52,
  impactSpeed: 2,
  maxSpeed: 48,
  waterDensity: 1,
  drag: 1.9,
  skin: 0.012,
}
export const materials = {
  timber: {
    label: 'Timber',
    density: 0.68,
    E: 480000,
    tension: 860,
    compression: 770,
    shear: 255,
    flex: 270,
    bolt: 650,
  },
  steel: {
    label: 'Steel',
    density: 7.6,
    E: 1760000,
    tension: 3180,
    compression: 2750,
    shear: 890,
    flex: 1650,
    bolt: 790,
  },
  masonry: {
    label: 'Masonry',
    density: 2.4,
    E: 2600000,
    tension: 210,
    compression: 3900,
    fixed: true,
  },
}
// Area includes both parallel faces. The sleeper load travels with the deck.
export const sections = {
  post: { name: 'Tower post', width: 0.52, joint: 'bolted' },
  sill: { name: 'Tower sill', width: 0.36, joint: 'bolted' },
  brace: { name: 'Cross brace', width: 0.27, joint: 'pin', effectiveLength: 1.15 },
  girder: { name: 'Lower chord', width: 0.45, joint: 'splice' },
  tie: { name: 'Truss web', width: 0.27, joint: 'pin' },
  deck: { name: 'Deck beam', width: 0.54, joint: 'splice', extra: 0.28 },
  rail: { name: 'Steel rail', width: 0.18, joint: 'clip', material: 'steel', area: 0.022 },
}
export const joints = {
  pin: { rotation: 0, shear: 0.85 },
  bolted: { rotation: 0.46, shear: 1 },
  splice: { rotation: 1, shear: 1.05 },
  clip: { rotation: 0.14, shear: 0.75 },
}
export function properties(kind, length, section = sections[kind]) {
  const material = section.material || 'timber',
    mat = materials[material]
  const width = section.width,
    A = section.area || 2 * width ** 2
  const mass = length * (mat.density * A + (section.extra || 0))
  const joint = joints[section.joint]
  const bend = (mat.E * A * width ** 2) / 12
  return {
    kind,
    material,
    length,
    width,
    name: section.name,
    section: section.joint,
    mass,
    volume: A * length,
    inv: 1 / mass,
    inertia: 12 / (mass * (length ** 2 + width ** 2)),
    stiffness: (2 * mat.E * A) / length,
    rotation: (joint.rotation * 3 * bend) / length,
    tension: mat.tension * A,
    compression: Math.min(
      mat.compression * A,
      (Math.PI ** 2 * bend) / (length * (section.effectiveLength || 1)) ** 2,
    ),
    shear: A * mat.shear,
    bolt: mat.bolt * A * joint.shear,
    flex: A * width * mat.flex,
    cost: 5 * Math.round((17 + length * A * (material === 'steel' ? 720 : 92)) / 5),
  }
}
