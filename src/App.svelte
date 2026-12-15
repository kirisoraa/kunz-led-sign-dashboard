<script lang="ts">
  import { onMount, tick } from 'svelte'
  import {
    Library,
    History,
    Keyboard,
    Users,
    Plus,
    X,
    Grid3x3,
    Image,
    Type,
    Sparkles,
    Clock3,
    ChevronRight,
    Trash2,
    Copy,
    RotateCcw,
    ArrowUpRight,
    Check,
    Search,
    Upload,
    Monitor,
  } from '@lucide/svelte'
  import {
    kinds,
    newClip,
    type Live,
    type State,
    type Change,
    type Clip,
    type Kind,
  } from '../shared/model.ts'
  import { getClip, subscribe, request, RequestError } from './api'
  import Timeline from './Timeline.svelte'
  import Editor from './Editor.svelte'
  import Thumbnail from './Thumbnail.svelte'
  import Matrix from './Matrix.svelte'
  const options = [
    ['Pixels', 'Pixel art', 'Draw a picture or animate multiple frames', Grid3x3],
    ['Text', 'Text', 'Static or scrolling, English and Hebrew', Type],
    ['Import', 'Image or GIF', 'Convert artwork to 96 × 16 pixels', Image],
    ['Effect', 'Effect', 'Game of Life, synthwave, jellyfish and more', Sparkles],
    ['Clock', 'Clock', 'Local time with animated equalizer', Clock3],
  ] as const
  const shortcuts = [
    ['B / E', 'Pencil / eraser'],
    ['F / I', 'Fill / eyedropper'],
    ['L / R / O', 'Line / rectangle / ellipse'],
    ['S', 'Select a region'],
    ['Ctrl C / V', 'Copy / paste selection'],
    ['Delete', 'Clear selection or frame'],
    ['Space + drag', 'Pan when zoomed'],
    ['Ctrl + wheel', 'Zoom'],
    ['Ctrl Z / Shift Z', 'Undo / redo'],
    ['Ctrl S', 'Save clip'],
  ]
  type Page =
    | 'Add clip'
    | 'Library'
    | 'History'
    | 'Keyboard shortcuts'
    | 'Import image'
    | 'Unsaved changes'
    | 'Save conflict'
    | 'Restore snapshot'
    | 'Delete clip'
  let state: State,
    live: Live,
    connected = false,
    dirty = false,
    busy = false,
    loading = false,
    original: Clip | undefined,
    editor: Editor
  let page: Page | undefined,
    dialog: HTMLDialogElement,
    message = '',
    timeout: number,
    confirmAction = () => {},
    confirmText = '',
    error = ''
  let filter = '',
    kind = '',
    hover = '',
    file: File | undefined,
    fit = 'contain',
    replacing = false,
    uploading = false,
    converted: Pick<Clip, 'frames' | 'delays'> | undefined
  let pending: Clip,
    selectionRequest = 0,
    importRequest = 0,
    initialized = false
  $: items =
    state?.clips.filter(
      (c) =>
        (!kind || c.kind === kind) &&
        `${c.name} ${c.author}`.toLowerCase().includes(filter.toLowerCase()),
    ) ?? []
  $: stale = !!original?.id && state?.clips.find((c) => c.id === original?.id)?.rev !== original?.rev
  function notify(text: string) {
    message = text
    clearTimeout(timeout)
    timeout = window.setTimeout(() => (message = ''), 3200)
  }
  function fail(e: unknown) {
    const reason = e instanceof Error ? e.message : 'Could not reach the server.'
    if (page) error = reason
    else notify(reason)
  }
  function setEditor(clip?: Clip) {
    selectionRequest++
    original = clip
    dirty = !!clip && !clip.id
    loading = false
  }
  async function load(id: string, remix = false) {
    const token = ++selectionRequest
    loading = true
    try {
      const c = await getClip(id)
      if (token !== selectionRequest) return
      setEditor(remix ? { ...c, id: '', rev: '', name: c.name.slice(0, 41) + ' remix', author: '' } : c)
    } catch (e) {
      if (token === selectionRequest) fail(e)
    } finally {
      if (token === selectionRequest) loading = false
    }
  }
  onMount(() =>
    subscribe(
      (msg) => {
        connected = true
        if (msg.live) live = msg.live
        if (msg.state) {
          state = msg.state
          if (!initialized) {
            initialized = true
            const id = state.order.includes('cat') ? 'cat' : state.order[0]
            if (id) load(id)
          } else if (
            original?.id &&
            !dirty &&
            !busy &&
            !loading &&
            state.clips.find((c) => c.id === original?.id)?.rev !== original.rev
          ) {
            if (state.clips.some((c) => c.id === original?.id)) load(original.id)
            else setEditor()
          }
        }
      },
      () => (connected = false),
    ),
  )
  async function open(next: Page) {
    error = ''
    page = next
    if (page === 'Library') {
      filter = ''
      kind = ''
      hover = ''
    }
    await tick()
    if (!dialog.open) dialog.showModal()
    dialog.scrollTop = 0
  }
  function close() {
    dialog.close()
    page = undefined
    error = ''
    importRequest++
  }
  function confirm(next: Page, text: string, fn: () => void) {
    confirmText = text
    confirmAction = fn
    open(next)
  }
  function protect(action: () => void) {
    if (busy) return
    if (dirty)
      confirm(
        'Unsaved changes',
        'Discard your private draft? Your last save will stay in the library.',
        () => {
          close()
          action()
        },
      )
    else {
      close()
      action()
    }
  }
  function choose(id: string, remix = false) {
    if (id === original?.id && !remix && !stale) {
      close()
      return
    }
    protect(() => load(id, remix))
  }
  function create(type: Kind | 'Import') {
    protect(() => {
      if (type === 'Import') startUpload(false)
      else setEditor(newClip(type))
    })
  }
  async function change(change: Change, focus = false) {
    if (busy) return
    if (!connected) {
      fail(new Error('Reconnecting. Try saving again shortly.'))
      return
    }
    busy = true
    error = ''
    try {
      const result = await request<{ id?: string; revision: number }>('change', {
        revision: state.revision,
        change,
      })
      if (state.revision < result.revision) state = await request<State>('state')
      if (change.op === 'save' && result.id) {
        if (focus || (original?.id === result.id && !dirty)) {
          close()
          await load(result.id)
        }
        notify(focus ? 'Saved to the shared library.' : 'Duration updated.')
      } else if (change.op === 'delete' || change.op === 'restore') {
        if (change.op === 'restore' || (change.op === 'delete' && original?.id === change.id)) {
          setEditor()
          if (state.order.length) await load(state.order[0])
        }
        close()
        notify(change.op === 'restore' ? 'Snapshot restored.' : 'Deleted from library and timeline.')
      } else if (page === 'Library') notify('Timeline updated.')
    } catch (e) {
      if (e instanceof RequestError && e.status === 409 && change.op === 'save' && focus) {
        pending = change.clip
        open('Save conflict')
      } else fail(e)
    } finally {
      busy = false
    }
  }
  function save(clip: Clip) {
    change({ op: 'save', clip }, true)
  }
  function move(id: string, step: number) {
    const order = [...state.order],
      i = order.indexOf(id)
    if (i < 0) order.push(id)
    else {
      order.splice(i, 1)
      if (step) order.splice(i + step, 0, id)
    }
    change({ op: 'order', order })
  }
  function startUpload(replace: boolean) {
    file = undefined
    fit = 'contain'
    replacing = replace
    converted = undefined
    uploading = false
    open('Import image')
  }
  async function convert(next?: File) {
    file = next
    converted = undefined
    uploading = false
    error = ''
    const token = ++importRequest
    if (!next) return
    if (next.size > 8 * 1024 * 1024) {
      error = 'Choose a file smaller than 8 MB.'
      return
    }
    uploading = true
    try {
      const { readImage } = await import('./import')
      const data = await readImage(next, fit)
      if (token === importRequest) converted = data
    } catch (e) {
      if (token === importRequest) fail(e)
    } finally {
      if (token === importRequest) uploading = false
    }
  }
  function useUpload() {
    if (!converted || !file) return
    if (replacing) editor.replaceFrames(converted)
    else
      setEditor({
        ...newClip('Pixels'),
        ...converted,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 48),
        duration: Math.min(
          300,
          Math.max(8, Math.ceil(converted.delays.reduce((a, b) => a + b, 0) / 1000)),
        ),
      })
    close()
  }
  function keys(e: KeyboardEvent) {
    if (page || !state || busy) return
    if ((e.metaKey || e.ctrlKey) && e.key === 's') e.preventDefault()
    if (original) editor?.shortcut(e)
  }
