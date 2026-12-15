import { blank, newClip, pack, W, type Frame, type Show } from './model.ts'

// Tiny hand-lettered display face for the clock and Arcade text.
export const glyphs: Record<string, string> = {
  A: '0e11111f111111',
  B: '1e11111e11111e',
  C: '0f10101010100f',
  D: '1e11111111111e',
  E: '1f10101e10101f',
  F: '1f10101e101010',
  G: '0f10101311110e',
  H: '1111111f111111',
  I: '1f04040404041f',
  J: '0702020212120c',
  K: '11121418141211',
  L: '1010101010101f',
  M: '111b1515111111',
  N: '11191915131311',
  O: '0e11111111110e',
  P: '1e11111e101010',
  Q: '0e11111115120d',
  R: '1e11111e141211',
  S: '0f10100e01011e',
  T: '1f040404040404',
  U: '1111111111110e',
  V: '11111111110a04',
  W: '1111111515150a',
  X: '11110a040a1111',
  Y: '11110a04040404',
  Z: '1f01020408101f',
  '0': '0e11111111110e',
  '1': '040c040404040e',
  '2': '0e11010204081f',
  '3': '1e01010e01011e',
  '4': '02060a121f0202',
  '5': '1f10101e01011e',
  '6': '0e10101e11110e',
  '7': '1f010204080808',
  '8': '0e11110e11110e',
  '9': '0e11110f01010e',
  ':': '00000400000400',
  '!': '04040404040004',
  '?': '0e110102040004',
  '-': '0000001f000000',
  '.': '00000000000c0c',
  ' ': '00000000000000',
}
export function glyph(char: string, x: number, y: number, draw: (x: number, y: number) => void) {
  const rows = glyphs[char] ?? glyphs['?']
  for (let j = 0; j < 7; j++)
    for (let i = 0; i < 5; i++)
      if (parseInt(rows.slice(j * 2, j * 2 + 2), 16) & (16 >> i)) draw(x + i, y + j)
}
function star(f: Frame, x: number, y: number, color: number, rays = false) {
  f[y * W + x] = color
  if (rays) for (const d of [-W, W, 1, -1]) f[y * W + x + d] = color
}
export function logo(step = 0) {
  const f = blank()
  const ink = [
    0xffe8fb, 0xffcbf6, 0xff92eb, 0xff6fdc, 0xff4dd6, 0xff37ba, 0xf823a8, 0xe71998, 0xcd1283, 0xb20e78,
  ]
  for (const side of [false, true]) {
    const put = (x: number, y: number, c: number) => {
      f[y * W + (side ? 95 - x : x)] = c
    }
    for (let x = 0; x < 31; x++) {
      const ridge = Math.max(
        0,
        Math.min(Math.abs(x - 7) + 3, Math.abs(x - 15) + 7, Math.abs(x - 1) + 6, Math.abs(x - 23) + 11),
      )
      for (let y = ridge; y < 16; y++)
        put(x, y, y === ridge ? 0x8251ed : y < ridge + 3 ? 0x431b95 : 0x210b58)
      const near = Math.min(Math.abs(x - 2) + 8, Math.abs(x - 12) + 10, Math.abs(x - 19) + 13)
      for (let y = near; y < 16; y++)
        put(x, y, y === near ? 0xf52da7 : y === near + 1 ? 0x900f75 : 0x380e57)
    }
  }
  const letters = [
    '',
    '111000111'.repeat(9) + '011111110',
    '111000111111100111111100111111110111111111111111011111111001111111001111111000111111000111',
    '111111111111111111000001111000011110000111100001111000011110000111100000111111111111111111',
  ]
  for (let n = 0; n < 4; n++)
    for (let y = 0; y < 10; y++)
      for (let x = 0; x < 9; x++) {
        const on =
          n === 0
            ? x < 3 ||
              (x >= 3 + Math.floor(Math.abs(y - 4.5) * 0.65) &&
                x <= 5 + Math.floor(Math.abs(y - 4.5) * 0.65))
            : letters[n][9 * y + x] === '1'
        if (!on) continue
        const i = (y + 2) * W + 26 + n * 12 + x
        f[i + 2 * W + 1] = 0x660d8d
        f[i + W] = 0xa019b5
        f[i] = ink[y]
      }
  const stars = [
    [2, 2],
    [11, 2],
    [17, 4],
    [22, 1],
    [20, 8],
    [76, 3],
    [86, 1],
    [92, 4],
    [80, 8],
    [73, 7],
    [13, 6],
    [83, 5],
  ]
  stars.forEach(([x, y], i) =>
    star(f, x, y, [0x67ecff, 0xffcc55, 0xfe60d3, 0xffffff][i % 4], (i + step) % 4 === 2),
  )
  return f
}
function sprite(f: Frame, x: number, y: number, art: string[], colors: Record<string, number>) {
  art.forEach((row, b) =>
    [...row].forEach((c, a) => {
      if (c in colors) f[(b + y) * W + x + a] = colors[c]
    }),
  )
}
export function cat(step: number) {
  const f = blank(),
    y = step === 2 ? 1 : 0
  const colors = { a: 0x7bf7ee, b: 0x2a9da8, p: 0xff6ebd, w: 0xfffbe6, o: 0xffa73d, l: 0x9868ff }
  sprite(
    f,
    37,
    1 + y,
    [
      '..aa..........aa.....',
      '..apa........apa.....',
      '..appa......appa.....',
      '..aaaaaaaaaaaaaa.....',
      '.aaaaaaaaaaaaaaaa....',
      step === 1 ? '.aaa...aaaa...aaa....' : '.aaaa.aaaaaa.aaaa....',
      '.aappaaawwaaaappaa...',
      'aaaaaaaappaaaaaaaa...',
      '..aaaaaaaaaaaaaa...aa',
      '...baawwwwwaaab...aa.',
      '....aawwwwwwaaa..aa..',
      '....aawwwwwwaaaaaa...',
      '...bbbaabbbaaabbb....',
    ],
    colors,
  )
  sprite(
    f,
    8,
    2,
    [
      '.....llll....',
      '...llppppl...',
      '..lppppppll..',
      '..lpppplllloo',
      '..lplllooooo.',
      '..llooooool..',
      '.ooooooolll..',
      'oooooollll...',
      '...llllll....',
    ],
    colors,
  )
  sprite(
    f,
    77,
    2,
    ['...oo....', '..oo.....', '.ooo.....', '.ooo.....', '.oooo...o', '..oooooo.', '...oooo..'],
    colors,
  )
  sprite(f, 62, (step % 2) + 2, ['pp.pp', 'ppppp', '.ppp.', '..p..'], colors)
  ;[
    [3, 6],
    [9, 13],
    [20, 1],
    [25, 5],
    [31, 11],
    [35, 3],
    [68, 12],
    [72, 6],
    [88, 11],
    [92, 3],
    [24, 12],
    [60, 8],
  ].forEach(([x, z], i) => star(f, x, z, [colors.w, colors.l, colors.a][i % 3], (i + step) % 4 === 0))
  return f
}
export function initialShow(): Show {
  const clips = [
    {
      ...newClip('Pixels'),
      id: 'kunz',
      name: 'Kunz nights',
      duration: 10,
      frames: [0, 1, 2, 3].map((i) => pack(logo(i))),
      delays: [750, 750, 750, 750],
    },
    { ...newClip('Effect'), id: 'aurora', name: 'Aurora', duration: 7, transition: 'Fade' as const },
    {
      ...newClip('Pixels'),
      id: 'cat',
      name: 'Space cat',
      duration: 8,
      frames: [0, 1, 0, 2].map((i) => pack(cat(i))),
      delays: [1250, 250, 500, 500],
    },
    {
      ...newClip('Text'),
      id: 'welcome',
      name: 'Open night',
      text: 'OPEN NIGHT!',
      color: '#ffb443',
      duration: 6,
    },
    { ...newClip('Clock'), id: 'time', name: 'Local time', duration: 5, color: '#76eeff' },
  ].map((c) => ({ ...c, rev: 'initial', author: 'Kunz' }))
  return { clips, order: clips.map((c) => c.id), shuffle: false }
}
