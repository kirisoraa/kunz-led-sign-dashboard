export function mix(a: number, b: number, t: number) {
  let c = 0
  for (let k = 0; k <= 16; k += 8)
    c |= Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t) << k
  return c
}
export function noise(n: number) {
  const a = Math.sin(n * 198.1 + 1.1) * 32154.289
  return a - Math.floor(a)
}
