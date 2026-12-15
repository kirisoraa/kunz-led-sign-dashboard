import { H, W, hex, pack, type Control, type Frame, type Live, type Show } from '../shared/model.ts'
import { logo } from '../shared/art.ts'
import { render, transition } from '../shared/render.ts'
import { mix } from '../shared/color.ts'
import { raster } from './media.ts'

export class Player {
  id = ''
  elapsed = 0
  playing = true
  frame = logo()
  outgoing?: Frame
  renderedRevision = ''
  last: number
  bag: string[] = []
  past: string[] = []
  sequence = ''
  firstCycle = true
  constructor(now = performance.now()) {
    this.last = now
  }
  select(id: string) {
    this.outgoing = this.playing ? this.frame : undefined
    this.renderedRevision = ''
    this.id = id
    this.elapsed = 0
  }
  advance(show: Show, back = false) {
    const { order } = show
    if (!order.length) return
    const i = order.indexOf(this.id)
    if (show.shuffle && order.length > 1) {
      if (back && this.past.length) {
        this.bag.unshift(this.id)
        this.select(this.past.pop()!)
        return
      }
      if (!this.bag.length) {
        this.bag = this.firstCycle ? order.filter((s) => s !== this.id) : [...order]
        this.firstCycle = false
        for (let j = this.bag.length - 1; j > 0; j--) {
          const r = Math.floor(Math.random() * (j + 1))
          ;[this.bag[r], this.bag[j]] = [this.bag[j], this.bag[r]]
        }
        if (this.bag[0] === this.id) [this.bag[0], this.bag[1]] = [this.bag[1], this.bag[0]]
      }
      this.past = [...this.past.slice(-99), this.id]
      this.select(this.bag.shift()!)
    } else this.select(order[(i + (back ? -1 : 1) + order.length) % order.length])
  }
  tick(show: Show, now = performance.now(), action?: Control, target?: string) {
    const sequence = JSON.stringify([show.shuffle, show.order])
    if (sequence !== this.sequence) {
      this.sequence = sequence
      this.bag = []
      this.past = []
      this.firstCycle = true
    }
    if (this.playing) this.elapsed += (now - this.last) / 1000
    this.last = now
    if (!show.order.includes(this.id) && this.id !== (show.order[0] ?? ''))
      this.select(show.order[0] ?? '')
    if (action === 'pause' || action === 'play') this.playing = action === 'play'
    if (action === 'jump' && target && show.order.includes(target)) {
      this.select(target)
      this.bag = []
      this.past = []
      this.firstCycle = true
      this.playing = true
    }
    if (action === 'previous' || action === 'next') this.advance(show, action === 'previous')
    const current = () => show.clips.find((c) => c.id === this.id)
    let c = current()
    if (!c) {
      this.elapsed %= 8
      this.frame = logo(Math.floor(this.elapsed))
      return
    }
    if (this.elapsed >= c.duration) {
      const overrun = this.elapsed - c.duration
      this.advance(show)
      c = current()!
      if (overrun < 0.5) this.elapsed = overrun
    }
    if (this.playing || c.rev !== this.renderedRevision) {
      this.renderedRevision = c.rev
      const frame = render(c, this.elapsed, c.kind === 'Text' ? raster(c) : undefined)
      this.frame =
        this.outgoing && this.playing
          ? transition(
              this.outgoing,
              frame,
              c.transition,
              this.elapsed / Math.min(c.fade, c.duration / 2),
            )
          : frame
    }
  }
  live(status: Live['status'], clients: number): Live {
    return {
      id: this.id,
      elapsed: this.elapsed,
      playing: this.playing,
      frame: pack(this.frame),
      status,
      clients,
    }
  }
}

// The sign stores the long axis first and its short axis starts at the bottom.
export function wireFrame(frame: Frame, brightness: number) {
  return Array.from({ length: W }, (_, x) =>
    Array.from({ length: H }, (_, y) => hex(mix(0, frame[(H - 1 - y) * W + x], brightness))),
  )
}
export class Output {
  status: Live['status']
  url?: string
  brightness: number
  busy = false
  last = ''
  lastMirror?: boolean
  next = 0
  constructor(url?: string, brightness = 0.25) {
    if (!(brightness > 0 && brightness <= 1)) throw Error('BRIGHTNESS must be in (0,1]')
    this.brightness = brightness
    this.url = url
    this.status = url ? 'Connecting' : 'Simulator'
  }
  async send(frame: Frame, packed: string, mirror = true) {
    const now = Date.now()
    if (
      !this.url ||
      this.busy ||
      (now < this.next &&
        (this.status === 'Offline' || (this.last === packed && this.lastMirror === mirror)))
    )
      return
    this.busy = true
    try {
      const res = await fetch(new URL(mirror ? '/update?mirror=1' : '/update', this.url), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(wireFrame(frame, this.brightness)),
        signal: AbortSignal.timeout(2000),
      })
      if (!res.ok || ((await res.json()) as { status: string }).status !== 'ok')
        throw Error('Update refused')
      this.status = 'Online'
      this.last = packed
      this.lastMirror = mirror
      this.next = Date.now() + 5000
    } catch {
      this.status = 'Offline'
      this.next = Date.now() + 2500
    } finally {
      this.busy = false
    }
  }
}
