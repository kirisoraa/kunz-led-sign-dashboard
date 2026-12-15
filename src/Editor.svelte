<script lang="ts">
  import {
    Undo2,
    Redo2,
    Play,
    Square,
    Save,
    Copy,
    Scissors,
    MoveLeft,
    MoveRight,
    ArrowUpRight,
  } from '@lucide/svelte'
  import { onDestroy, onMount } from 'svelte'
  import { FPS, lifeName, fonts, motions, transitions, type Clip, type Frame } from '../shared/model.ts'
  import Effects from './Effects.svelte'
  import { render, type Raster } from '../shared/render.ts'
  import { getRaster } from './api'
  import Matrix from './Matrix.svelte'
  import Pixels from './Pixels.svelte'
  export let original: Clip
  export let dirty: boolean
  export let busy: boolean
  export let save: (clip: Clip) => void
  export let notify: (text: string) => void
  export let upload: () => void
  export let move: (id: string, step: number) => void
  export let order: string[]
  export let stale: boolean
  let draft: Clip = original,
    index = 0,
    undo: Clip[] = [],
    redo: Clip[] = []
  let pixels: Pixels,
    playing = false,
    seconds = 0,
    timer: number,
    raster: Raster | undefined,
    requestId = 0,
    debounce: number
  $: pos = order.indexOf(draft.id)
  $: dirty = draft !== original || !draft.id
  $: if (index >= draft.frames.length && index > 0) index = Math.max(0, draft.frames.length - 1)
  $: if (draft.kind === 'Text') loadRaster(draft.text, draft.font, draft.size, draft.motion)
  $: preview = playing || draft.kind !== 'Pixels' ? render(draft, seconds, raster) : undefined
  function loadRaster(..._key: unknown[]) {
    clearTimeout(debounce)
    const token = ++requestId
    debounce = window.setTimeout(async () => {
      try {
        const r = await getRaster(draft)
        if (token === requestId) raster = r
      } catch {
        notify('Could not preview text. Check your connection.')
      }
    }, 90)
  }
  function stop() {
    clearInterval(timer)
    playing = false
    seconds = 0
  }
  function toggle() {
    if (playing) {
      stop()
      return
    }
    playing = true
    const start = performance.now()
    timer = window.setInterval(
      () => (seconds = ((performance.now() - start) / 1000) % draft.duration),
      250,
    )
  }
  onMount(() => {
    if (draft.kind === 'Effect' && !matchMedia('(prefers-reduced-motion: reduce)').matches) toggle()
  })
  onDestroy(() => {
    clearTimeout(debounce)
    stop()
  })
  function update(patch: Partial<Clip>) {
    undo = [...undo.slice(-149), draft]
    redo = []
    draft = { ...draft, ...patch }
    if (playing && (patch.life || patch.effect)) {
      stop()
      toggle()
    }
  }
  function back() {
    if (undo.length) {
      redo = [...redo, draft]
      draft = undo.at(-1)!
      undo = undo.slice(0, -1)
    }
  }
  function forward() {
    if (redo.length) {
      undo = [...undo, draft]
      draft = redo.at(-1)!
      redo = redo.slice(0, -1)
    }
  }
  export function replaceFrames(data: Pick<Clip, 'frames' | 'delays'>) {
    stop()
    index = 0
    update(data)
  }
  export function shortcut(e: KeyboardEvent) {
    const key = e.key.toLowerCase()
    if (e.ctrlKey || e.metaKey) {
      if (key === 's') {
        e.preventDefault()
        if (dirty && !busy) save(draft)
        return
      }
      if (key === 'z' || key === 'y') {
        e.preventDefault()
        if (key === 'y' || e.shiftKey) forward()
        else back()
        return
      }
    }
    if ((e.target as Element)?.closest('input,textarea,select,button:focus-visible')) return
    if (draft.kind === 'Pixels') pixels?.key(e)
  }
  function delay(v: number) {
    const delays = [...draft.delays]
    delays[index] = v
    update({ delays })
  }
  function numeric(e: Event, lo: number, hi: number) {
    const el = e.currentTarget as HTMLInputElement
    const n = Math.max(lo, Math.min(hi, Number(el.value) || lo))
    el.value = String(n)
    return n
  }
</script>

