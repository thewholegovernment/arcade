// Touch run on the default shaft. Each interval counts 120 Hz physics
// steps from the last press. A shorter swing at step 30 steers right.
// The final interval ends against a core at 425 m before another tap.
export const route = [
  90,
  82,
  77,
  72,
  70,
  70,
  ...Array(23).fill(68),
  54,
  68,
  68,
  80,
  70,
  ...Array(6).fill(69),
]
