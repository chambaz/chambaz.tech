import { test, expect } from '@playwright/test'
import { PNG } from 'pngjs'
import { step } from '../scripts/life/engine.js'

function board(points, width = 8, height = 8) {
  const cells = new Uint8Array(width * height)
  for (const [x, y] of points) cells[y * width + x] = 1
  return cells
}

test('Life preserves a block and oscillates a blinker', () => {
  const block = board([
    [2, 2],
    [3, 2],
    [2, 3],
    [3, 3],
  ])
  expect(step(block, 8, 8)).toEqual(block)
  const blinker = board([
    [2, 3],
    [3, 3],
    [4, 3],
  ])
  const vertical = step(blinker, 8, 8)
  expect(vertical).toEqual(
    board([
      [3, 2],
      [3, 3],
      [3, 4],
    ]),
  )
  expect(step(vertical, 8, 8)).toEqual(blinker)
})

test('a glider moves one cell diagonally after four generations', () => {
  let cells = board([
    [2, 1],
    [3, 2],
    [1, 3],
    [2, 3],
    [3, 3],
  ])
  for (let i = 0; i < 4; i++) cells = step(cells, 8, 8)
  expect(cells).toEqual(
    board([
      [3, 2],
      [4, 3],
      [2, 4],
      [3, 4],
      [4, 4],
    ]),
  )
})

test('neighbors wrap across the edges of the fixed board', () => {
  const cells = board([
    [7, 3],
    [0, 3],
    [1, 3],
  ])
  expect(step(cells, 8, 8)).toEqual(
    board([
      [0, 2],
      [0, 3],
      [0, 4],
    ]),
  )
})

test('the live board advances, resets, and stops offscreen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const generation = page.locator('[data-life-generation]')
  await page.getByRole('button', { name: 'Random seed', exact: true }).click()
  await expect(
    page.locator('[data-life-pause], [data-life-view], [data-life-controls]'),
  ).toHaveCount(0)
  await expect(generation).not.toHaveText('Generation 000')
  await page
    .getByRole('button', { name: 'Start a new Game of Life world' })
    .press('Enter')
  await expect(generation).toHaveText('0 cells drawn')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await page.getByRole('button', { name: 'Random seed', exact: true }).click()
  await expect(generation).not.toHaveText('Generation 000')
  await page
    .locator('footer')
    .evaluate((element) => element.scrollIntoView({ behavior: 'instant' }))
  await expect(page.locator('#life')).not.toBeInViewport()
  await page.waitForTimeout(100)
  const offscreen = await generation.textContent()
  await page.waitForTimeout(750)
  await expect(generation).toHaveText(offscreen)
  await page.locator('#life').scrollIntoViewIfNeeded()
  await expect(generation).not.toHaveText(offscreen)
})

test('reduced motion starts still and responds to explicit playback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await page.waitForTimeout(750)
  await expect(page.locator('#life figcaption')).toBeHidden()
  await page.locator('[data-life-stage]').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(page.locator('[data-life-generation]')).toHaveText(
    '2 cells drawn',
  )
  await expect(page.locator('#life figcaption')).toBeVisible()
  await expect(page.locator('[data-life-generation]')).not.toHaveText(
    'Generation 000',
  )
})

test('tabbing away after drawing a cell still starts playback', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('[data-life-stage][tabindex="0"]').focus()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await expect(page.locator('[data-life-generation]')).toContainText(
    'Generation',
  )
})

test('settled worlds pause briefly and reseed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    Math.random = () => 0.9
  })
  await page.goto('/')
  await page
    .getByRole('button', { name: 'Random seed', exact: true })
    .press('Enter')
  await expect(page.locator('[data-life-status]')).toHaveText(
    'Settled · a new world soon',
  )
  await page.locator('[data-life-generation]').evaluate(
    (element) =>
      new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (element.textContent === 'Generation 000') {
            observer.disconnect()
            resolve()
          }
        })
        observer.observe(element, { childList: true })
      }),
  )
})

test('drawing stays paused during a stroke and starts on release', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  const label = page.locator('[data-life-generation]')
  await expect(label).toHaveText('0 cells drawn')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await expect(page.locator('#life figcaption')).toBeHidden()
  const rect = await page.locator('[data-life-stage]').boundingBox()
  const x = rect.x + rect.width * 0.65
  const y = rect.y + rect.height * 0.5
  await page.mouse.move(x, y)
  await page.mouse.down()
  await expect(label).toHaveText('1 cell drawn')
  await expect(page.locator('[data-life-intro]')).toBeHidden()
  await page.mouse.move(x + 90, y, { steps: 8 })
  expect(parseInt(await label.textContent())).toBeGreaterThan(3)
  await page.waitForTimeout(500)
  await expect(label).toContainText('cells drawn')
  await page.mouse.up()
  await expect(label).toContainText('Generation')
  await expect(page.locator('#life figcaption')).toBeVisible()
})

