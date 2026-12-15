// Run after npm run build. Always starts a disposable simulator, never the sign.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'kunz-ui-'))
const child = spawn(process.execPath, ['server/index.ts'], {
  env: { ...process.env, DATA_DIR: dir, PORT: '0', SIGN_URL: '', HOST: '127.0.0.1' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [line] = await once(child.stdout, 'data'),
    url = String(line).split(' • ')[1]
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const a = await browser.newPage({ viewport: { width: 1280, height: 800 } }),
    b = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  for (const p of [a, b]) {
    p.setDefaultTimeout(4000)
    p.on('pageerror', (e) => errors.push(e))
    p.on('console', (m) => {
      if (m.type() === 'error') console.warn(m.text())
    })
    await p.goto(url)
    await p.waitForSelector('.board')
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  const button = (p, name) => p.getByRole('button', { name, exact: true }),
    state = async () => (await fetch(url + '/api/state')).json()
  await button(a, 'Pause').click()
  await button(b, 'Play').waitFor()
  const mirror = (page, pressed) => page.getByRole('button', { name: 'Mirror sign', pressed })
  await mirror(a, true).click()
  await mirror(b, false).tap()
  await mirror(a, true).waitFor()
  assert.equal((await state()).mirror, true)
  console.log('Shared mirror toggle synchronized while paused')
  await button(a, 'Loop').click()
  await button(b, 'Shuffle').waitFor()
  await button(b, 'Shuffle').click()
  await button(a, 'Loop').waitFor()
  console.log('Connected desktop and phone; synchronized playback and shuffle')
  await a.locator('.board').click({ position: { x: 3, y: 3 } })
  await a.getByText('Unsaved', { exact: true }).waitFor()
  await a.keyboard.press('Control+z')
  assert.equal(await button(a, 'Save clip').isDisabled(), true)
  await a.keyboard.press('Control+Shift+z')
  await a.getByTitle('Duplicate frame').click()
  assert.equal(await a.locator('.frame').count(), 5)
  await a.getByLabel('Name', { exact: true }).fill('Desktop cat')
  await b.getByLabel('Name', { exact: true }).fill('Phone cat')
  assert.equal((await state()).revision, 3)
  await button(a, 'Save clip').click()
  await b.getByText('Changed elsewhere').waitFor()
  await button(b, 'Save clip').tap()
  await button(b, 'Save as new').tap()
  await a.locator('.thumb').filter({ hasText: 'Phone cat' }).waitFor()
  const saved = await state()
  assert.equal(saved.clips.length, 6)
  assert.equal(saved.clips.find((c) => c.id === 'cat').delays.length, 5)
  console.log('Private pixel editing, undo, duplicate, conflict recovery and save as new')
  await a.getByTitle('Remove from timeline', { exact: false }).click()
  await a.locator('.thumb').filter({ hasText: 'Desktop cat' }).waitFor({ state: 'hidden' })
  await a.getByTitle('Library', { exact: true }).click()
  await a.getByPlaceholder('Search name or creator').fill('Desktop')
  await a.getByTitle('Add to timeline', { exact: true }).click()
  await a.getByTitle('Already on timeline').waitFor()
  await a.keyboard.press('Escape')
  assert.equal((await state()).order.at(-1), 'cat')
  await a.getByTitle('History', { exact: true }).click()
  await a.locator('dialog .option').first().click()
  await button(a, 'Restore snapshot').click()
  await a.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal((await state()).order.includes('cat'), false)
  console.log('Library removal, reuse and restore')
  for (const [type, encoded, n] of [
    [
      'gif',
      'R0lGODlhBgABAIEAAP8AAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQACgAAACwAAAAABgABAAAIBgABCBwYEAAh+QQBMgABACwAAAAABgABAIEAAP8AAAAAAAAAAAAIBgABCBwYEAA7',
      2,
    ],
    [
      'png',
      'iVBORw0KGgoAAAANSUhEUgAAAAYAAAABCAIAAAByq0inAAAADElEQVR4nGP8z4AOABIUAQFvXLYdAAAAAElFTkSuQmCC',
      1,
    ],
  ]) {
    await button(a, 'Add clip').click()
    await a.getByText('Image or GIF', { exact: true }).click()
    await a.locator('input[type=file]').setInputFiles({
      name: `sample-${type}.${type}`,
      mimeType: `image/${type}`,
      buffer: Buffer.from(encoded, 'base64'),
    })
    await button(a, 'Use image').click()
    assert.equal(await a.locator('.frame').count(), n)
    await button(a, 'Save to loop').click()
    await button(a, 'Save clip').waitFor()
    const item = (await state()).clips[0]
    assert.equal(item.thumb.slice(0, 6), 'ff0000')
    assert.deepEqual(item.delays, n === 2 ? [250, 500] : [250])
  }
  console.log('GIF animation and PNG import')
  await button(a, 'Add clip').click()
  await a.getByText('Text', { exact: true }).click()
  await a.getByLabel('Message').fill('קונץ')
  await a.getByLabel('Scroll').selectOption('Right')
  await button(a, 'Save to loop').click()
  await button(a, 'Save clip').waitFor()
  assert.ok((await state()).clips[0].thumb.match(/[1-9a-f]/))
  await a.locator('.thumb').first().dragTo(a.locator('.thumb').nth(1))
  await a.waitForTimeout(200)
  assert.equal((await state()).order[1], 'kunz')
  console.log('Hebrew and timeline reordering')
  const beforeEffects = (await state()).revision
  await button(a, 'Add clip').click()
  await a.getByText('Effect', { exact: true }).click()
  await button(a, 'Stop').click()
  const pixels = () =>
    a.locator('canvas[aria-label="Private draft preview"]').evaluate((c) => c.toDataURL())
  const firstSeed = await pixels()
  await button(a, 'New seed').click()
  assert.notEqual(await pixels(), firstSeed)
  await a.getByLabel('Starting pattern').selectOption('Gliders')
  await button(a, 'Synthwave').click()
  assert.equal(await a.getByLabel('Name', { exact: true }).inputValue(), 'Synthwave')
  await button(a, "Conway's Game of Life").click()
  assert.equal(await a.getByLabel('Starting pattern').inputValue(), 'Gliders')
  assert.equal((await state()).revision, beforeEffects)
  await button(a, 'Save to loop').click()
  await button(a, 'Save clip').waitFor()
  const life = (await state()).clips[0]
  assert.equal(life.effect, "Conway's Game of Life")
  assert.equal(life.life.pattern, 'Gliders')
  await b.locator('.thumb').filter({ hasText: life.name }).tap()
  await b.getByLabel('Starting pattern').waitFor()
  assert.equal(await b.getByLabel('Starting pattern').inputValue(), 'Gliders')
  assert.ok(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  assert.deepEqual(errors, [])
  console.log('Private effect preview, reseeding, pattern persistence and mobile effect editing')
} finally {
  await browser?.close()
  child.kill('SIGTERM')
  if (child.exitCode === null && child.signalCode === null) await once(child, 'exit')
  rmSync(dir, { recursive: true, force: true })
}
