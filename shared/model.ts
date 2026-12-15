export const W = 96,
  H = 16,
  N = W * H
export const FPS = 4,
  MAX_FRAMES = 80
export const kinds = ['Pixels', 'Text', 'Effect', 'Clock'] as const
export const lifeName = "Conway's Game of Life"
export const effects = [
  lifeName,
  'Kunz bounce',
  'Synthwave',
  'Jellyfish',
  'Meteor shower',
  'Lava lamp',
  'Oscilloscope',
  'Rule 30',
  'Aurora',
  'Plasma',
  'Rain',
  'Fire',
  'Starfield',
  'Rainbow',
] as const
export const lifePatterns = ['Random', 'Gliders', 'Pulsars', 'R-pentomino'] as const
export interface LifeOptions {
  pattern: (typeof lifePatterns)[number]
  density: number
  seed: number
}
export const defaultLife: LifeOptions = { pattern: 'Random', density: 32, seed: 42 }
export const transitions = ['Cut', 'Fade', 'Slide', 'Wipe', 'Dissolve', 'Scatter'] as const
export const fonts = ['Arcade', 'Silkscreen', 'Grotesk', 'Pixelify'] as const
export const motions = ['Still', 'Left', 'Right'] as const
export type Kind = (typeof kinds)[number]
export type Frame = number[]
export const blank = (): Frame => Array(N).fill(0)
export const hex = (v: number) => v.toString(16).padStart(6, '0')
export const pack = (f: Frame) => f.map(hex).join('')
export function unpack(s: string): Frame {
  const out = []
  for (let i = 0; i < s.length; i += 6) out.push(parseInt(s.slice(i, i + 6), 16))
  return out
}
export interface Clip {
  id: string
  rev: string
  name: string
  author: string
  kind: Kind
  duration: number
  transition: (typeof transitions)[number]
  fade: number
  frames: string[]
  delays: number[]
  pingpong: boolean
  text: string
  font: (typeof fonts)[number]
  size: number
  motion: (typeof motions)[number]
  color: string
  speed: number
  effect: (typeof effects)[number]
  life?: LifeOptions
  seconds: boolean
}
export function newClip(kind: Kind): Clip {
  return {
    id: '',
    rev: '',
    kind,
    name: kind === 'Effect' ? lifeName : `New ${kind.toLowerCase()}`,
    author: '',
    duration: 8,
    transition: 'Cut',
    fade: 1,
    frames: kind === 'Pixels' ? [pack(blank())] : [],
    delays: kind === 'Pixels' ? [250] : [],
    pingpong: false,
    text: 'Hello Kunz!',
    font: 'Arcade',
    size: 12,
    motion: 'Still',
    color: '#ff4dd6',
    speed: 1,
    effect: kind === 'Effect' ? lifeName : 'Aurora',
    seconds: false,
  }
}
export interface Show {
  clips: Clip[]
  order: string[]
  shuffle: boolean
}
export type Summary = Omit<Clip, 'frames'> & { thumb: string }
export interface State {
  revision: number
  mirror: boolean
  clips: Summary[]
  order: string[]
  shuffle: boolean
  history: { id: number; label: string; at: number }[]
}
export interface Live {
  id: string
  elapsed: number
  playing: boolean
  frame: string
  status: 'Simulator' | 'Connecting' | 'Online' | 'Offline'
  clients: number
}
export type Change =
  | { op: 'save'; clip: Clip; overwrite?: boolean }
  | { op: 'order'; order: string[] }
  | { op: 'delete'; id: string }
  | { op: 'shuffle'; value: boolean }
  | { op: 'mirror'; value: boolean }
  | { op: 'restore'; id: number }
export type Control = 'play' | 'pause' | 'next' | 'previous' | 'jump'