// Mesa can round an unchanged WebGL channel up or down by one level.
// Apply the same threshold to motion and stillness assertions.
function sameFrame(first, second) {
  if (first.equals(second)) return true
  const a = PNG.sync.read(first)
  const b = PNG.sync.read(second)
  return (
    a.width === b.width &&
    a.height === b.height &&
    a.data.every((channel, i) => Math.abs(channel - b.data[i]) <= 1)
  )
}

// Wait for the final WebGL frame to reach the compositor before taking a
// reference image. A DOM update can arrive several frames before the canvas.
async function stableFrame(snapshot) {
  let previous = await snapshot()
  await expect
    .poll(
      async () => {
        const current = await snapshot()
        const unchanged = sameFrame(current, previous)
        previous = current
        return unchanged
      },
      { timeout: 15000 },
    )
    .toBe(true)
  return previous
}

test('the idle board rotates, holds still while drawing, and respects reduced motion', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  const stage = page.locator('[data-life-stage]')
  await expect(page.locator('[data-life-generation]')).toHaveText(
    '0 cells drawn',
  )
  await expect(stage).toHaveCSS('opacity', '1')
  const rect = await stage.boundingBox()
  const snapshot = () => page.screenshot({ clip: rect })
  const initial = await snapshot()
  await page.waitForTimeout(600)
  expect(sameFrame(await snapshot(), initial)).toBe(false)
  await page.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height * 0.5)
  await page.mouse.down()
  await expect(page.locator('[data-life-generation]')).toHaveText(
    '1 cell drawn',
  )
  await page.waitForTimeout(600)
  const held = await stableFrame(snapshot)
  await page.waitForTimeout(400)
  expect(sameFrame(await snapshot(), held)).toBe(true)
  await page.mouse.up()
  await expect(page.locator('[data-life-generation]')).toContainText(
    'Generation',
  )
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page
    .getByRole('button', { name: 'Start a new Game of Life world' })
    .click()
  const still = await stableFrame(snapshot)
  await page.waitForTimeout(600)
  expect(sameFrame(await snapshot(), still)).toBe(true)
})

test('mouse reset leaves no keyboard cell selector on the empty board', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  const stage = page.locator('[data-life-stage]')
  const original = await stableFrame(() => stage.screenshot())
  const rect = await stage.boundingBox()
  await page.mouse.click(rect.x + rect.width * 0.65, rect.y + rect.height * 0.5)
  await page
    .getByRole('button', { name: 'Start a new Game of Life world' })
    .click()
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await expect
    .poll(async () => sameFrame(await stage.screenshot(), original), {
      timeout: 15000,
    })
    .toBe(true)
  await page.keyboard.press('ArrowRight')
  expect(sameFrame(await stage.screenshot(), original)).toBe(false)
})

test('WebGL failure leaves a static grid and useful page', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl')
        ? null
        : original.call(this, type, ...args)
    }
  })
  await page.goto('/')
  await page.locator('#life').scrollIntoViewIfNeeded()
  await expect(page.locator('[data-life-status]')).toHaveText(
    'Static preview · 3D unavailable',
  )
  await expect(page.locator('.life-fallback')).toBeVisible()
  await expect(page.locator('[data-life-controls]')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('the grid turns freely and resets but cannot zoom', async ({ page }) => {
  // Software-rendered WebGL stays active during these image comparisons.
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Math.random = () => 0.9
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Random seed', exact: true }).click()
  await page.evaluate(() => document.fonts.ready)
  // Compare the stage box: the canvas extends past it and includes the
  // stage's keyboard focus ring.
  const rect = await page.locator('[data-life-stage]').boundingBox()
  const snapshot = () => page.screenshot({ clip: rect })
  const original = await snapshot()
  const x = rect.x + rect.width / 2
  const y = rect.y + rect.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + 90, y + 45, { steps: 8 })
  await page.mouse.up()
  expect((await snapshot()).equals(original)).toBe(false)
  await page.locator('[data-life-stage]').focus()
  await page.keyboard.press('Home')
  expect((await snapshot()).equals(original)).toBe(true)
  // A long vertical drag turns the board past upside down.
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 700, { steps: 4 })
  await page.mouse.up()
  expect((await snapshot()).equals(original)).toBe(false)
  await page.locator('[data-life-stage]').focus()
  await page.keyboard.press('Home')
  expect((await snapshot()).equals(original)).toBe(true)
  await page.mouse.move(x, y)
  await page.mouse.wheel(0, -200)
  expect((await snapshot()).equals(original)).toBe(true)
  await page.locator('[data-life-stage]').focus()
  await page.keyboard.press('Home')
  expect((await snapshot()).equals(original)).toBe(true)
  await page.keyboard.press('ArrowRight')
  expect((await snapshot()).equals(original)).toBe(false)
})

