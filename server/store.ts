import { DatabaseSync } from 'node:sqlite'
import { randomUUID as uuid } from 'node:crypto'
import { z } from 'zod'
import { initialShow } from '../shared/art.ts'
import {
  effects,
  fonts,
  kinds,
  lifePatterns,
  MAX_FRAMES,
  motions,
  N,
  transitions,
  type Change,
  type Clip,
  type Show,
  type State,
} from '../shared/model.ts'
import { render } from '../shared/render.ts'
import { pack } from '../shared/model.ts'
import { raster } from './media.ts'

const id = z.string().max(64)
export const textFields = z.object({
  text: z.string().max(160),
  font: z.enum(fonts),
  size: z.int().min(7).max(16),
  motion: z.enum(motions),
})
export const clipSchema = textFields
  .extend({
    id,
    rev: id,
    name: z.string().trim().min(1).max(48),
    author: z.string().trim().max(32),
    kind: z.enum(kinds),
    duration: z.number().min(1).max(300),
    transition: z.enum(transitions),
    fade: z.number().min(0.25).max(5),
    frames: z
      .array(
        z
          .string()
          .length(N * 6)
          .regex(/^[0-9a-f]+$/i),
      )
      .max(MAX_FRAMES),
    delays: z.array(z.int().min(250).max(10000)).max(MAX_FRAMES),
    pingpong: z.boolean(),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    speed: z.number().min(0.25).max(4),
    effect: z.enum(effects),
    life: z
      .object({
        pattern: z.enum(lifePatterns),
        density: z.int().min(10).max(60),
        seed: z.int().min(0).max(0xffffffff),
      })
      .optional(),
    seconds: z.boolean(),
  })
  .refine(
    (c) =>
      c.frames.length === c.delays.length &&
      (c.kind === 'Pixels') === c.frames.length > 0 &&
      (c.kind !== 'Text' || !!c.text.trim()),
  )
export const requestSchema = z.object({
  revision: z.int(),
  change: z.discriminatedUnion('op', [
    z.object({ op: z.literal('save'), clip: clipSchema, overwrite: z.boolean().optional() }),
    z.object({ op: z.literal('order'), order: z.array(id).max(256) }),
    z.object({ op: z.literal('shuffle'), value: z.boolean() }),
    z.object({ op: z.literal('mirror'), value: z.boolean() }),
    z.object({ op: z.literal('delete'), id }),
    z.object({ op: z.literal('restore'), id: z.int() }),
  ]),
})
export class Conflict extends Error {}
interface Snapshot {
  revs: string[]
  order: string[]
  shuffle: boolean
}
export class Store {
  db: DatabaseSync
  show: Show
  revision: number
  state: State
  constructor(path: string) {
    this.db = new DatabaseSync(path)
    this.db.exec(`PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS versions (rev TEXT PRIMARY KEY, content TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS states (id INTEGER PRIMARY KEY, at INTEGER, label TEXT, snapshot TEXT NOT NULL)`)
    const row = this.db.prepare('SELECT * FROM states ORDER BY id DESC LIMIT 1').get()
    if (row) {
      this.show = this.read(row.snapshot as string)
      this.revision = Number(row.id)
    } else {
      this.show = initialShow()
      for (const c of this.show.clips) c.rev = uuid()
      this.revision = this.persist(this.show, 'Original loop', this.show.clips)
    }
    this.state = this.summarize()
  }
  read(json: string): Show {
    const { revs, order, shuffle }: Snapshot = JSON.parse(json)
    const lookup = this.db.prepare('SELECT content FROM versions WHERE rev=?')
    return { order, shuffle, clips: revs.map((r) => JSON.parse(lookup.get(r)!.content as string)) }
  }
  // Only changed media are written; retained states reference immutable versions.
  persist(show: Show, label: string, changed: Clip[]) {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const add = this.db.prepare('INSERT INTO versions VALUES (?,?)')
      for (const c of changed) add.run(c.rev, JSON.stringify(c))
      const snapshot: Snapshot = {
        order: show.order,
        shuffle: show.shuffle,
        revs: show.clips.map((c) => c.rev),
      }
      const result = this.db
        .prepare('INSERT INTO states(at,label,snapshot) VALUES(?,?,?)')
        .run(Date.now(), label, JSON.stringify(snapshot))
      this.db.exec(`DELETE FROM states WHERE id <= (SELECT MAX(id)-31 FROM states);
        DELETE FROM versions WHERE rev NOT IN (SELECT value FROM states,json_each(snapshot,'$.revs'));
        COMMIT`)
      return Number(result.lastInsertRowid)
    } catch (e) {
      this.db.exec('ROLLBACK')
      throw e
    }
  }
  summarize(): State {
    const { clips, order, shuffle } = this.show
    return {
      revision: this.revision,
      mirror: this.db.prepare("SELECT value FROM settings WHERE key='mirror'").get()?.value !== 0,
      order,
      shuffle,
      clips: clips.map((c) => {
        const { frames, ...info } = c
        return {
          ...info,
          thumb: frames[0] ?? pack(render(c, 0, c.kind === 'Text' ? raster(c) : undefined)),
        }
      }),
      history: this.db
        .prepare('SELECT id,at,label FROM states WHERE id<? ORDER BY id DESC')
        .all(this.revision) as State['history'],
    }
  }
  apply(change: Change, revision: number) {
    // Mounting orientation belongs to the sign, not to a playlist revision.
    if (change.op === 'mirror') {
      this.db
        .prepare("INSERT OR REPLACE INTO settings(key,value) VALUES ('mirror',?)")
        .run(Number(change.value))
      this.state = { ...this.state, mirror: change.value }
      return
    }
    if (change.op !== 'save' && revision !== this.revision)
      throw new Conflict('The playlist changed. Try again.')
    let show = { ...this.show, clips: [...this.show.clips] },
      label = '',
      saved: Clip | undefined
    const find = (id: string) => show.clips.find((c) => c.id === id)
    switch (change.op) {
      case 'save': {
        const c = change.clip,
          current = find(c.id)
        if (c.id && (!current || (!change.overwrite && current.rev !== c.rev)))
          throw new Conflict('This clip changed in another window.')
        saved = { ...c, id: c.id || uuid(), rev: uuid() }
        if (current) show.clips[show.clips.indexOf(current)] = saved
        else {
          if (show.clips.length >= 256) throw Error('Library full. Delete a clip first.')
          show.clips.unshift(saved)
          show.order = [...show.order, saved.id]
        }
        label = (current ? 'Edited ' : 'Added ') + saved.name
        break
      }
      case 'order': {
        if (new Set(change.order).size !== change.order.length || change.order.some((id) => !find(id)))
          throw Error('Invalid playlist')
        show.order = change.order
        label = 'Updated timeline'
        break
      }
      case 'delete': {
        const c = find(change.id)
        if (!c) throw Error('Unknown clip')
        show.clips = show.clips.filter((i) => i !== c)
        show.order = show.order.filter((i) => i !== c.id)
        label = 'Deleted ' + c.name
        break
      }
      case 'shuffle':
        show.shuffle = change.value
        label = change.value ? 'Enabled shuffle' : 'Disabled shuffle'
        break
      case 'restore': {
        const row = this.db.prepare('SELECT snapshot FROM states WHERE id=?').get(change.id)
        if (!row) throw new Conflict('Snapshot expired')
        show = this.read(row.snapshot as string)
        label = `Restored revision ${change.id}`
        break
      }
    }
    this.revision = this.persist(show, label, saved ? [saved] : [])
    this.show = show
    this.state = this.summarize()
    return saved?.id
  }
}
