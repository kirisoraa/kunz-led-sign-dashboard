<script lang="ts">
  import { W, H, hex, unpack, type Frame } from '../shared/model.ts'
  export let frame: Frame | string
  export let mode: 'led' | 'tiny' | 'grid' | 'flat' = 'tiny'
  export let ghost: Frame | undefined = undefined
  export let label = 'Clip preview'
  let canvas: HTMLCanvasElement
  function draw(canvas: HTMLCanvasElement, data: Frame | string, style: typeof mode, ghost?: Frame) {
    const scale = style === 'led' ? 16 : style === 'grid' ? 14 : style === 'flat' ? 2 : 4
    const ctx = canvas.getContext('2d')!
    if (canvas.width !== W * scale) {
      canvas.width = W * scale
      canvas.height = H * scale
    }
    const frame = typeof data === 'string' ? unpack(data) : data
    ctx.fillStyle = style === 'grid' ? '#22252e' : '#060709'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < frame.length; i++) {
      const x = (i % W) * scale,
        y = Math.floor(i / W) * scale
      ctx.fillStyle = frame[i]
        ? '#' + hex(frame[i])
        : ghost?.[i]
          ? '#' + hex(ghost[i]) + '65'
          : style === 'led'
            ? '#17191e'
            : style === 'grid'
              ? '#0b0d11'
              : '#060709'
      if (style === 'led') {
        ctx.beginPath()
        ctx.roundRect(x + 1.7, y + 1.7, 12.6, 12.6, 3.6)
        ctx.fill()
        if (frame[i]) {
          ctx.fillStyle = '#ffffff25'
          ctx.fillRect(x + 4, y + 3, 8, 2)
        }
      } else ctx.fillRect(x, y, scale - (style === 'grid' ? 1 : 0), scale - (style === 'grid' ? 1 : 0))
    }
    if (style === 'led') {
      ctx.globalCompositeOperation = 'screen'
      ctx.globalAlpha = 0.33
      ctx.filter = 'blur(14px)'
      ctx.drawImage(canvas, 0, 0)
      ctx.filter = 'none'
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
  }
  $: if (canvas) draw(canvas, frame, mode, ghost)
</script>

<canvas aria-label={label} bind:this={canvas}></canvas>

<style>
  canvas {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 6;
    pointer-events: none;
  }
</style>
