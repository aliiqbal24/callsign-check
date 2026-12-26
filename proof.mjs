import { chromium } from 'playwright'
import { AxeBuilder } from '@axe-core/playwright'
import { sample } from './src/check.js'
import { toFile } from 'qrcode'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
const capture = process.argv.includes('--capture')
const server = createServer(async (req, res) => {
  try {
    const f = path.resolve(
      'dist',
      '.' + (req.url === '/' ? '/index.html' : req.url),
    )
    if (!f.startsWith(path.resolve('dist') + '/')) throw Error()
    res.setHeader(
      'Content-Type',
      {
        '.wasm': 'application/wasm',
        '.css': 'text/css',
        '.js': 'text/javascript',
        '.html': 'text/html',
        '.svg': 'image/svg+xml',
        '.woff2': 'font/woff2',
      }[path.extname(f)] || 'application/octet-stream',
    )
    res.end(await readFile(f))
  } catch {
    res.statusCode = 404
    res.end()
  }
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const base = 'http://127.0.0.1:' + server.address().port + '/'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--disable-gpu'],
})
const p = await (
  await browser.newContext({
    viewport: { width: 1280, height: 910 },
    deviceScaleFactor: capture ? 2 : 1,
  })
).newPage()
const a = sample(0),
  b = sample(1)
await toFile('fixtures/request.png', a, { width: 620 })
await toFile('fixtures/other.png', b, { width: 620 })
await toFile('fixtures/url.png', 'https://example.org/', { width: 420 })
await writeFile('fixtures/synthetic.txt', [a, b].join('\n') + '\n')
const logs = [],
  remote = []
p.on('pageerror', (e) => logs.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') logs.push(m.text().slice(0, 180))
})
p.on('request', (e) => {
  if (!e.url().startsWith(base)) remote.push(e.url())
})
const shot = async (n) => {
  if (capture) await p.screenshot({ path: '../studio/' + n + '.png' })
}
const state = async (s) =>
  p.locator('#result[data-state="' + s + '"]').waitFor({ timeout: 3300 })
