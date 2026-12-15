import { W, H, type Frame } from '../shared/model.ts'
export type Point = { x: number; y: number }
export type Tool =
  'Pencil' | 'Eraser' | 'Fill' | 'Eyedropper' | 'Line' | 'Rectangle' | 'Ellipse' | 'Select' | 'Pan'
export function bounds(a: Point, b: Point) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x) + 1,
    h: Math.abs(a.y - b.y) + 1,
  }
}
export function paint(
  frame: Frame,
  tool: Tool,
  a: Point,
  b: Point,
  ink: number,
  mirrorX: boolean,
  mirrorY: boolean,
) {
  const dot = (x: number, y: number) => {
    frame[y * W + x] = ink
    if (mirrorX) frame[y * W + W - 1 - x] = ink
    if (mirrorY) frame[(H - 1 - y) * W + x] = ink
    if (mirrorX && mirrorY) frame[(H - y) * W - 1 - x] = ink
  }
  const { x, y, w, h } = bounds(a, b)
  if (tool === 'Fill') {
    const start = b.y * W + b.x,
      original = frame[start],
      q = [start],
      seen = new Set<number>()
    if (original === ink) return frame
    while (q.length) {
      const i = q.pop()!
      if (frame[i] !== original || seen.has(i)) continue
      seen.add(i)
      q.push(i + W, i - W)
      if (i % W) q.push(i - 1)
      if (i % W < W - 1) q.push(i + 1)
    }
    for (const i of seen) dot(i % W, Math.floor(i / W))
  } else if (tool === 'Rectangle') {
    for (let i = x; i < x + w; i++) {
      dot(i, y)
      dot(i, y + h - 1)
    }
    for (let j = y; j < y + h; j++) {
      dot(x, j)
      dot(x + w - 1, j)
    }
  } else if (tool === 'Ellipse') {
    const rx = (w - 1) / 2,
      ry = (h - 1) / 2
    for (let i = 0; i < 640; i++)
      dot(x + Math.round(rx * (1 + Math.cos(i / 100))), y + Math.round(ry * (1 + Math.sin(i / 100))))
  } else {
    const steps = Math.max(1, w - 1, h - 1)
    for (let i = 0; i <= steps; i++)
      dot(Math.round(a.x + ((b.x - a.x) * i) / steps), Math.round(a.y + ((b.y - a.y) * i) / steps))
  }
  return frame
}
