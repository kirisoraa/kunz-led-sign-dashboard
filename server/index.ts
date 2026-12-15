import Fastify from 'fastify'
import websocket from '@fastify/websocket'
import serve from '@fastify/static'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { FPS } from '../shared/model.ts'
import { Output, Player } from './player.ts'
import { Store, Conflict, requestSchema, textFields } from './store.ts'
import { raster } from './media.ts'

const env = process.env,
  directory = resolve(env.DATA_DIR || 'data')
mkdirSync(directory, { recursive: true })
const store = new Store(resolve(directory, 'kunz.sqlite'))
const output = new Output(env.SIGN_URL, Number(env.BRIGHTNESS || 0.25)),
  player = new Player()
const app = Fastify({ bodyLimit: 1_000_000 })
await app.register(websocket, { options: { maxPayload: 1024 } })
if (existsSync('dist')) await app.register(serve, { root: resolve('dist') })
app.addHook('onRequest', async (req, reply) => {
  if (!req.url.startsWith('/api/')) return
  reply.header('cache-control', 'no-store')
  const origin = req.headers.origin
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host))
    return reply.code(403).send({ message: 'Use the dashboard origin.' })
})
function broadcast(value: unknown) {
  const sockets = app.websocketServer.clients
  if (!sockets.size) return
  const text = JSON.stringify(value)
  for (const ws of sockets)
    if (ws.readyState === 1) {
      if (ws.bufferedAmount > 4_000_000) ws.terminate()
      else ws.send(text)
    }
}
function publish() {
  const live = player.live(output.status, app.websocketServer.clients.size)
  broadcast({ live })
  void output.send(player.frame, live.frame, store.state.mirror)
}
app.get('/api/live', { websocket: true }, (socket) => {
  socket.send(
    JSON.stringify({
      state: store.state,
      live: player.live(output.status, app.websocketServer.clients.size),
    }),
  )
  socket.on('message', () => socket.close(1008))
})
app.get('/api/state', async () => store.state)
app.get('/api/clip/:id', async (req, reply) => {
  const c = store.show.clips.find((c) => c.id === (req.params as { id: string }).id)
  return c || reply.code(404).send({ message: 'Clip no longer exists.' })
})
app.post('/api/change', async (req, reply) => {
  const parsed = requestSchema.safeParse(req.body)
  if (!parsed.success)
    return reply.code(400).send({ message: 'Check the clip name, text, frame timing and duration.' })
  try {
    const id = store.apply(parsed.data.change, parsed.data.revision)
    player.tick(store.show)
    broadcast({ state: store.state })
    publish()
    return { id, revision: store.revision }
  } catch (e) {
    if (e instanceof Conflict) return reply.code(409).send({ message: e.message })
    console.error(e)
    return reply.code(400).send({ message: 'Could not save. Check library capacity and try again.' })
  }
})
app.post('/api/control', async (req, reply) => {
  const parsed = z
    .object({ action: z.enum(['play', 'pause', 'next', 'previous', 'jump']), id: z.string().optional() })
    .safeParse(req.body)
  if (!parsed.success) return reply.code(400).send({ message: 'Invalid playback control.' })
  player.tick(store.show, performance.now(), parsed.data.action, parsed.data.id)
  publish()
  return { ok: true }
})
app.post('/api/raster', async (req, reply) => {
  const parsed = textFields.safeParse(req.body)
  return parsed.success
    ? raster(parsed.data)
    : reply.code(400).send({ message: 'Invalid text settings.' })
})
await app.listen({ host: env.HOST || '127.0.0.1', port: Number(env.PORT || 3000) })
console.log(`Kunz LED • ${app.listeningOrigin} • ${env.SIGN_URL || 'simulator'}`)
player.tick(store.show)
publish()
const timer = setInterval(() => {
  player.tick(store.show)
  publish()
}, 1000 / FPS)
async function close() {
  clearInterval(timer)
  await app.close()
  store.db.close()
}
process.once('SIGINT', close)
process.once('SIGTERM', close)
