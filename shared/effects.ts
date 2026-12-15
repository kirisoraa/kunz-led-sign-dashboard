import { glyph } from './art.ts'
import { mix, noise } from './color.ts'
import { blank, H, W } from './model.ts'

const { sin, cos, floor, round, abs, max, min } = Math
const wrap = (x: number, width: number) => ((x % width) + width) % width
const clamp = (n: number) => min(1, max(0, n))

export function bounce(t: number, color: number) {
  const frame = blank()
  const reflect = (p: number, d: number) => round(d - abs(wrap(p, 2 * d) - d))
  const colors = [color, 0x62f2fe, 0xffcc47, 0x9bff63, 0xc191ff]
  const dx = W - 23,
    dy = H - 7
  for (let tail = 3; tail >= 0; tail--) {
    const x = 9 + (t - tail * 0.18) * 12,
      y = 2 + (t - tail * 0.18) * 4
    const ink = colors[(floor(x / dx) + floor(y / dy)) % colors.length]
    for (let k = 0; k < 4; k++)
      glyph('KUNZ'[k], reflect(x, dx) + k * 6, reflect(y, dy), (px, py) => {
        frame[py * W + px] = tail ? mix(0, ink, 0.46 ** tail) : ink
      })
  }
  return frame
}

export function synthwave(t: number) {
  const frame = blank()
  for (let x = 0; x < W; x++) {
    const dx = x - W / 2
    const ridge = round(9 - abs(dx) * 0.09 + 1.5 * sin(x * 0.29 + t * 0.45) + sin(x * 0.54 + t))
    for (let y = 0; y < H; y++) {
      let ink = mix(0x0b0629, 0xc6228c, clamp(y / 11))
      if (y < 5 && noise(y * W + x) > 0.975) ink = 0xbad6ff
      if (dx * dx + (y - 6) ** 2 <= 36 && y !== 6 && y !== 8) ink = mix(0xffed81, 0xff315f, y / 10)
      if (y >= ridge && abs(dx) > 5) ink = y === ridge ? 0xa052ff : 0x271452
      if (y >= 10) {
        const depth = y - 9,
          period = 4 + depth * 2.4
        const grid =
          abs(wrap(dx + period / 2, period) - period / 2) < 0.6 ||
          wrap(Math.log2(depth) - t * 0.48, 1) < 0.22
        ink = y === 10 ? 0xff5eda : grid ? mix(0x852ee0, 0x36e7ff, depth / 7) : 0x120935
      }
      frame[y * W + x] = ink
    }
  }
  return frame
}

export function jellyfish(t: number, color: number) {
  const frame = blank()
  for (let n = 0; n < 24; n++) {
    const x = floor(noise(n) * W),
      y = H - 1 - floor(wrap(n * 7.31 + t * (1 + noise(n + 31)), H))
    frame[y * W + x] = 0x174060
  }
  for (let n = 0; n < 5; n++) {
    const phase = t * 2 + n * 2.35
    const cx = round((n * W) / 5 + 7 + t * 2 + sin(phase)),
      top = round(2 + sin(phase) * 2)
    const ink = mix(color, 0x2aebff, n / 4),
      radius = 4 + round(sin(phase))
    const put = (x: number, y: number, v: number) => {
      frame[(top + y) * W + wrap(cx + x, W)] = v
    }
    for (let x = -3; x <= 3; x += 2)
      for (let y = 5; y <= 10; y++) {
        put(x + round(sin(phase - y * 0.8 + x * 0.5)), y, mix(ink, 0x060328, (y - 4) / 8))
      }
    for (let y = 0; y < 5; y++) {
      const w = radius - [3, 1, 0, 0, 0][y]
      for (let x = -w; x <= w; x++) {
        const eye = y === 3 && abs(x) === 2
        put(x, y, eye ? 0x040917 : y === 4 ? mix(ink, 0, 0.3) : mix(ink, 0xffffff, (4 - y) * 0.11))
      }
    }
  }
  return frame
}

export function meteors(t: number, color: number) {
  const frame = blank()
  for (let i = 0; i < frame.length; i++)
    if (noise(i) > 0.97) frame[i] = mix(0x20163f, 0xb6bcff, 0.5 + 0.5 * sin(i + t * 2))
  for (let n = 0; n < 13; n++) {
    const head = floor(n * 8.7 + t * (4 + (n % 4))),
      tint = mix(color, 0x5da5ff, noise(n + 2))
    for (let tail = 12; tail >= 0; tail--) {
      const y = wrap(head, 36) - 7 - floor(tail / 2)
      if (y < 0 || y >= H) continue
      const x = wrap(n * 31 - 2 * head + tail, W)
      frame[y * W + x] = tail === 0 ? 0xfff6ef : mix(0, tint, (1 - tail / 13) ** 2)
    }
  }
  return frame
}

export function lava(t: number, color: number) {
  const blobs = Array.from({ length: 10 }, (_, i) => ({
    x: 5 + i * 9.4 + 5 * sin(i * 3 + t * 0.85),
    y: 7.5 + 6 * sin(i * 4.2 + t * (0.55 + 0.5 * noise(i))),
    size: 8 + 9 * noise(i + 8),
  }))
  return blank().map((_, i) => {
    const x = i % W,
      y = floor(i / W)
    let field = 0
    for (const blob of blobs) field += blob.size / (1 + (x - blob.x) ** 2 + (y - blob.y) ** 2)
    return field < 1
      ? mix(0x090320, 0x43135b, field ** 3)
      : mix(color, 0xffde62, clamp((field - 1) * 0.48))
  })
}

export function scope(t: number, color: number) {
  const frame = blank()
  for (let x = 0; x < W; x++) {
    const a = x * 0.18 + t * 2.2
    const y1 = 7.5 + sin(a) * 5 * cos(x * 0.035 - t * 0.75),
      y2 = 7.5 + sin(a * 1.5 - t * 5) * 3.5
    for (let y = 0; y < H; y++) {
      const trace = (d: number) => max(0, 1 - abs(d) * 0.72)
      const bg = x % 8 === 0 && y % 4 === 0 ? 0x224249 : 0x02090d
      frame[y * W + x] = mix(mix(bg, 0x14edca, trace(y - y1)), color, trace(y - y2))
    }
  }
  return frame
}