const audit = async (n) => {
  const r = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  console.log(
    n,
    'WCAG automated results',
    r.violations
      .map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])
      .flat(),
    r.passes.length,
    'passed',
  )
  if (r.violations.length) logs.push(n + ' axe issues ' + r.violations.length)
}
try {
  await p.goto(base)
  await p.evaluate(() => document.fonts.ready)
  await shot('start')
  await audit('initial')
  await p.locator('#key0').focus()
  await p.keyboard.insertText(a)
  await state('partial')
  await shot('partial')
  assert(
    await p.locator('#key1').evaluate((el) => el === document.activeElement),
  )
  await p.locator('#image1').setInputFiles('fixtures/other.png')
  await state('different')
  const result = await p.getByRole('status').ariaSnapshot()
  assert(result.includes('Addresses differ'))
  assert(
    !result.includes(a) && !result.includes(b),
    'Address in status announcement',
  )
  assert.equal(await p.locator('#key0').inputValue(), '')
  assert.equal(await p.locator('#key1').inputValue(), '')
  console.log('Announcement tree', result)
  await shot('different')
  await audit('mismatch')
  await p.locator('#image1').setInputFiles('fixtures/request.png')
  await state('same')
  await shot('match')
  assert(
    await p.locator('#result').evaluate((el) => el === document.activeElement),
  )
  // An image containing both addresses must displace the previous match.
  await p.locator('#image1').setInputFiles('fixtures/two-codes.png')
  await state('invalid')
  const rejected = await p.getByRole('status').ariaSnapshot()
  assert.match(rejected, /Multiple QR codes/)
  assert(!rejected.includes(a) && !rejected.includes(b))
  assert.equal(await p.locator('#key1').inputValue(), '')
  assert.equal(await p.locator('#image1').inputValue(), '')
  assert.equal(await p.locator('#progress').textContent(), '1 / 2')
  await audit('ambiguous image')
  // Exercise the full importer with generated multi-code documents and
  // controls. Everything here derives from the three local sample files.
  const sources = await Promise.all(
    ['request', 'other', 'url'].map(
      async (n) =>
        'data:image/png;base64,' +
        (await readFile('fixtures/' + n + '.png')).toString('base64'),
    ),
  )
  const fixtures = await p.evaluate(async (srcs) => {
    const images = await Promise.all(
      srcs.map(async (s) => {
        const i = new Image()
        i.src = s
        await i.decode()
        return i
      }),
    )
    const tests = []
    const build = (name, w, h, codes, format = 'png') => {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, w, h)
      ctx.imageSmoothingEnabled = false
      for (const [n, x, y, d, a = 0] of codes) {
        ctx.save()
        ctx.translate(x + d / 2, y + d / 2)
        ctx.rotate((a * Math.PI) / 180)
        ctx.drawImage(images[n], -d / 2, -d / 2, d, d)
        ctx.restore()
      }
      tests.push([name, codes.length, c.toDataURL('image/' + format, 0.91)])
    }
    for (const size of [420, 320, 220, 164]) {
      build('horizontal-' + size, 1024, 640, [
        [0, 10, 24, 560],
        [1, 600, 74, size],
      ])
      build('vertical-' + size, 670, 1080, [
        [1, 30, 550, 500],
        [0, 90, 24, size],
      ])
    }
    build(
      'diagonal',
      1220,
      1140,
      [
        [1, 77, 67, 500, 6],
        [0, 700, 640, 336, -7],
      ],
      'jpeg',
    )
    build('same-code', 1120, 615, [
      [0, 16, 18, 554],
      [0, 620, 80, 400],
    ])
    build('non-address', 1120, 615, [
      [0, 10, 18, 552],
      [2, 632, 127, 233],
    ])
    build('two-equal', 960, 560, [
      [0, 0, 80, 440],
      [1, 500, 80, 440],
    ])
    build('three', 960, 1040, [
      [0, 45, 36, 489],
      [1, 610, 640, 301],
      [1, 612, 208, 319],
    ])
    build('small-page', 1550, 2020, [
      [0, 21, 620, 665],
      [1, 849, 22, 275],
    ])
    build('hero', 1024, 640, [
      [1, 10, 24, 560],
      [0, 600, 74, 380],
    ])
    build('single-png', 640, 640, [[0, 77, 60, 510]])
    build('single-jpg', 1000, 745, [[1, 249, 127, 514, 9]], 'jpeg')
    build('single-margin', 1270, 820, [[0, 720, 360, 370]])
    return tests
  }, sources)

  for (const [id, count, uri] of fixtures) {
    const mimeType = uri.split(':')[1].split(';')[0]
    const buffer = Buffer.from(uri.split(',')[1], 'base64')
    await p
      .locator('#image1')
      .setInputFiles({
        name: 'doc.' + mimeType.split('/')[1],
        mimeType,
        buffer,
      })
    await p.waitForFunction(
      () =>
        document.querySelector('#message1').textContent !== 'Reading image…',
    )
    const expected =
      count > 1
        ? 'Multiple QR codes'
        : id === 'single-jpg'
          ? 'Addresses differ'
          : 'Exact match'
    assert.equal(await p.locator('#decision').textContent(), expected, id)
  }
  console.log(
    '15 multi-code documents rejected, 3 single-code controls compared',
  )
  await p.locator('#reset1').click()
  await p.locator('#key1').evaluate((input) => {
    const data = new DataTransfer()
    for (const file of ['one.png', 'two.png'])
      data.items.add(new File(['dummy'], file, { type: 'image/png' }))
    input.dispatchEvent(
      new ClipboardEvent('paste', {
        clipboardData: data,
        bubbles: true,
        cancelable: true,
      }),
    )
  })
  await state('invalid')
  assert.equal(await p.locator('#decision').textContent(), 'Multiple images')
  await p.locator('#image1').setInputFiles('fixtures/two-codes.png')
  await p.getByRole('heading', { name: 'Multiple QR codes' }).waitFor()
  // The ambiguous state remains if the other field changes.
  await p.locator('#image0').setInputFiles('fixtures/other.png')
  await p.waitForFunction(() => document.querySelector('#key0').hidden)
  await state('invalid')
  await p.locator('#image1').setInputFiles('fixtures/other.png')
  await state('same')
  await p.locator('#image1').setInputFiles('fixtures/url.png')
  await p
    .locator('#failure1')
    .filter({ hasText: 'Use one QR' })
    .waitFor({ timeout: 3200 })
  await state('partial')
  await p.keyboard.press('Escape')
  await state('empty')
  await p.locator('#key0').fill('0x' + '0'.repeat(40))
  await state('invalid')
  await shot('invalid')
  assert((await p.getByRole('status').ariaSnapshot()).includes('public EVM'))
  await audit('invalid')
  await p.keyboard.press('Escape')
  // Exercise real paste events without granting OS clipboard access.
  const paste = async (n, value) =>
    p.locator('#key' + n).evaluate((el, text) => {
      const dt = new DataTransfer()
      dt.setData('text/plain', text)
      el.dispatchEvent(
        new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: dt,
        }),
      )
    }, value)
  await paste(0, a.slice(0, 12) + '\n' + a.slice(12))
  await state('invalid')
  await paste(0, '  ' + a + '\n')
  await state('partial')
  const png = await readFile('fixtures/request.png')
  const pasteImage = () =>
    p.locator('#key1').evaluate(
      (el, bytes) => {
        const dt = new DataTransfer()
        dt.items.add(
          new File([new Uint8Array(bytes)], 'test.png', { type: 'image/png' }),
        )
        el.dispatchEvent(
          new ClipboardEvent('paste', {
            bubbles: true,
            cancelable: true,
            clipboardData: dt,
          }),
        )
      },
      [...png],
    )
  await pasteImage()
  await state('same')
  assert.equal(await p.locator('#key1').inputValue(), '')
  await p.keyboard.press('Escape')
  // Resolve a pending import AFTER Clear. The late result must stay discarded.
  await p.evaluate(() => {
    const original = window.createImageBitmap
    window.createImageBitmap = (...args) =>
      new Promise((resolve) => {
        window.resumeDecode = async () => {
          resolve(await original(...args))
          window.createImageBitmap = original
        }
      })
  })
  await pasteImage()
  await p.keyboard.press('Escape')
  await p.evaluate(() => window.resumeDecode())
  await state('empty')
  assert.equal(await p.locator('#key1').inputValue(), '')
  console.log('Text and image paste, focus, delayed import cancellation passed')
  await p.keyboard.press('Escape')
  await p.locator('#demo').click()
  await state('different')
  assert((await p.locator('#story').textContent()).includes('first 91'))
  assert.equal(await p.locator('#upload0').isDisabled(), true)
  await audit('practice')
  await p.keyboard.press('Enter')
  await state('same')
  assert((await p.locator('#story').textContent()).includes('184 characters'))
  assert((await p.getByRole('status').ariaSnapshot()).includes('Exact match'))
  assert.equal(
    await p.locator('#repair').evaluate((el) => el === document.activeElement),
    true,
  )

  await p.locator('#contrast').click()
  await shot('contrast')
  await audit('contrast')
  await p.locator('#contrast').click()
  await p.locator('#multi').click()
  await state('invalid')
  assert.equal(await p.locator('#repair').textContent(), 'Scan one code')
  assert(await p.locator('#wave').isHidden())
  assert(await p.locator('#multiPreview').isVisible())
  await audit('multiple-code practice')
  await p.keyboard.press('Enter')
  await state('same')
  assert(await p.locator('#multiPreview').isHidden())
  await p.locator('#learn').click()
  assert(
    await p
      .locator('#privacy > summary')
      .evaluate((el) => el === document.activeElement),
  )
  await p.keyboard.press('Tab')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Enter')
  assert((await p.locator('#feedback').textContent()).includes('Try again'))
  await p.keyboard.press('Tab')
  await p.keyboard.press('Enter')
  assert((await p.locator('#feedback').textContent()).includes('Correct'))
  await audit('privacy lesson')
  await p.locator('#finish').click()
  await state('empty')
  assert.equal(await p.locator('#feedback').textContent(), '')
  assert(
    await p.locator('#key0').evaluate((el) => el === document.activeElement),
  )
  await p.locator('#privacy > summary').click()
  await p.keyboard.press('Escape')
  await p.locator('#learning > summary').click()
  await p
    .locator('#learning')
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await shot('guide')
  for (const width of [320, 390, 768, 1024]) {
    await p.setViewportSize({ width, height: 850 })
    await p.locator('#demo').click()
    await state('different')
    await p.evaluate(() => scrollTo(0, 0))
    await shot('mobile' + width)
    console.log(
      'Viewport',
      width,
      'overflow',
      await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    )
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      'horizontal scroll ' + width,
    )
    await p.keyboard.press('Escape')
  }
  assert.equal(
    await p.evaluate(() => localStorage.length + sessionStorage.length),
    0,
  )
  console.log('External requests', remote.length, 'client errors', logs)
  assert.equal(remote.length + logs.length, 0)
} finally {
  await browser.close()
  server.close()
}