</script>

<svelte:window
  on:keydown={keys}
  on:beforeunload={(e) => {
    if (dirty) {
      e.preventDefault()
      e.returnValue = true
    }
  }}
/>
<header>
  <div class="mast row shell">
    <div class="brand row">
      <strong>K</strong><span>kunz.im</span><b>/</b>
      <h1>led studio</h1>
    </div>
    <div
      class="status row"
      class:offline={!connected || live?.status === 'Offline'}
      title={live?.status === 'Simulator'
        ? 'Simulator only. No frames sent to the door.'
        : 'Sign connection'}
    >
      {#if live?.status === 'Simulator' && connected}<Monitor />{:else}<i></i>{/if}
      {connected
        ? live?.status === 'Simulator'
          ? 'Simulator'
          : `Sign ${live?.status.toLowerCase()}`
        : state
          ? 'Reconnecting'
          : 'Connecting'}
    </div>
    <nav class="row" aria-label="Workspace">
      <button disabled={!state} on:click={() => open('Library')} title="Library">
        <Library /><span>Library</span>
      </button>
      <button disabled={!state} on:click={() => open('History')} title="History">
        <History /><span>History</span>
      </button>
      <button class="icon" on:click={() => open('Keyboard shortcuts')} title="Keyboard shortcuts">
        <Keyboard />
      </button>
    </nav>
  </div>
</header>
<main class="shell">
  {#if state && live}
    {#if !connected || live.status === 'Offline'}<div class="notice" role="alert">
        {connected
          ? 'Sign offline. The server is retrying. Preview shows scheduled output.'
          : 'Server disconnected. Your draft is safe in this tab. Retrying…'}
      </div>{/if}
    <Timeline
      {state}
      {live}
      selected={original?.id ?? ''}
      add={() => open('Add clip')}
      {choose}
      {change}
      {notify}
      {dirty}
    />
    {#if original}
      {#key original}
        <Editor
          bind:this={editor}
          {original}
          bind:dirty
          {stale}
          busy={busy || loading}
          {save}
          {move}
          {notify}
          order={state.order}
          upload={() => startUpload(true)}
        />
      {/key}
    {:else if !loading}
      <div class="placeholder">
        <p>Select a timeline clip to edit it, or start a new one.</p>
        <button class="primary" on:click={() => open('Add clip')}><Plus />Add clip</button>
      </div>
    {/if}
    <footer class="row">
      <span>kunz.im <b>//</b> led studio</span>
      <div class="grow"></div>
      <Users />{live.clients} connected
    </footer>
  {:else}
    <div class="placeholder" role="status">Connecting to the playback server…</div>
  {/if}
</main>
{#if message && !page}<div class="toast" role="status">{message}</div>{/if}
<dialog bind:this={dialog} aria-label={page} on:cancel|preventDefault={close}>
  <div class="dialoghead row">
    <h2>{page}</h2>
    <div class="grow"></div>
    <button class="icon" title="Close" on:click={close}><X /></button>
  </div>
  {#if page === 'Add clip'}
    {#each options as [type, title, details, Icon]}
      <button class="option" on:click={() => create(type)}>
        <svelte:component this={Icon} /><span>
          <strong>{title}</strong><small>{details}</small>
        </span><ChevronRight />
      </button>
    {/each}
    <button class="option" on:click={() => open('Library')}>
      <Library /><span>
        <strong>From library</strong><small>Reuse or remix a saved clip</small>
      </span><ArrowUpRight />
    </button>
  {:else if page === 'Library'}
    <div class="row filters">
      <Search /><input
        placeholder="Search name or creator"
        aria-label="Search library"
        bind:value={filter}
      /><select aria-label="Filter type" bind:value={kind}>
        <option value="">All types</option>{#each kinds as k}<option>{k}</option>{/each}
      </select>
    </div>
    {#each items as item (item.id)}
      {@const included = state.order.includes(item.id)}
      <div class="libraryrow row">
        <button
          class="libitem"
          title="Edit {item.name}"
          on:mouseenter={() => (hover = item.id)}
          on:mouseleave={() => (hover = '')}
          on:click={() => choose(item.id)}
        >
          <div class="mini"><Thumbnail {item} hover={hover === item.id} /></div>
          <span class="ellipsis">
            {item.name}<small class="ellipsis">{item.author || 'Anonymous'} · {item.duration}s</small>
          </span>
        </button>
        <button
          class="icon"
          disabled={included || busy}
          title={included ? 'Already on timeline' : 'Add to timeline'}
          on:click={() => move(item.id, 1)}
        >
          {#if included}<Check />{:else}<Plus />{/if}
        </button>
        <button class="icon" title="Remix {item.name}" on:click={() => choose(item.id, true)}>
          <Copy />
        </button>
        <button
          class="icon"
          title="Delete {item.name}"
          on:click={() =>
            confirm(
              'Delete clip',
              `Remove “${item.name}” from the shared library and timeline?${dirty && original?.id === item.id ? ' This also discards your draft.' : ''}`,
              () => change({ op: 'delete', id: item.id }),
            )}
        >
          <Trash2 />
        </button>
      </div>
    {:else}<p>
        {state.clips.length ? 'No clips match your search.' : 'Your saved clips will appear here.'}
      </p>{/each}
  {:else if page === 'History'}
    <p>Restore the entire library and timeline to a previous save. The last 30 snapshots are kept.</p>
    {#each state.history as h}
      <button
        class="option"
        on:click={() =>
          confirm(
            'Restore snapshot',
            `Restore the shared library and timeline to “${h.label}”?${dirty ? ' Your unsaved draft will be discarded.' : ''}`,
            () => change({ op: 'restore', id: h.id }),
          )}
      >
        <RotateCcw /><span>{h.label}<small>{new Date(h.at).toLocaleString()}</small></span><ChevronRight
        />
      </button>
    {:else}<p>No previous saves yet.</p>{/each}
  {:else if page === 'Keyboard shortcuts'}
    {#each shortcuts as [key, action]}<div class="shortcut row">
        {action}
        <div class="grow"></div>
        <kbd>{key}</kbd>
      </div>{/each}
  {:else if page === 'Import image'}
    <p>JPEG, PNG, WebP or GIF. Up to 8 MB and 80 frames.</p>
    <input
      aria-label="Choose image"
      type="file"
      accept="image/jpeg,image/png,image/webp,image/gif"
      on:change={(e) => convert(e.currentTarget.files?.[0])}
    />
    <label class="fit">
      Fit<select
        bind:value={fit}
        on:change={(e) => {
          fit = e.currentTarget.value
          convert(file)
        }}
      >
        <option value="contain">Fit inside</option><option value="cover">Crop to fill</option><option
          value="fill"
        >
          Stretch
        </option>
      </select>
    </label>
    {#if uploading}<p>Converting…</p>{:else if converted}<Matrix
        mode="led"
        frame={converted.frames[0]}
      />
      <p>{converted.frames.length} frame(s) · Preview at sign resolution</p>{/if}
    <div class="buttons row">
      <button class="primary" disabled={!converted || uploading} on:click={useUpload}>
        <Upload />{replacing ? 'Replace frames' : 'Use image'}
      </button>
    </div>
  {:else if page === 'Save conflict'}
    <p>
      Someone else changed this clip while you were editing. Keep both versions or replace their changes.
    </p>
    <div class="buttons row">
      <button
        disabled={!state.clips.some((c) => c.id === pending.id) || busy}
        on:click={() => change({ op: 'save', clip: pending, overwrite: true }, true)}
      >
        Overwrite
      </button><button
        class="primary"
        disabled={busy}
        on:click={() => save({ ...pending, id: '', rev: '' })}
      >
        Save as new
      </button>
    </div>
  {:else if page}
    <p>{confirmText}</p>
    <div class="buttons row">
      <button on:click={close}>Cancel</button><button
        class="primary"
        disabled={busy}
        on:click={confirmAction}
      >
        {page === 'Unsaved changes' ? 'Discard draft' : page}
      </button>
    </div>
  {/if}
  {#if error}<div class="notice" role="alert">{error}</div>{:else if message}<div
      class="hint"
      role="status"
    >
      {message}
    </div>{/if}
</dialog>
