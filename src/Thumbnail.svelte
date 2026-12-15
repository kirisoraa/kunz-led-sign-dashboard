<script lang="ts">
  import { onDestroy } from 'svelte'
  import type { Summary } from '../shared/model.ts'
  import { render } from '../shared/render.ts'
  import Matrix from './Matrix.svelte'
  import { getClip, getRaster } from './api'
  export let item: Summary
  export let hover: boolean
  let timer: number,
    version = 0,
    frame: number[] | undefined
  async function run(active: boolean, id: string) {
    const v = ++version
    clearInterval(timer)
    frame = undefined
    if (!active) return
    try {
      const clip = await getClip(id),
        r = clip.kind === 'Text' ? await getRaster(clip) : undefined
      if (version !== v) return
      let t = 0
      timer = window.setInterval(() => {
        t = (t + 0.25) % clip.duration
        frame = render(clip, t, r)
      }, 250)
    } catch {
      /* The saved thumbnail is still usable while reconnecting. */
    }
  }
  $: run(hover, item.id)
  onDestroy(() => {
    version++
    clearInterval(timer)
  })
</script>

<Matrix frame={frame ?? item.thumb} label={item.name} />
