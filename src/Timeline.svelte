<script lang="ts">
  import {
    Pause,
    Play,
    SkipBack,
    SkipForward,
    Shuffle,
    Repeat,
    Plus,
    ChevronUp,
    ChevronDown,
    GripVertical,
    Maximize2,
    Minimize2,
    AudioLines,
    FlipVertical2,
  } from '@lucide/svelte'
  import { tick } from 'svelte'
  import Matrix from './Matrix.svelte'
  import { time, request, getClip } from './api'
  import type { Clip, Live, State, Change, Control } from '../shared/model.ts'
  export let state: State
  export let live: Live
  export let selected: string
  export let add: () => void
  export let choose: (id: string) => void
  export let change: (change: Change) => void
  export let notify: (message: string) => void
  export let dirty: boolean
  let collapsed = false,
    expanded = false,
    dragging = '',
    target = '',
    resizing: { id: string; start: number; duration: number; scale: number } | undefined,
    seconds = 0
  $: clips = state.order.map((id) => state.clips.find((c) => c.id === id)!)
  let track: HTMLDivElement
  let initialSelection = true
  async function reveal(id: string) {
    await tick()
    // On a narrow screen start with the live clip in view. Subsequent intentional
    // selections reveal the editor target without following playback away from it.
    const node = track?.querySelector<HTMLElement>(initialSelection ? '.onair' : '.selected')
    initialSelection = false
    if (!id || !node) return
    if (
      node.offsetLeft < track.scrollLeft ||
      node.offsetLeft + node.offsetWidth > track.scrollLeft + track.clientWidth
    )
      track.scrollLeft = node.offsetLeft - 1
  }
  $: if (selected) reveal(selected)
  $: current = clips.find((c) => c.id === live.id)
  $: total = clips.reduce((n, c) => n + c.duration, 0)
  $: elapsed =
    live.elapsed +
    clips.slice(0, Math.max(0, state.order.indexOf(live.id))).reduce((n, c) => n + c.duration, 0)
  export async function control(action: Control, id?: string) {
    try {
      await request('control', { action, id })
    } catch {
      notify('Playback control failed. Check connection.')
    }
  }
  function drop(id: string) {
    const a = state.order.indexOf(dragging),
      b = state.order.indexOf(id)
    dragging = target = ''
    if (a === b || a < 0 || b < 0) return
    const order = [...state.order]
    order.splice(b, 0, ...order.splice(a, 1))
    change({ op: 'order', order })
  }
  function resize(e: PointerEvent, c: Pick<Clip, 'id' | 'duration'>) {
    if (dirty && selected === c.id) {
      notify('Save the current draft before resizing.')
      return
    }
    const el = e.currentTarget as HTMLElement
    el.setPointerCapture(e.pointerId)
    resizing = {
      id: c.id,
      start: e.clientX,
      duration: c.duration,
      scale: Math.max(5, el.parentElement!.clientWidth / c.duration),
    }
    seconds = c.duration
  }
  function adjust(e: PointerEvent) {
    if (!resizing) return
    seconds = Math.min(
      300,
      Math.max(
        1,
        Math.round((resizing.duration + (e.clientX - resizing.start) / resizing.scale) * 2) / 2,
      ),
    )
  }
  async function finish() {
    if (!resizing) return
    const { id, duration } = resizing
    resizing = undefined
    if (duration === seconds) return
    const value = seconds
    try {
      const clip = await getClip(id)
      if (clip.duration !== duration) throw Error()
      change({ op: 'save', clip: { ...clip, duration: value } })
    } catch {
      notify('Could not resize. Please try again.')
    }
  }
</script>

<svelte:window
  on:keydown={(e) => {
    if (e.key === 'Escape') expanded = false
  }}
