import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(`_site/${path}`, 'utf8')

test('pages, sitemap, robots and feed identities agree on the public origin', () => {
  const origin = new URL(read('robots.txt').match(/^Sitemap: (.+)$/m)[1]).origin
  const sitemap = read('sitemap.xml')
  for (const path of ['/', '/writing/']) {
    const page = read(`${path.slice(1)}index.html`)
    const url = origin + path
    expect(page).toContain(`rel="canonical" href="${url}"`)
    expect(page).toContain(`property="og:url" content="${url}"`)
    expect(page).toContain(
      `property="og:image" content="${origin}/og-image.jpg"`,
    )
    expect(sitemap).toContain(`<loc>${url}</loc>`)
    const feed = read(`${path.slice(1)}atom.xml`)
    expect(feed).toContain(`<id>${url}atom.xml</id>`)
    expect(feed).toContain(`<link href="${url}"/>`)
    expect(page).toMatch(/href="\/css\/site\.css\?v=[a-f0-9]+"/)
  }
  expect(sitemap).not.toContain('/404.html')
  expect(read('index.html')).toMatch(
    /href="\/js\/generated\/life\.js\?v=[a-f0-9]+"/,
  )
  expect(read('writing/index.html')).toContain(
    '<title>Writing - Adam Chambers</title>',
  )
  expect(read('404.html')).not.toContain('rel="canonical"')
})

test('draft preview excludes search engines and returns the custom 404', async ({
  request,
}) => {
  const essay = await request.get('/writing/first-essay/')
  expect(essay.status()).toBe(200)
  expect(await essay.text()).toContain(
    'name="robots" content="noindex, nofollow"',
  )
  const missing = await request.get('/missing-page/')
  expect(missing.status()).toBe(404)
  expect(await missing.text()).toContain('This page isn’t here.')
})
