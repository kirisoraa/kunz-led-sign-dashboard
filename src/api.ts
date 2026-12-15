import type { Clip, State, Live } from '../shared/model.ts'
import type { Raster } from '../shared/render.ts'
export class RequestError extends Error {
  status = 0
}
export async function request<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch('/api/' + path, {
    signal: AbortSignal.timeout(10000),
    ...(body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  if (!r.ok) {
    const error = new RequestError(
      (await r.json().catch(() => null))?.message || 'Server unavailable. Try again.',
    )
    error.status = r.status
    throw error
  }
  return r.json()
}
export const getClip = (id: string) => request<Clip>('clip/' + id)
export const getRaster = ({ text, font, size, motion }: Clip) =>
  request<Raster>('raster', { text, font, size, motion })
export function subscribe(update: (msg: { state?: State; live?: Live }) => void, offline: () => void) {
  let ws: WebSocket,
    timeout: number,
    stopped = false
  function open() {
    ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/live`)
    function watchdog() {
      clearTimeout(timeout)
      timeout = window.setTimeout(() => ws.close(), 8000)
    }
    watchdog()
    ws.onmessage = (e) => {
      watchdog()
      update(JSON.parse(e.data))
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (!stopped) {
        offline()
        timeout = window.setTimeout(open, 1500)
      }
    }
  }
  open()
  return () => {
    stopped = true
    clearTimeout(timeout)
    ws.close()
  }
}
export const time = (seconds: number) =>
  `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${Math.floor(seconds % 60)
    .toString()
    .padStart(2, '0')}`
