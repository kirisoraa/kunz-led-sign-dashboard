import { decompressFrame, parseGIF } from 'gifuct-js'
import { H, W, MAX_FRAMES, hex } from '../shared/model.ts'

function canvas(w: number, h: number) {
  const element = document.createElement('canvas')
  element.width = w
  element.height = h
  return element.getContext('2d', { willReadFrequently: true })!
}
// Decode private drafts locally. Only the resized RGB frames are ever saved.
export async function readImage(file: File, fit: string) {
  const frames: string[] = [],
    delays: number[] = [],
    output = canvas(W, H)
  function append(image: ImageBitmap | HTMLCanvasElement, delay: number) {
    const { width, height } = image
    const ratio = (fit === 'cover' ? Math.max : Math.min)(W / width, H / height)
    const w = fit === 'fill' ? W : Math.max(1, Math.round(width * ratio)),
      h = fit === 'fill' ? H : Math.max(1, Math.round(height * ratio))
    output.fillStyle = '#000'
    output.fillRect(0, 0, W, H)
    output.imageSmoothingQuality = 'high'
    output.drawImage(image, Math.floor((W - w) / 2), Math.floor((H - h) / 2), w, h)
    const data = output.getImageData(0, 0, W, H).data
    let frame = ''
    for (let i = 0; i < data.length; i += 4)
      frame += hex((data[i] << 16) | (data[i + 1] << 8) | data[i + 2])
    frames.push(frame)
    delays.push(Math.min(10000, Math.max(250, delay || 250)))
  }
  if (file.type === 'image/gif' || /\.gif$/i.test(file.name)) {
    const gif = parseGIF(await file.arrayBuffer()),
      { width, height } = gif.lsd
    const images = gif.frames.filter((f) => 'image' in f)
    if (!images.length || !width || !height) throw Error('Invalid GIF.')
    if (images.length > MAX_FRAMES || width * height * images.length > 16_000_000)
      throw Error('Use a shorter GIF (80 frames, 16 megapixels total).')
    const composite = canvas(width, height)
    for (const img of images) {
      const { left, top, width: w, height: h } = img.image.descriptor
      if (!w || !h || left + w > width || top + h > height) throw Error('Invalid GIF dimensions.')
      const part = decompressFrame(img, gif.gct, true),
        layer = canvas(w, h)
      const previous = part.disposalType === 3 ? composite.getImageData(left, top, w, h) : null
      layer.putImageData(new ImageData(new Uint8ClampedArray(part.patch), w, h), 0, 0)
      composite.drawImage(layer.canvas, left, top)
      append(composite.canvas, part.delay)
      if (previous) composite.putImageData(previous, left, top)
      if (part.disposalType === 2) composite.clearRect(left, top, w, h)
    }
  } else {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
      throw Error('Choose a JPEG, PNG, WebP or GIF.')
    const bitmap = await createImageBitmap(file)
    try {
      append(bitmap, 250)
    } finally {
      bitmap.close()
    }
  }
  return { frames, delays }
}
