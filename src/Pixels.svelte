<script lang="ts">
  import {
    Pencil,
    Eraser,
    PaintBucket,
    Pipette,
    Minus,
    RectangleHorizontal,
    Circle,
    BoxSelect,
    Hand,
    FlipHorizontal2,
    FlipVertical2,
    Grid3x3,
    Trash2,
    ZoomIn,
    ZoomOut,
    Layers,
    Plus,
    Copy,
    ChevronLeft,
    ChevronRight,
    Paintbrush,
    ClipboardPaste,
    Upload,
  } from '@lucide/svelte'
  import { W, H, MAX_FRAMES, blank, hex, pack, unpack, type Frame, type Clip } from '../shared/model.ts'
  import { paint, bounds, type Tool, type Point } from './drawing'
  import Matrix from './Matrix.svelte'
  import { tick } from 'svelte'
  export let clip: Clip
  export let index: number
  export let update: (patch: Partial<Clip>) => void
  export let importFile: () => void
  export let preview: Frame | undefined
  export let notify: (message: string) => void
  const tools = [
    ['Pencil', 'B', Pencil],
    ['Eraser', 'E', Eraser],
    ['Fill', 'F', PaintBucket],
    ['Eyedropper', 'I', Pipette],
    ['Line', 'L', Minus],
    ['Rectangle', 'R', RectangleHorizontal],
    ['Ellipse', 'O', Circle],
    ['Select', 'S', BoxSelect],
    ['Pan', 'H', Hand],
  ] as const
  const palette = [
    '#000000',
    '#ffffff',
    '#a7abba',
    '#575c77',
    '#ff365a',
    '#ff8648',
    '#ffcd4a',
    '#fcf58b',
    '#b6ff3d',
    '#3bed85',
    '#2be3bc',
    '#66f6ff',
    '#219eff',
    '#385bff',
    '#7955ff',
    '#ba6dff',
    '#ff4dd6',
    '#ff91be',
  ]
  let tool: Tool = 'Pencil',
    color = '#ff4dd6',
    mx = false,
    my = false,
    grid = true,
    onion = false,
    zoom = 1,
    space = false
  let view: HTMLDivElement, board: HTMLDivElement, position: Point | undefined
  let selection: ReturnType<typeof bounds> | undefined,
    buffer: { data: Frame; w: number; h: number } | undefined
  let drag: { a: Point; last: Point; tool: Tool; frame: Frame; ink: number; pan: number[] } | undefined
  let working: Frame | undefined
  let touches = new Map<number, Point>(),
    pinch = 0
  $: base = unpack(clip.frames[index] ?? clip.frames[0])
  let strip: HTMLDivElement
  async function showFrame(index: number) {
    await tick()
    const frame = strip?.children[index] as HTMLElement | undefined
    if (!frame) return
    if (frame.offsetLeft < strip.scrollLeft) strip.scrollLeft = frame.offsetLeft
    else if (frame.offsetLeft + frame.offsetWidth > strip.scrollLeft + strip.clientWidth)
      strip.scrollLeft = frame.offsetLeft + frame.offsetWidth - strip.clientWidth
  }
  $: if (strip) showFrame(index)
  function commit(frame: Frame) {
    const frames = [...clip.frames]
    frames[index] = pack(frame)
    if (frames[index] !== clip.frames[index]) update({ frames })
  }
  function point(e: PointerEvent) {
    const r = board.getBoundingClientRect()
    return {
      x: Math.min(W - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * W))),
      y: Math.min(H - 1, Math.max(0, Math.floor(((e.clientY - r.top) / r.height) * H))),
    }
  }
  function distance() {
    const [a, b] = [...touches.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  function start(e: PointerEvent) {
    if (preview) return
    board.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size > 1) {
      pinch = distance() / zoom
      drag = undefined
      working = undefined
      return
    }
    const a = point(e),
      t = space || e.button === 1 ? 'Pan' : e.altKey ? 'Eyedropper' : e.button === 2 ? 'Eraser' : tool
    if (t === 'Eyedropper') {
      color = '#' + hex(base[a.y * W + a.x])
      if (!e.altKey) tool = 'Pencil'
      return
    }
    if (t !== 'Pan') selection = undefined
    drag = {
      a,
      last: a,
      tool: t,
      frame: [...base],
      ink: t === 'Eraser' ? 0 : parseInt(color.slice(1), 16),
      pan: [e.clientX + view.scrollLeft, e.clientY + view.scrollTop],
    }
    move(e)
  }
  function move(e: PointerEvent) {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.size >= 2 && pinch) {
      zoom = Math.min(6, Math.max(1, distance() / pinch))
      return
    }
    position = point(e)
    if (!drag) return
    const { a, last, tool: t, frame, ink, pan } = drag
    if (t === 'Pan') {
      view.scrollTo(pan[0] - e.clientX, pan[1] - e.clientY)
      return
    }
    if (t === 'Select') {
      selection = bounds(a, position)
      return
    }
    if (t === 'Fill' && working) return
    const brush = t === 'Pencil' || t === 'Eraser'
    working = paint(brush ? frame : [...base], t, brush ? last : a, position, ink, mx, my)
    drag.last = position
  }
  function finish(e: PointerEvent) {
    touches.delete(e.pointerId)
    if (working && e.type !== 'pointercancel') commit(working)
    working = undefined
    drag = undefined
  }
  function copy() {
    if (!selection) return
    const { x, y, w, h } = selection
    buffer = {
      data: Array.from({ length: w * h }, (_, i) => base[(y + Math.floor(i / w)) * W + x + (i % w)]),
      w,
      h,
    }
    notify('Copied. Select a destination and paste.')
  }
  function paste() {
    if (!buffer) return
    const { x, y } = selection ?? position ?? { x: 0, y: 0 },
      f = [...base]
    const { data, w, h } = buffer
    for (let j = 0; j < h && j + y < H; j++)
      for (let i = 0; i < w && x + i < W; i++) f[(j + y) * W + x + i] = data[j * w + i]
    commit(f)
  }
  function clear() {
    if (!selection) {
      commit(blank())
      return
    }
    const { x, y, w, h } = selection,
      f = [...base]
    for (let j = y; j < y + h; j++) f.fill(0, j * W + x, j * W + x + w)
    selection = undefined
    commit(f)
  }
  async function magnify(factor: number, px?: number, py?: number) {
    const old = zoom,
      r = view.getBoundingClientRect(),
      x = px === undefined ? r.width / 2 : px - r.left,
      y = py === undefined ? r.height / 2 : py - r.top
    zoom = Math.max(1, Math.min(6, old * factor))
    await tick()
    view.scrollTo(((x + view.scrollLeft) * zoom) / old - x, ((y + view.scrollTop) * zoom) / old - y)
  }
  function frameOp(op: 'new' | 'copy' | 'delete' | 'left' | 'right') {
    const frames = [...clip.frames],
      delays = [...clip.delays]
    if (op === 'delete') {
      if (frames.length === 1) return
      frames.splice(index, 1)
      delays.splice(index, 1)
      index = Math.min(index, frames.length - 1)
    } else if (op === 'new' || op === 'copy') {
      if (frames.length >= MAX_FRAMES) return
      frames.splice(index + 1, 0, op === 'copy' ? frames[index] : pack(blank()))
      delays.splice(index + 1, 0, op === 'copy' ? delays[index] : 250)
      index++
    } else {
      const dest = index + (op === 'left' ? -1 : 1)
      if (dest < 0 || dest >= frames.length) return
      frames.splice(dest, 0, ...frames.splice(index, 1))
      delays.splice(dest, 0, ...delays.splice(index, 1))
      index = dest
    }
    update({ frames, delays })
  }
  export function key(e: KeyboardEvent) {
    if (preview) return
    const k = e.key.toUpperCase(),
      mod = e.ctrlKey || e.metaKey
    if (mod) {
      if (k === 'C' && selection) {
        e.preventDefault()
        copy()
      }
      if (k === 'V' && buffer) {
        e.preventDefault()
        paste()
      }
      return
    }
    if (k === ' ') {
      space = true
      e.preventDefault()
    }
    if (k === 'DELETE' || k === 'BACKSPACE') clear()
    if (k === 'ESCAPE') selection = undefined
    const chosen = tools.find((t) => t[1] === k)
    if (chosen) tool = chosen[0]
  }
