import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Store, clipSchema } from '../server/store.ts'
import { defaultLife, effects, H, W, N, newClip } from '../shared/model.ts'
import { render } from '../shared/render.ts'
import { lifeStep, seedLife } from '../shared/automata.ts'

const alive = (cells: Uint8Array) => Array.from(cells, Boolean)

test('Life uses simultaneous B3/S23 updates across both seams', () => {
  const horizontal = new Uint8Array(N),
    vertical = new Uint8Array(N)
  horizontal[W - 1] = horizontal[0] = horizontal[1] = 1
  vertical[N - W] = vertical[0] = vertical[W] = 1
  const next = lifeStep(horizontal)
  assert.deepEqual(alive(next), alive(vertical))
  assert.deepEqual(alive(lifeStep(next)), alive(horizontal))
  assert.equal(next[0], 2)
  assert.equal(next[W], 1)
  const crowded = new Uint8Array(N).fill(1)
  assert.equal(lifeStep(crowded).some(Boolean), false)
})

test('pulsars have period three and gliders travel one cell diagonally in four generations', () => {
  const pulsars = seedLife({ ...defaultLife, pattern: 'Pulsars' })
  assert.notDeepEqual(alive(lifeStep(pulsars)), alive(pulsars))
  assert.deepEqual(alive(lifeStep(lifeStep(lifeStep(pulsars)))), alive(pulsars))
  const gliders = seedLife({ ...defaultLife, pattern: 'Gliders' })
  const expected = new Uint8Array(N)
  gliders.forEach((v, i) => {
    expected[((Math.floor(i / W) + 1) % H) * W + ((i + 1) % W)] = v
  })
  assert.deepEqual(alive(lifeStep(lifeStep(lifeStep(lifeStep(gliders))))), alive(expected))
})

test('Life follows elapsed time even when skipping ticks, editing a seed, or rewinding', () => {
  const clip = newClip('Effect')
  const initial = render(clip, 0)
  assert.deepEqual(render(clip, 0.249), initial)
  const first = render(clip, 0.25)
  assert.notDeepEqual(initial, first)
  for (let i = 2; i < 40; i++) render(clip, i / 4)
  assert.deepEqual(render(clip, 10), render({ ...clip, speed: 2 }, 5))
  assert.deepEqual(render(clip, 0), initial)
  assert.deepEqual(render(clip, 0.25), first)
  clip.life = { ...defaultLife, seed: 1234 }
  assert.notDeepEqual(render(clip, 0.25), first)
  assert.deepEqual(render(clip, 0.25), render({ ...clip }, 0.25))
})

test('a saved seed and density survive SQLite reload, and legacy effects need no new fields', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kunz-life-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const file = join(dir, 'db'),
    store = new Store(file)
  const clip = { ...newClip('Effect'), life: { ...defaultLife, seed: 4294967295, density: 26 } }
  const id = store.apply({ op: 'save', clip: clipSchema.parse(clip) }, store.revision)
  store.db.close()
  const reopened = new Store(file)
  const saved = reopened.show.clips.find((c) => c.id === id)!
  assert.deepEqual(render(saved, 3), render(clip, 3))
  assert.deepEqual(saved.life, clip.life)
  const legacy = reopened.show.clips.find((c) => c.id === 'aurora')!
  assert.equal(legacy.life, undefined)
  assert.ok(clipSchema.safeParse(legacy).success)
  assert.ok(!clipSchema.safeParse({ ...clip, life: { ...clip.life, density: 200 } }).success)
  reopened.db.close()
})

test('every effect animates and produces deterministic 96 × 16 RGB frames', () => {
  for (const effect of effects) {
    const clip = { ...newClip('Effect'), effect }
    const first = render(clip, 0)
    assert.notDeepEqual(render(clip, 0.25), first, effect)
    for (const t of [0, 1.25, 7.75, 3]) {
      const frame = render(clip, t)
      assert.equal(frame.length, N, effect)
      assert.ok(frame.some(Boolean), effect)
      assert.ok(
        frame.every((v) => Number.isInteger(v) && v >= 0 && v <= 0xffffff),
        effect,
      )
      assert.deepEqual(frame, render({ ...clip }, t), effect)
    }
  }
})
