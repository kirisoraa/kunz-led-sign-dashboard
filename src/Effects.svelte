<script lang="ts">
  import { Dices } from '@lucide/svelte'
  import {
    defaultLife,
    effects,
    lifeName,
    lifePatterns,
    newClip,
    type Clip,
    type LifeOptions,
  } from '../shared/model.ts'
  import { render } from '../shared/render.ts'
  import Matrix from './Matrix.svelte'

  export let clip: Clip
  export let update: (patch: Partial<Clip>) => void
  const samples = effects.map((effect) => ({
    effect,
    frame: render({ ...newClip('Effect'), effect }, 1),
  }))
  $: life = clip.life ?? defaultLife
  $: tinted = !['Aurora', 'Synthwave', 'Fire', 'Rainbow'].includes(clip.effect)

  function choose(effect: Clip['effect']) {
    if (effect === clip.effect) return
    const name = !clip.id && clip.name === clip.effect ? effect : clip.name
    update({ effect, name })
  }
  function changeLife(patch: Partial<LifeOptions>) {
    update({ life: { ...life, ...patch } })
  }
</script>

<div class="controls">
  {#if clip.effect === lifeName}
    <label>
      Starting pattern
      <select
        value={life.pattern}
        on:change={(e) => changeLife({ pattern: e.currentTarget.value as LifeOptions['pattern'] })}
      >
        {#each lifePatterns as pattern}<option>{pattern}</option>{/each}
      </select>
    </label>
    {#if life.pattern === 'Random'}
      <label>
        Density · {life.density}%
        <input
          type="range"
          min="10"
          max="60"
          value={life.density}
          on:input={(e) => changeLife({ density: e.currentTarget.valueAsNumber })}
        />
      </label>
      <button
        class="outline"
        title="Start from another random board"
        on:click={() => changeLife({ seed: crypto.getRandomValues(new Uint32Array(1))[0] })}
      >
        <Dices />New seed
      </button>
    {/if}
  {/if}
  <label>
    Speed · {clip.speed}×
    <input
      type="range"
      min="0.25"
      max="4"
      step="0.25"
      value={clip.speed}
      on:input={(e) => update({ speed: e.currentTarget.valueAsNumber })}
    />
  </label>
  {#if tinted}
    <label class="tint">
      Color
      <input
        type="color"
        value={clip.color}
        on:input={(e) => update({ color: e.currentTarget.value })}
      />
    </label>
  {/if}
</div>
<div class="samples" role="group" aria-label="Choose an effect">
  {#each samples as { effect, frame }}
    <button
      class:active={clip.effect === effect}
      aria-pressed={clip.effect === effect}
      aria-label={effect}
      title={effect}
      on:click={() => choose(effect)}
    >
      <Matrix {frame} label={effect} />
      <span>{effect === lifeName ? 'Game of Life' : effect}</span>
    </button>
  {/each}
</div>

<style>
  .controls {
    display: flex;
    align-items: end;
    gap: 12px;
    flex-wrap: wrap;
    margin: 12px 0 16px;
  }
  .controls label {
    flex: 1 1 125px;
    max-width: 220px;
  }
  .controls .tint {
    flex: 0 0 65px;
  }
  .samples {
    display: grid;
    grid-template-columns: repeat(7, minmax(0, 1fr));
    gap: 6px;
  }
  .samples button {
    background: var(--panel);
    border-color: var(--line);
    color: var(--dim);
    padding: 5px;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
    font-size: 12px;
    font-weight: 500;
    border-radius: 0;
  }
  .samples button.active {
    color: var(--pink);
    border-color: var(--pink);
  }
  .samples span {
    white-space: normal;
  }
  @media (max-width: 1100px) {
    .samples {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }
  }
  @media (max-width: 600px) {
    .samples {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
    .controls {
      gap: 8px;
    }
    .controls label {
      flex-basis: 110px;
    }
    .controls button {
      padding-inline: 7px;
    }
  }
</style>
