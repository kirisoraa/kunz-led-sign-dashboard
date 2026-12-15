import { blank, lifeName, H, N, W, unpack, type Clip, type Frame } from './model.ts'
import { glyph } from './art.ts'
import { mix, noise } from './color.ts'
import { automaton } from './automata.ts'
import { bounce, jellyfish, lava, meteors, scope, synthwave } from './effects.ts'
const { sin, cos, abs, floor } = Math
function effect(c: Clip, t: number): Frame {
  const color = parseInt(c.color.slice(1), 16)
  switch (c.effect) {
    case lifeName:
    case 'Rule 30':
      return automaton(c, t, color)
    case 'Kunz bounce':
      return bounce(t, color)
    case 'Synthwave':
      return synthwave(t)
    case 'Jellyfish':
      return jellyfish(t, color)
    case 'Meteor shower':
      return meteors(t, color)
    case 'Lava lamp':
      return lava(t, color)
    case 'Oscilloscope':
      return scope(t, color)
  }
  const f = blank()
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      const i = y * W + x
      switch (c.effect) {
        case 'Aurora': {
          const wave = 7 + sin(x / 10 + t) * 3 + cos(x / 6 + t / 2) * 2,
            d = abs(y - wave)
          const hue = mix(0x2effc2, 0x426aff, 0.5 + 0.5 * sin(x / 14 - t))
          const lower = mix(0x1c0645, 0xfe41b0, Math.max(0, 1 - abs(y - 11 - 3 * cos(x / 13 + t)) / 4))
          f[i] = mix(lower, hue, Math.max(0, 1 - d / 5))
          break
        }
        case 'Plasma':
          f[i] = mix(
            0x16022f,
            mix(color, 0x22bfff, 0.5 + 0.5 * sin(x / 6 + y / 4 + t)),
            0.5 + 0.25 * (sin(x / 4 + t) + cos(y / 3 - t + x / 10)),
          )
          break
        case 'Rain': {
          const a = (floor(t * (4 + noise(x) * 9)) + floor(noise(x + 123) * 36) - y + 36) % 36
          if (a < 10) f[i] = a === 0 ? 0xdbffea : mix(color, 0, a / 10)
          break
        }
        case 'Fire': {
          const a = Math.max(
            0,
            Math.min(1, (y + noise(x + floor(t * 4) * W) * 4 + 2 * sin(x / 3 + t * 3) - 6) / 12),
          )
          f[i] = a < 0.5 ? mix(0, 0xf32b08, a * 2) : mix(0xf32b08, 0xffeb67, a * 2 - 1)
          break
        }
        case 'Rainbow':
          for (let k = 0; k < 3; k++)
            f[i] |= floor(255 * (0.5 + 0.5 * cos(x * 0.09 + y * 0.08 - t + k * 2.094))) << (k * 8)
          break
        case 'Starfield': {
          const a = noise(y * W + ((x + floor(t * (4 + noise(y) * 13))) % W))
          f[i] = a > 0.96 ? mix(color, 0xffffff, (a - 0.96) * 25) : 0
          break
        }
      }
    }
  return f
}
export function animationIndex(c: Clip, t: number) {
  const list = c.delays.map((_, i) => i)
  if (c.pingpong) list.push(...list.slice(1, -1).reverse())
  let ms = (t * 1000) % list.reduce((s, i) => s + c.delays[i], 0)
  for (const i of list) if ((ms -= c.delays[i]) < 0) return i
  return 0
}
export interface Raster {
  width: number
  mask: string
}
export function render(c: Clip, t: number, raster?: Raster, now = new Date()): Frame {
  if (c.kind === 'Pixels') return unpack(c.frames[animationIndex(c, t)])
  if (c.kind === 'Effect') return effect(c, t * c.speed)
  const f = blank(),
    color = parseInt(c.color.slice(1), 16)
  if (c.kind === 'Clock') {
    const text = now.toTimeString().slice(0, c.seconds ? 8 : 5),
      start = W / 2 - 6 * text.length + 1
    ;[...text].forEach((ch, j) =>
      glyph(ch, start + j * 12, 1, (x, y) => {
        if (ch === ':' && now.getSeconds() % 2) return
        const i = (2 * y - 1) * W + x * 2 - start - j * 12
        f[i] = f[i + 1] = f[i + W] = f[i + W + 1] = color
      }),
    )
    for (let x = 3; x < start - 3; x++) {
      const h = 1 + floor(4 * (0.5 + 0.5 * sin(x * 0.67 + t * 2)))
      for (let y = 8 - h; y < 8 + h; y++) f[y * W + x] = f[y * W + 95 - x] = mix(0x35246b, color, h / 6)
    }
  } else if (raster) {
    const w = raster.width,
      span = w + 16,
      left = Math.floor((W - w) / 2)
    let offset = left
    if (c.motion !== 'Still') {
      const shift = floor(t * 12 * c.speed) % span
      offset = c.motion === 'Left' ? -shift : W - w + shift
    }
    for (let i = 0; i < N; i++) {
      let x = (i % W) - offset
      if (c.motion !== 'Still') x = ((x % span) + span) % span
      if (x >= 0 && x < w) f[i] = mix(0, color, parseInt(raster.mask[floor(i / W) * w + x], 16) / 15)
    }
  }
  return f
}
// The incoming clip owns its entrance. The frozen outgoing frame doesn't cost
// extra play time, even for a one-second clip or after a manual skip.
export function transition(from: Frame, to: Frame, mode: Clip['transition'], progress: number): Frame {
  if (mode === 'Cut' || progress >= 1) return to
  if (progress <= 0) return from
  return to.map((v, i) => {
    const x = i % W,
      dx = floor(W * progress)
    switch (mode) {
      case 'Fade':
        return mix(from[i], v, progress)
      case 'Slide':
        return x + dx < W ? from[i + dx] : to[i + dx - W]
      case 'Wipe':
        return x < dx ? v : from[i]
      case 'Dissolve':
        return noise(i) < progress ? v : from[i]
      case 'Scatter': {
        const y = floor(i / W),
          d = floor((1 - progress) * (16 + noise(x) * 24))
        return y >= d ? to[i - W * d] : mix(from[i], 0, Math.min(1, progress * 3))
      }
    }
  })
}
