import { defaultLife, FPS, H, N, W, type Clip, type LifeOptions } from './model.ts'
import { mix } from './color.ts'

// The sign is a torus: gliders that leave one edge come back on the other.
function cell(x: number, y: number) {
  return ((y + H) % H) * W + ((x + W) % W)
}

export function seedLife({ pattern, density, seed }: LifeOptions) {
  const cells = new Uint8Array(N)
  if (pattern === 'Random') {
    // Integer arithmetic keeps the saved seed identical in browsers and Node.
    for (let i = 0; i < N; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      if (seed / 2 ** 32 < density / 100) cells[i] = 1
    }
  } else if (pattern === 'Pulsars') {
    for (let cx = 8; cx < W; cx += 16)
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          for (const a of [2, 3, 4])
            for (const b of [1, 6]) {
              cells[cell(cx + dx * a, 8 + dy * b)] = 1
              cells[cell(cx + dx * b, 8 + dy * a)] = 1
            }
        }
  } else {
    const gliders = pattern === 'Gliders'
    const shape = gliders ? ['.#.', '..#', '###'] : ['.##', '##.', '.#.']
    const spacing = gliders ? 8 : 16
    for (let x = 0; x < W; x += spacing) {
      const top = gliders ? 2 + ((x / spacing) % 2) * 8 : 6
      shape.forEach((row, j) =>
        [...row].forEach((bit, i) => {
          if (bit === '#') cells[cell(x + 2 + i, top + j)] = 1
        }),
      )
    }
  }
  return cells
}

// Zero is dead. Positive values track age for coloring only, not the B3/S23 rules.
export function lifeStep(cells: Uint8Array) {
  const next = new Uint8Array(N)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x
      let count = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx || dy) && cells[cell(x + dx, y + dy)]) count++
        }
      if (count === 3 || (count === 2 && cells[i])) next[i] = Math.min(255, cells[i] + 1)
    }
  return next
}

// Rule 30: keep the last 16 rows, with the newest at the bottom.
function ruleStep(cells: Uint8Array) {
  const next = new Uint8Array(N)
  next.set(cells.subarray(W))
  const bottom = N - W
  for (let x = 0; x < W; x++) {
    const left = cells[bottom + ((x + W - 1) % W)],
      mid = cells[bottom + x],
      right = cells[bottom + ((x + 1) % W)]
    next[bottom + x] = left ^ (mid | right)
  }
  return next
}

function seedRule() {
  let cells = new Uint8Array(N)
  for (let x = 12; x < W; x += 24) cells[N - W + x] = 1
  for (let y = 1; y < H; y++) cells = ruleStep(cells)
  return cells
}

// Render by elapsed time rather than call count. Each clip retains one board,
// so skipped ticks catch up, while replaying or scrubbing backwards starts clean.
const cache = new WeakMap<Clip, { generation: number; cells: Uint8Array; key: string }>()
export function automaton(c: Clip, t: number, color: number) {
  const generation = Math.floor(t * FPS),
    rule = c.effect === 'Rule 30',
    options = c.life ?? defaultLife
  const key = rule ? 'rule' : `${options.pattern}:${options.seed}:${options.density}`
  let board = cache.get(c)
  if (!board || board.key !== key || board.generation > generation) {
    board = { generation: 0, cells: rule ? seedRule() : seedLife(options), key }
  }
  const step = rule ? ruleStep : lifeStep
  while (board.generation < generation) {
    board.cells = step(board.cells)
    board.generation++
  }
  // A thumbnail rendered at t=0 shouldn't evict the live simulation.
  if (generation > 0) cache.set(c, board)
  return Array.from(board.cells, (age, i) => {
    if (!age) return 0
    if (rule) return mix(0x211048, color, Math.floor(i / W) / (H - 1))
    if (age === 1) return mix(color, 0xffffff, 0.4)
    return mix(color, 0x4075ff, Math.min(1, (age - 2) / 10))
  })
}