test('the canvas extends past the stage without taking its input', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  const stage = page.locator('[data-life-stage]')
  const canvas = stage.locator('canvas')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  const stageBox = await stage.boundingBox()
  const canvasBox = await canvas.boundingBox()
  expect(canvasBox.height).toBeGreaterThan(stageBox.height)
  expect(canvasBox.y).toBeLessThan(stageBox.y)
  await expect(canvas).toHaveCSS('pointer-events', 'none')
})

test('Home eases a turned board back to the default view', async ({ page }) => {
  test.setTimeout(90_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    Math.random = () => 0.9
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Random seed', exact: true }).click()
  const stage = page.locator('[data-life-stage]')
  const rect = await stage.boundingBox()
  const snapshot = () => page.screenshot({ clip: rect })
  async function turnAway() {
    await stage.focus()
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown')
  }
  await turnAway()
  // A pressed pointer pauses auto-rotation but not the return.
  await page.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height / 2)
  await page.mouse.down()
  await stage.focus()
  const turned = await snapshot()
  await page.keyboard.press('Home')
  await expect.poll(async () => (await snapshot()).equals(turned)).toBe(false)
  // Software WebGL draws a few frames a second, so compare frames apart.
  await expect
    .poll(
      async () => {
        const before = await snapshot()
        await page.waitForTimeout(750)
        return before.equals(await snapshot())
      },
      { timeout: 20_000 },
    )
    .toBe(true)
  const eased = await snapshot()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await stage.focus()
  await page.keyboard.press('Home')
  expect((await snapshot()).equals(eased)).toBe(true)
  await page.mouse.up()
  // Reduced motion during a return finishes it at once.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await turnAway()
  await page.keyboard.press('Home')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(async () => (await snapshot()).equals(eased)).toBe(true)
})

test('the underside of the board shows the same world', async ({ page }) => {
  test.setTimeout(60_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    Math.random = () => 0.9
  })
  const stage = page.locator('[data-life-stage]')
  const label = page.locator('[data-life-generation]')
  // Turn the board upside down and capture the middle of its underside, where
  // the board itself hides any cells on the top face.
  async function underside() {
    await expect(label).toContainText('Generation')
    const rect = await stage.boundingBox()
    // A drag of the stage height divided by 1.3 turns the board half a turn.
    const x = rect.x + rect.width * 0.65
    await page.mouse.move(x, rect.y + 20)
    await page.mouse.down()
    await page.mouse.move(x, rect.y + 20 + rect.height / 1.3, { steps: 2 })
    await page.mouse.up()
    const [centerX, centerY] = await stage.evaluate((element) => {
      const style = getComputedStyle(element)
      return ['--board-center-x', '--board-center-y'].map(
        (name) => parseFloat(style.getPropertyValue(name)) / 100,
      )
    })
    return page.screenshot({
      clip: {
        x: rect.x + rect.width * centerX - 80,
        y: rect.y + rect.height * centerY - 80,
        width: 160,
        height: 160,
      },
    })
  }
  // Every random cell is dead, so this world is empty.
  await page.goto('/')
  await page.getByRole('button', { name: 'Random seed', exact: true }).click()
  const empty = await underside()
  // Draw a block, a still life, on the four cells at the center of the board.
  // It stays until the settled world reseeds three seconds later.
  await page.goto('/')
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await stage.focus()
  for (const key of ['Enter', 'ArrowRight', 'Enter', 'ArrowDown', 'Enter'])
    await page.keyboard.press(key)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Enter')
  const block = await underside()
  expect(block.equals(empty)).toBe(false)
})

test('a lost graphics context switches back to the static grid', async ({
  page,
}) => {
  await page.goto('/')
  await page.locator('#life').scrollIntoViewIfNeeded()
  await expect(page.locator('[data-life-intro]')).toBeVisible()
  await page.locator('[data-life-stage] canvas').evaluate((canvas) => {
    canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()
  })
  await expect(page.locator('.life-fallback')).toBeVisible()
  await expect(page.locator('[data-life-controls]')).toHaveCount(0)
})