</script>

<svelte:window
  on:keyup={(e) => {
    if (e.code === 'Space') space = false
  }}
  on:blur={() => (space = false)}
/>
<div class="toolrow row">
  {#each tools as [name, key, Icon]}
    <button
      class="icon"
      class:active={tool === name}
      aria-pressed={tool === name}
      aria-label={name}
      title="{name} ({key})"
      on:click={() => (tool = name)}
    >
      <svelte:component this={Icon} />
    </button>
  {/each}
  <i></i>
  <button class="icon" class:active={mx} title="Mirror left and right" on:click={() => (mx = !mx)}>
    <FlipHorizontal2 />
  </button>
  <button class="icon" class:active={my} title="Mirror top and bottom" on:click={() => (my = !my)}>
    <FlipVertical2 />
  </button>
  <button class="icon" class:active={grid} title="Pixel grid" on:click={() => (grid = !grid)}>
    <Grid3x3 />
  </button>
  <button
    class="icon"
    class:active={onion}
    title="Onion skin · show previous frame"
    on:click={() => (onion = !onion)}
  >
    <Layers />
  </button>
  {#if selection}<button class="icon" title="Copy selection" on:click={copy}><Copy /></button>{/if}
  {#if buffer}<button class="icon" title="Paste selection" on:click={paste}>
      <ClipboardPaste />
    </button>{/if}
  <button class="icon" title="Clear {selection ? 'selection' : 'frame'}" on:click={clear}>
    <Trash2 />
  </button>
  <div class="grow"></div>
  <button class="icon" title="Zoom out" disabled={zoom <= 1} on:click={() => magnify(0.8)}>
    <ZoomOut />
  </button>
  <button class="zoom" title="Reset zoom" on:click={() => (zoom = 1)}>{Number(zoom.toFixed(2))}×</button>
  <button class="icon" title="Zoom in" disabled={zoom >= 6} on:click={() => magnify(1.25)}>
    <ZoomIn />
  </button>
</div>
{#if preview}
  <Matrix mode="led" frame={preview} label="Private animation preview" />
{:else}
  <div
    class="viewport"
    bind:this={view}
    on:wheel|nonpassive={(e) => {
      if (e.ctrlKey || e.metaKey || zoom > 1) {
        e.preventDefault()
        magnify(e.deltaY < 0 ? 1.25 : 0.8, e.clientX, e.clientY)
      }
    }}
  >
    <div
      class="board"
      bind:this={board}
      style:width="{zoom * 100}%"
      class:pan={space || tool === 'Pan'}
      role="application"
      aria-label="Draw pixels. Right-click to erase."
      on:contextmenu|preventDefault
      on:pointerdown={start}
      on:pointermove={move}
      on:pointerup={finish}
      on:pointercancel={finish}
      on:pointerleave={() => (position = undefined)}
    >
      <Matrix
        frame={working ?? base}
        ghost={onion && index > 0 ? unpack(clip.frames[index - 1]) : undefined}
        mode={grid ? 'grid' : 'flat'}
        label="Pixel editor"
      />
      {#if selection}<span
          class="selection"
          style:left="{(selection.x / W) * 100}%"
          style:top="{(selection.y / H) * 100}%"
          style:width="{(selection.w / W) * 100}%"
          style:height="{(selection.h / H) * 100}%"
        ></span>{/if}
    </div>
  </div>
{/if}
<div class="palette row">
  <label class="pick" style:background={color} title="Custom color">
    <input aria-label="Custom color" type="color" bind:value={color} /><Paintbrush />
  </label>
  <input
    class="hex"
    aria-label="Brush hex"
    maxlength="7"
    value={color}
    on:change={(e) => {
      const v = e.currentTarget.value
      if (/^#[0-9a-f]{6}$/i.test(v)) color = v
      else e.currentTarget.value = color
    }}
  />
  <i></i>
  {#each palette as c}<button
      title={c}
      aria-label="Color {c}"
      class="swatch"
      class:chosen={color === c}
      style:background={c}
      on:click={() => (color = c)}
    ></button>{/each}
  <div class="grow"></div>
  <span class="micro coords">{position ? `X ${position.x}  Y ${position.y}` : '96 × 16'}</span>
</div>
<div class="film row">
  <span class="micro">Frames</span>
  <div class="strip row" bind:this={strip}>
    {#each clip.frames as frame, i}
      <button
        class="frame"
        class:chosen={i === index}
        title="Frame {i + 1} · {clip.delays[i]}ms"
        on:click={() => {
          index = i
          selection = undefined
        }}
      >
        <span>{String(i + 1).padStart(2, '0')}</span><Matrix {frame} />
      </button>
    {/each}
  </div>
  <button
    class="icon outline"
    title="Add blank frame"
    disabled={clip.frames.length >= MAX_FRAMES}
    on:click={() => frameOp('new')}
  >
    <Plus />
  </button>
  <button
    class="icon"
    title="Duplicate frame"
    disabled={clip.frames.length >= MAX_FRAMES}
    on:click={() => frameOp('copy')}
  >
    <Copy />
  </button>
  <button
    class="icon"
    title="Delete frame"
    disabled={clip.frames.length === 1}
    on:click={() => frameOp('delete')}
  >
    <Trash2 />
  </button>
  <button class="icon" title="Move frame earlier" disabled={!index} on:click={() => frameOp('left')}>
    <ChevronLeft />
  </button>
  <button
    class="icon"
    title="Move frame later"
    disabled={index === clip.frames.length - 1}
    on:click={() => frameOp('right')}
  >
    <ChevronRight />
  </button>
  <div class="grow"></div>
  <button class="subtle" title="Replace frames with an image or GIF" on:click={importFile}>
    <Upload /> Import
  </button>
</div>

<style>
  .viewport {
    width: 100%;
    overflow: auto;
    aspect-ratio: 6;
    background: #060709;
    overscroll-behavior: contain;
  }
  .board {
    touch-action: none;
    cursor: crosshair;
    position: relative;
    user-select: none;
  }
  .board.pan {
    cursor: grab;
  }
  .selection {
    position: absolute;
    outline: 1px dashed white;
    pointer-events: none;
    background: #ff4dd620;
  }
  .toolrow,
  .palette,
  .film {
    gap: 3px;
    overflow-x: auto;
    scrollbar-width: thin;
    padding: 6px 0;
  }
  .toolrow {
    padding-top: 0;
  }
  .toolrow button,
  .film button {
    flex-shrink: 0;
  }
  i {
    width: 1px;
    min-width: 1px;
    height: 18px;
    background: var(--line);
    margin: 0 7px;
  }
  .zoom,
  .hex,
  .frame span {
    font: 11px var(--mono);
    color: var(--dim);
  }
  .zoom {
    padding: 0 4px;
  }
  .palette {
    padding: 11px 1px;
    gap: 6px;
  }
  .hex {
    width: 67px;
    padding: 3px;
    background: transparent;
    border: none;
    font-size: 12px;
    text-transform: uppercase;
  }
  .swatch,
  .pick {
    width: 23px;
    min-width: 20px;
    min-height: 0;
    height: 23px;
    border-radius: 2px;
    padding: 0;
    flex-shrink: 0;
    outline: 1px solid #ffffff1a;
    outline-offset: -1px;
    position: relative;
  }
  .swatch:hover,
  .swatch.chosen,
  .swatch:focus-visible,
  .pick:focus-within {
    outline: 1px solid white;
    outline-offset: 2px;
  }
  .pick {
    height: 28px;
    width: 29px;
    display: grid;
    place-items: center;
    color: #fff;
  }
  .pick input {
    position: absolute;
    inset: 0;
    opacity: 0;
    cursor: pointer;
    height: 100%;
  }
  .coords {
    white-space: pre;
  }
  .film {
    border-top: 1px solid var(--rule);
    padding-top: 10px;
    gap: 5px;
  }
  .film .micro {
    margin-right: 8px;
  }
  .strip {
    position: relative;
    overflow: auto;
    min-width: 95px;
    gap: 5px;
  }
  .frame {
    background: #08090c;
    gap: 5px;
    border: 1px solid var(--line);
    padding: 5px;
    width: 98px;
    height: 34px;
  }
  .frame span {
    font-size: 10px;
  }
  .frame.chosen {
    border-color: var(--pink);
  }
  .frame.chosen span {
    color: var(--pink);
  }
  .frame :global(canvas) {
    width: 62px;
  }
  @media (max-width: 900px) {
    .coords {
      display: none;
    }
    .strip {
      min-width: 140px;
      width: 100%;
    }
    .film {
      flex-wrap: wrap;
    }
    .toolrow,
    .film {
      gap: 4px;
    }
    .swatch {
      width: 26px;
      height: 26px;
    }
    .palette,
    .toolrow {
      flex-wrap: wrap;
    }
    .toolrow .grow {
      display: none;
    }
    .film .subtle {
      padding: 0 3px;
    }
  }
</style>