/>
<section class="monitor" class:expanded aria-label="Program monitor">
  <div class="sectionbar">
    <AudioLines class="signal" />
    <h2>{live.playing ? 'Now playing' : 'Paused'}</h2>
    <span class="slash">//</span><span class="ellipsis clipname">
      {current?.name ?? 'Kunz fallback'}
    </span>
    <div class="grow"></div>
    <span class="micro specs">96 × 16 <b>·</b> 4 FPS</span>
    <button
      class="mirror"
      class:active={state.mirror}
      aria-pressed={state.mirror}
      aria-label="Mirror sign"
      title="Mirror the physical sign left to right. The preview stays unchanged."
      on:click={() => change({ op: 'mirror', value: !state.mirror })}
    >
      <FlipVertical2 /> Mirror<span>sign</span>
    </button>
    <button
      class="icon"
      title={expanded ? 'Exit full screen' : 'Expand monitor'}
      on:click={() => {
        expanded = !expanded
        collapsed = false
      }}
    >
      {#if expanded}<Minimize2 />{:else}<Maximize2 />{/if}
    </button>
    {#if !expanded}<button
        class="icon"
        title={collapsed ? 'Show monitor' : 'Collapse monitor'}
        on:click={() => (collapsed = !collapsed)}
      >
        {#if collapsed}<ChevronDown />{:else}<ChevronUp />{/if}
      </button>{/if}
  </div>
  {#if !collapsed}<div class="display">
      <Matrix mode="led" frame={live.frame} label="Current server output" />
    </div>{/if}
</section>
<section class="timeline" aria-label="Shared timeline">
  <div class="sectionbar controls">
    <h2>Timeline</h2>
    <span class="count">{clips.length} {clips.length === 1 ? 'clip' : 'clips'}</span>
    <div class="transport row">
      <button
        class="icon"
        title="Previous clip"
        disabled={!clips.length}
        on:click={() => control('previous')}
      >
        <SkipBack />
      </button>
      <button
        class="toggle icon"
        aria-label={live.playing ? 'Pause' : 'Play'}
        title={live.playing ? 'Pause shared playback' : 'Resume shared playback'}
        on:click={() => control(live.playing ? 'pause' : 'play')}
      >
        {#if live.playing}<Pause />{:else}<Play />{/if}
      </button>
      <button class="icon" title="Next clip" disabled={!clips.length} on:click={() => control('next')}>
        <SkipForward />
      </button>
      <span class="timer">
        {time(state.shuffle ? live.elapsed : elapsed)} <b>/</b>
        <span>{time(state.shuffle ? (current?.duration ?? 0) : total)}</span>
      </span>
    </div>
    <div class="grow"></div>
    <button
      class="mode"
      class:active={state.shuffle}
      aria-pressed={state.shuffle}
      title={state.shuffle ? 'Return to timeline order' : 'Shuffle playlist'}
      on:click={() => change({ op: 'shuffle', value: !state.shuffle })}
    >
      {#if state.shuffle}<Shuffle />Shuffle{:else}<Repeat />Loop{/if}
    </button>
    <button class="primary" on:click={add}><Plus />Add clip</button>
  </div>
  <div class="track row" bind:this={track}>
    {#each clips as c (c.id)}
      {@const active = c.id === live.id}
      <div
        class="segment"
        class:selected={selected === c.id}
        class:target={target === c.id && dragging !== c.id}
        class:onair={active}
        style:flex-grow={resizing?.id === c.id ? seconds : c.duration}
        role="group"
        aria-label={c.name}
        on:dragover|preventDefault={() => (target = c.id)}
        on:drop|preventDefault={() => drop(c.id)}
      >
        <button
          class="thumb"
          draggable="true"
          aria-pressed={selected === c.id}
          title="Edit {c.name} · Drag to reorder"
          on:click={() => choose(c.id)}
          on:dragstart={(e) => {
            dragging = c.id
            e.dataTransfer?.setData('text/plain', c.id)
          }}
          on:dragend={() => (dragging = target = '')}
        >
          <div class="picture"><Matrix frame={c.thumb} label={c.name} /></div>
          <div class="caption row">
            <GripVertical /><span class="ellipsis">{c.name}</span>
            <div class="grow"></div>
            <small>{resizing?.id === c.id ? seconds : c.duration}s</small>
          </div>
        </button>
        <button class="jump icon" title="Play {c.name} now" on:click={() => control('jump', c.id)}>
          <Play />
        </button>
        <div
          class="handle"
          role="separator"
          aria-orientation="vertical"
          title="Drag to change duration"
          on:pointerdown={(e) => resize(e, c)}
          on:pointermove={adjust}
          on:pointerup={finish}
          on:pointercancel={() => (resizing = undefined)}
        ></div>
        {#if active}<div
            class="playhead"
            style:left="{Math.min(99, (100 * live.elapsed) / c.duration)}%"
          ></div>{/if}
      </div>
    {:else}
      <button class="empty" on:click={add}>
        <Plus /> Add the first clip to replace the default Kunz animation.
      </button>
    {/each}
  </div>
</section>

<style>
  .monitor :global(.signal) {
    color: var(--pink);
    width: 20px;
    height: 20px;
  }
  .monitor .sectionbar {
    gap: 9px;
  }
  .monitor .icon + .icon {
    margin-left: -9px;
  }
  .clipname,
  .count {
    font: 12px var(--mono);
    color: var(--dim);
  }
  .mirror {
    padding: 0 8px;
    gap: 4px;
    flex-shrink: 0;
  }
  @media (max-width: 350px) {
    .monitor .slash,
    .monitor .clipname {
      display: none;
    }
  }
  .specs {
    letter-spacing: 0.04em;
  }
  .specs b {
    padding: 0 6px;
  }
  .display {
    position: relative;
    padding: 9px;
    background: #060709;
    border: 1px solid #272b35;
  }
  .display:before,
  .display:after {
    content: '';
    position: absolute;
    width: 9px;
    height: 9px;
    pointer-events: none;
  }
  .display:before {
    top: -1px;
    left: -1px;
    border-left: 1px solid #878c9c;
    border-top: 1px solid #878c9c;
  }
  .display:after {
    right: -1px;
    bottom: -1px;
    border-right: 1px solid #878c9c;
    border-bottom: 1px solid #878c9c;
  }
  .expanded {
    position: fixed;
    inset: 0;
    z-index: 8;
    background: var(--bg);
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 2vw;
  }
  .controls {
    position: relative;
    min-height: 65px;
  }
  .count {
    padding-left: 2px;
  }
  .transport {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    gap: 6px;
  }
  .transport :global(svg) {
    fill: currentColor;
    width: 15px;
    height: 15px;
  }
  .transport button {
    color: var(--fg);
  }
  .transport .toggle {
    background: var(--fg);
    border-radius: 50%;
    color: var(--bg);
    width: 34px;
    height: 34px;
  }
  .toggle:hover {
    background: var(--pink);
  }
  .timer {
    font: 12px var(--mono);
    margin-left: 9px;
    white-space: nowrap;
  }
  .timer b {
    color: #666c79;
    padding: 0 4px;
  }
  .timer span {
    color: var(--dim);
  }
  .mode {
    margin-right: 4px;
    color: var(--dim);
  }
  .track {
    position: relative;
    align-items: stretch;
    overflow-x: auto;
    gap: 5px;
    padding: 10px 1px 19px;
    margin-top: -6px;
    scrollbar-width: thin;
  }
  .segment {
    position: relative;
    flex-basis: 0;
    min-width: 145px;
    background: var(--panel);
    border: 1px solid var(--line);
    transition: border-color 0.15s;
  }
  .segment:hover {
    border-color: #737a8c;
  }
  .segment.selected {
    border-color: var(--pink);
    background: #2b1729;
  }
  .selected .caption {
    color: #ff9ce8;
  }
  .segment.target {
    border-color: #8dffea;
  }
  .thumb {
    display: block;
    padding: 0;
    border-radius: 0;
    width: 100%;
    text-align: left;
    cursor: grab;
  }
  .thumb:active {
    cursor: grabbing;
  }
  .picture {
    background: #060709;
    padding: 5px 10px;
    display: grid;
    place-items: center;
    height: 49px;
  }
  .picture :global(canvas) {
    max-height: 39px;
    max-width: 100%;
    width: auto;
    height: auto;
  }
  .caption {
    height: 30px;
    gap: 4px;
    font-size: 13px;
    font-weight: 500;
    padding: 0 11px 0 5px;
  }
  .caption :global(svg) {
    width: 13px;
    color: #9299a9;
  }
  .caption small {
    color: #bcc0cb;
    font: 11px var(--mono);
  }
  .jump {
    position: absolute;
    right: 9px;
    top: 4px;
    opacity: 0;
    background: var(--panel);
    border: 1px solid var(--line);
  }
  .segment:hover .jump,
  .jump:focus-visible {
    opacity: 1;
  }
  .handle {
    position: absolute;
    right: -3px;
    top: 0;
    width: 10px;
    height: 100%;
    cursor: ew-resize;
    touch-action: none;
  }
  .handle:hover {
    background: #ff4dd63b;
  }
  .playhead {
    width: 2px;
    background: var(--pink);
    position: absolute;
    top: -7px;
    bottom: -4px;
    pointer-events: none;
    transition: left 0.22s linear;
  }
  .playhead:before {
    content: '';
    position: absolute;
    top: -1px;
    left: -5px;
    width: 12px;
    height: 9px;
    background: var(--pink);
    clip-path: polygon(0 0, 100% 0, 100% 45%, 50% 100%, 0 45%);
  }
  .empty {
    width: 100%;
    border: 1px dashed var(--line);
    color: var(--dim);
    min-height: 70px;
  }
  @media (max-width: 740px) {
    .transport {
      position: static;
      transform: none;
      order: 4;
      width: 100%;
      justify-content: center;
    }
    .controls {
      flex-wrap: wrap;
      gap: 5px;
      padding: 12px 0;
    }
    .mirror span,
    .specs {
      display: none;
    }
    .display {
      padding: 3px;
    }
    .segment {
      min-width: 158px;
    }
    .monitor .sectionbar {
      gap: 6px;
    }
    .clipname {
      font-size: 11px;
    }
    .mode {
      padding: 0 4px;
    }
    .count {
      display: none;
    }
    .track {
      padding-bottom: 15px;
    }
    .jump {
      opacity: 1;
      height: 25px;
      width: 25px;
      right: 7px;
    }
    .timer {
      font-size: 11px;
    }
  }
</style>
