import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { newClip, blank, pack, unpack, N } from '../shared/model.ts'
import { animationIndex, render, transition } from '../shared/render.ts'
import { initialShow } from '../shared/art.ts'
import { Store, Conflict, clipSchema } from '../server/store.ts'
import { Player, wireFrame, Output } from '../server/player.ts'
import { raster } from '../server/media.ts'
import { paint } from '../src/drawing.ts'

test('hardware mapping: column major, bottom first, no leading #, brightness limited', () => {
  const f = blank()
  f[0] = 0xff00ff
  f[N - 1] = 0x00ff00
  assert.deepEqual(unpack(pack(f)), f)
  const wire = wireFrame(f, 0.5)
  assert.equal(wire.length, 96)
  assert.ok(wire.every((x) => x.length === 16))
  assert.equal(wire[0][15], '800080')
  assert.equal(wire[95][0], '008000')
  assert.throws(() => new Output('', 2))
})
test('driver drops frames while busy and backs off on error', async (t) => {
  let requests = 0
  const paths: string[] = []
  const server = createServer((req, res) => {
    paths.push(req.url!)
    requests++
    req.resume()
    res.end(JSON.stringify({ status: requests === 1 ? 'error' : 'ok' }))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const out = new Output('http://127.0.0.1:' + address.port)
  await Promise.all([out.send(blank(), 'a'), out.send(blank(), 'b')])
  assert.equal(requests, 1)
  assert.equal(out.status, 'Offline')
  await out.send(blank(), 'c')
  assert.equal(requests, 1)
  out.next = 0
  await out.send(blank(), 'd')
  assert.equal(requests, 2)
  assert.equal(out.status, 'Online')
  await out.send(blank(), 'd')
  assert.equal(requests, 2)
  await out.send(blank(), 'd', false)
  await out.send(blank(), 'd', true)
  assert.deepEqual(paths, ['/update?mirror=1', '/update?mirror=1', '/update', '/update?mirror=1'])
})
test('mirror defaults on, persists and is independent of playlist history', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kunz-mirror-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const path = join(dir, 'db')
  const store = new Store(path)
  const initial = store.revision
  assert.equal(store.state.mirror, true)
  store.apply({ op: 'mirror', value: false }, initial)
  assert.equal(store.revision, initial)
  store.apply({ op: 'shuffle', value: true }, initial)
  store.apply({ op: 'restore', id: initial }, store.revision)
  assert.equal(store.state.mirror, false)
  store.db.close()
  const reopened = new Store(path)
  assert.equal(reopened.state.mirror, false)
  reopened.db.close()
})
test('all transition endpoints and timed ping-pong frames', () => {
  const a = blank(),
    b = blank().fill(0x335577)
  for (const mode of ['Fade', 'Dissolve', 'Wipe', 'Scatter', 'Slide'] as const) {
    assert.deepEqual(transition(a, b, mode, 0), a)
    assert.deepEqual(transition(a, b, mode, 1), b)
    assert.notDeepEqual(transition(a, b, mode, 0.5), a)
  }
  const clip = { ...newClip('Pixels'), pingpong: true, delays: [250, 500, 250] }
  assert.deepEqual(
    [0, 0.25, 0.5, 0.75, 1, 1.5].map((t) => animationIndex(clip, t)),
    [0, 1, 1, 2, 1, 0],
  )
})
test('pause, ordered playback, shuffle and fallback', () => {
  const p = new Player(0),
    s = initialShow()
  p.tick(s, 0)
  assert.equal(p.id, 'kunz')
  p.tick(s, 3000, 'pause')
  p.tick(s, 13000)
  assert.equal(p.elapsed, 3)
  p.tick(s, 13000, 'play')
  p.tick(s, 20000)
  assert.equal(p.id, 'aurora')
  p.tick(s, 20000, 'previous')
  assert.equal(p.id, 'kunz')
  s.shuffle = true
  const ids = new Set([p.id])
  for (let i = 0; i < 4; i++) {
    p.tick(s, 20000, 'next')
    ids.add(p.id)
  }
  assert.equal(ids.size, 5)
  s.order = []
  p.tick(s, 21000)
  assert.equal(p.id, '')
  assert.ok(p.frame.some(Boolean))
})
test('stale edits, restored versions, timeline-only removal, history pruning and restart', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kunz-test-'))
  t.after(() => rmSync(dir, { force: true, recursive: true }))
  const path = join(dir, 'db')
  const store = new Store(path)
  const c = store.show.clips[0],
    old = store.revision
  store.apply({ op: 'save', clip: { ...c, name: 'changed' } }, old)
  assert.throws(() => store.apply({ op: 'save', clip: c }, old), Conflict)
  assert.throws(() => store.apply({ op: 'order', order: [] }, old), Conflict)
  store.apply({ op: 'order', order: [] }, store.revision)
  assert.equal(store.show.clips.length, 5)
  store.apply({ op: 'delete', id: c.id }, store.revision)
  assert.equal(store.show.clips.length, 4)
  store.apply({ op: 'restore', id: old }, store.revision)
  assert.deepEqual(store.show.clips[0], c)
  for (let i = 0; i < 34; i++) store.apply({ op: 'shuffle', value: i % 2 === 1 }, store.revision)
  assert.equal(store.state.history.length, 30)
  assert.equal(store.db.prepare('SELECT count(*) n FROM versions').get()!.n, 5)
  store.db.close()
  const next = new Store(path)
  assert.deepEqual(next.show, store.show)
  next.db.close()
})
test('invalid media rejected and bilingual text renders', () => {
  assert.equal(clipSchema.safeParse({ ...newClip('Pixels'), frames: ['xx'] }).success, false)
  for (const text of ['קונץ', 'KUNZ', 'שלום kunz']) {
    const clip = { ...newClip('Text'), text }
    const frame = render(clip, 0, raster(clip))
    assert.equal(frame.length, N)
    assert.ok(frame.some(Boolean))
  }
})
test('drawing clips fill to edges and supports both mirror axes', () => {
  const p = { x: 0, y: 0 }
  const f = paint(blank(), 'Pencil', p, p, 1, true, true)
  assert.equal(f.filter(Boolean).length, 4)
  paint(f, 'Fill', { x: 1, y: 1 }, { x: 1, y: 1 }, 2, false, false)
  assert.equal(f.filter((k) => k === 2).length, N - 4)
})