<section class="editor" aria-label="Clip editor">
  <div class="sectionbar">
    <h2>Edit clip</h2>
    <span class="slash">//</span><span class="clipname ellipsis">{draft.name || 'Untitled'}</span>
    {#if stale}<span class="warn">Changed elsewhere</span>{:else if dirty}<span class="warn">
        Unsaved
      </span>{/if}
    <div class="grow"></div>
    <div class="row actions">
      <button class="icon" title="Undo (Ctrl Z)" disabled={!undo.length} on:click={back}>
        <Undo2 />
      </button>
      <button class="icon" title="Redo (Ctrl Shift Z)" disabled={!redo.length} on:click={forward}>
        <Redo2 />
      </button>
      <button
        class="outline"
        class:active={playing}
        title="Preview only on this device"
        on:click={toggle}
      >
        {#if playing}<Square />{:else}<Play />{/if}{playing ? 'Stop' : 'Preview'}
      </button>
      {#if draft.id && pos < 0 && !dirty && !stale}<button
          class="outline"
          on:click={() => move(draft.id, 1)}
        >
          Add to loop
        </button>{/if}
      {#if dirty && draft.id}<button
          class="subtle"
          on:click={() => {
            draft = original
            undo = []
            redo = []
            stop()
          }}
        >
          Discard
        </button>{/if}
      <button
        class="primary"
        disabled={busy || !dirty || !draft.name.trim() || (draft.kind === 'Text' && !draft.text.trim())}
        on:click={() => save(draft)}
      >
        {#if draft.id}<Save />{busy ? 'Saving…' : 'Save clip'}{:else}{busy ? 'Saving…' : 'Save to loop'}
          <ArrowUpRight />{/if}
      </button>
    </div>
  </div>
  <div class="workspace" inert={busy}>
    <div class="art">
      {#if draft.kind === 'Pixels'}
        <Pixels
          bind:this={pixels}
          clip={draft}
          bind:index
          {update}
          {preview}
          {notify}
          importFile={upload}
        />
      {:else}
        <div class="row kindline">
          <span class="micro">{draft.kind === 'Effect' ? draft.effect : `${draft.kind} preview`}</span>
          {#if draft.kind === 'Effect' && (draft.effect === lifeName || draft.effect === 'Rule 30')}
            <span class="micro">Gen {Math.floor(seconds * draft.speed * FPS)}</span>
          {/if}
          <div class="grow"></div>
          <span class="micro">Private draft</span>
        </div>
        {#if preview}<Matrix frame={preview} mode="led" label="Private draft preview" />{/if}
        {#if draft.kind === 'Effect'}
          <Effects clip={draft} {update} />
        {:else}
          <div class="fields">
            {#if draft.kind === 'Text'}
              <label class="wide">
                Message<input
                  dir="auto"
                  maxlength="160"
                  value={draft.text}
                  on:input={(e) => update({ text: e.currentTarget.value })}
                />
              </label>
              <label>
                Font<select
                  value={draft.font}
                  on:change={(e) => update({ font: e.currentTarget.value as Clip['font'] })}
                >
                  {#each fonts as value}<option>{value}</option>{/each}
                </select>
              </label>
              <label>
                Size (px)<input
                  type="number"
                  min="7"
                  max="16"
                  value={draft.size}
                  on:change={(e) => update({ size: Math.round(numeric(e, 7, 16)) })}
                />
              </label>
              <label>
                Scroll<select
                  value={draft.motion}
                  on:change={(e) => update({ motion: e.currentTarget.value as Clip['motion'] })}
                >
                  {#each motions as value}<option>{value}</option>{/each}
                </select>
              </label>
            {:else}
              <label class="check">
                <input
                  type="checkbox"
                  checked={draft.seconds}
                  on:change={(e) => update({ seconds: e.currentTarget.checked })}
                /> Show seconds
              </label>
              <span class="hint">Uses the server’s local time.</span>
            {/if}
            <label>
              Color<input
                type="color"
                value={draft.color}
                on:input={(e) => update({ color: e.currentTarget.value })}
              />
            </label>
            {#if draft.kind === 'Text' && draft.motion !== 'Still'}<label>
                Speed · {draft.speed}×<input
                  type="range"
                  min="0.25"
                  max="4"
                  step="0.25"
                  value={draft.speed}
                  on:input={(e) => update({ speed: e.currentTarget.valueAsNumber })}
                />
              </label>{/if}
            {#if draft.kind === 'Text' && draft.motion === 'Still' && draft.text.length > 16}<span
                class="hint wide"
              >
                Long messages fit best with scrolling enabled.
              </span>{/if}
          </div>
        {/if}
      {/if}
    </div>
    <aside>
      <div class="row settings">
        <span class="micro">Clip settings</span>
        <div class="grow"></div>
        {#if pos >= 0}
          <button
            class="icon"
            title="Move clip earlier"
            disabled={pos === 0}
            on:click={() => move(draft.id, -1)}
          >
            <MoveLeft />
          </button>
          <button
            class="icon"
            title="Move clip later"
            disabled={pos === order.length - 1}
            on:click={() => move(draft.id, 1)}
          >
            <MoveRight />
          </button>
        {/if}
        <button
          class="icon"
          title="Remix as a new clip"
          disabled={busy}
          on:click={() => save({ ...draft, id: '', rev: '', name: draft.name.slice(0, 41) + ' remix' })}
        >
          <Copy />
        </button>
        {#if pos >= 0}<button
            class="icon"
            title="Remove from timeline, keep in library"
            on:click={() => move(draft.id, 0)}
          >
            <Scissors />
          </button>{/if}
      </div>
      <div class="props">
        <label class="wide">
          Name<input
            maxlength="48"
            value={draft.name}
            on:input={(e) => update({ name: e.currentTarget.value })}
          />
        </label>
        <label>
          Duration (s)<input
            type="number"
            min="1"
            max="300"
            step="0.5"
            value={draft.duration}
            on:change={(e) => update({ duration: numeric(e, 1, 300) })}
          />
        </label>
        <label>
          Transition<select
            value={draft.transition}
            on:change={(e) => update({ transition: e.currentTarget.value as Clip['transition'] })}
          >
            {#each transitions as v}<option>{v}</option>{/each}
          </select>
        </label>
        {#if draft.transition !== 'Cut'}<label class="wide">
            Transition time (s)<input
              type="number"
              min="0.25"
              max="5"
              step="0.25"
              value={draft.fade}
              on:change={(e) => update({ fade: numeric(e, 0.25, 5) })}
            />
          </label>{/if}
        {#if draft.kind === 'Pixels'}
          <label>
            Frame (ms)<input
              type="number"
              min="250"
              max="10000"
              step="50"
              value={draft.delays[index]}
              on:change={(e) => delay(Math.round(numeric(e, 250, 10000)))}
            />
          </label>
          <label>
            Playback<select
              value={draft.pingpong ? 'Ping-pong' : 'Loop'}
              on:change={(e) => update({ pingpong: e.currentTarget.value === 'Ping-pong' })}
            >
              <option>Loop</option><option>Ping-pong</option>
            </select>
          </label>
        {/if}
        <label class="wide">
          Creator <span>(optional)</span><input
            value={draft.author}
            maxlength="32"
            placeholder="Anonymous"
            on:input={(e) => update({ author: e.currentTarget.value })}
          />
        </label>
      </div>
    </aside>
  </div>
</section>

<style>
  .editor {
    border-top: 1px solid var(--line);
    padding-bottom: 20px;
  }
  .editor .sectionbar {
    min-height: 62px;
  }
  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(255px, 22vw, 310px);
    gap: 22px;
  }
  .art {
    min-width: 0;
  }
  aside {
    border-left: 1px solid var(--line);
    padding-left: 20px;
  }
  .settings {
    height: 32px;
    margin-bottom: 7px;
    gap: 0;
  }
  .settings button {
    width: 29px;
  }
  .props,
  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .fields {
    grid-template-columns: repeat(auto-fit, minmax(113px, 1fr));
    padding-top: 14px;
    align-items: end;
  }
  .wide {
    grid-column: 1/-1;
  }
  .kindline {
    min-height: 37px;
    flex-wrap: wrap;
  }
  .actions {
    gap: 5px;
  }
  .actions .outline {
    margin-left: 6px;
  }
  .warn {
    color: #ffca72;
    font: 11px var(--mono);
  }
  .clipname {
    font-size: 15px;
  }
  @media (max-width: 880px) {
    .workspace {
      display: block;
    }
    aside {
      border: 0;
      padding: 0;
      margin-top: 14px;
    }
    .editor .sectionbar {
      flex-wrap: wrap;
      gap: 7px;
      padding: 12px 0;
    }
    .clipname {
      max-width: 40vw;
    }
    .actions {
      overflow: auto;
      width: 100%;
    }
    .actions button {
      flex-shrink: 0;
    }
    .actions .primary {
      margin-left: auto;
    }
    .settings button {
      width: 42px;
    }
    .props {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
