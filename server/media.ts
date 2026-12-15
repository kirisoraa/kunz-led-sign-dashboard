import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { glyph, glyphs } from '../shared/art.ts'
import { W, H, type Clip } from '../shared/model.ts'
import type { Raster } from '../shared/render.ts'

for (const [pkg, subset, alias] of [
  ['silkscreen', 'latin', 'Silkscreen'],
  ['pixelify-sans', 'latin', 'Pixelify'],
  ['space-grotesk', 'latin', 'Grotesk'],
  ['noto-sans-hebrew', 'hebrew', 'Hebrew'],
]) {
  const path = `node_modules/@fontsource/${pkg}/files/${pkg}-${subset}-700-normal.woff2`
  if (!GlobalFonts.registerFromPath(path, alias)) throw new Error(`Missing local font: ${path}`)
}
const cache = new Map<string, Raster>()
export function raster(c: Pick<Clip, 'font' | 'text' | 'size' | 'motion'>): Raster {
  const { font, text, size, motion } = c
  const key = JSON.stringify([font, text, size, motion])
  const found = cache.get(key)
  if (found) return found
  const input = text.toUpperCase(),
    arcade = !!input && font === 'Arcade' && [...input].every((ch) => Object.hasOwn(glyphs, ch))
  const ctx = createCanvas(1, H).getContext('2d')
  const face = `bold ${size}px ${font === 'Arcade' ? 'Grotesk' : font}, Hebrew`
  ctx.font = face
  const metrics = ctx.measureText(text)
  const raw = arcade ? input.length * 6 - 1 : Math.max(1, Math.ceil(metrics.width) + 2)
  const scaled = arcade ? Math.ceil((raw * size) / 9) : raw
  const width = Math.max(1, Math.min(motion === 'Still' ? W : 4096, scaled))
  const canvas = createCanvas(width, H),
    pen = canvas.getContext('2d')
  pen.fillStyle = 'white'
  if (arcade) {
    const h = Math.min(size, Math.max(7, Math.round((9 * width) / raw)))
    ;[...input].forEach((ch, j) =>
      glyph(ch, j * 6, 0, (x, y) => {
        const x0 = Math.round((x * width) / raw),
          y0 = Math.round((y * h) / 7)
        pen.fillRect(
          x0,
          y0 + Math.floor((H - h) / 2),
          Math.round(((x + 1) * width) / raw) - x0,
          Math.round(((y + 1) * h) / 7) - y0,
        )
      }),
    )
  } else {
    pen.font = face
    pen.textAlign = 'center'
    pen.direction = /^[^a-zA-Z\u0590-\u05ff]*[\u0590-\u05ff]/.test(text) ? 'rtl' : 'ltr'
    pen.fillText(
      text,
      width / 2,
      Math.round((H + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2),
      Math.max(1, width - 1),
    )
  }
  const bytes = pen.getImageData(0, 0, width, H).data
  let mask = ''
  for (let i = 3; i < bytes.length; i += 4) mask += (bytes[i] >> 4).toString(16)
  if (cache.size >= 128) cache.delete(cache.keys().next().value!)
  const result = { width, mask }
  cache.set(key, result)
  return result
}
