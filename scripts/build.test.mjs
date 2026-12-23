import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('build.mjs', import.meta.url))

// Builds a throwaway site from { path: text } and hands back its output.
function build(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'build-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const all = { 'index.html': '<body><!-- unfold --></body>', 'pages/index.md': '# home', ...files }
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), text)
  }
  const { status, stderr } = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' })
  return {
    status,
    stderr,
    has: path => existsSync(join(dir, 'dist', path)),
    read: path => readFileSync(join(dir, 'dist', path), 'utf8')
  }
}

test('markdown and html pages get the shared shell and a title from their h1', t => {
  const site = build(t, {
    'pages/one.md': '# one & *only*\n\nhello **there**',
    'pages/two.html': '<h1 class="x">two</h1><p>raw</p>'
  })
  assert.equal(site.status, 0, site.stderr)
  const one = site.read('one.html')
  assert.match(one, /<title>one &amp; only - vuk savić<\/title>/)
  assert.match(one, /<strong>there<\/strong>/)
  assert.match(one, /class="thisPage"[^>]*>&raquo;<i> one<\/i>/)
  assert.match(one, /href="\/two\.html">&rsaquo; two</)
  assert.match(site.read('two.html'), /<p>raw<\/p>/)
})

test('posts are listed newest first', t => {
  const site = build(t, {
    'pages/posts/2026-01-02-old.md': '# old one',
    'pages/posts/2026-11-30-new.html': '<h1>new one</h1>'
  })
  assert.equal(site.status, 0, site.stderr)
  for (const page of ['posts.html', 'posts/old.html']) {
    const html = site.read(page)
    assert.ok(html.indexOf('/posts/new.html') > 0, page)
    assert.ok(html.indexOf('/posts/new.html') < html.indexOf('/posts/old.html'), page)
  }
  assert.match(site.read('posts.html'), /2026-11-30/)
  assert.match(site.read('index.html'), /href="\/posts\.html"/)
})

test('without posts there is no posts page and no link to one', t => {
  const site = build(t, { 'pages/one.md': '# one' })
  assert.equal(site.has('posts.html'), false)
  assert.doesNotMatch(site.read('index.html') + site.read('sitemap.html'), /posts\.html/)
})

test('the site map links every page', t => {
  const map = build(t, { 'pages/one.md': '# one', 'pages/posts/2026-01-02-a.md': '# a' }).read('sitemap.html')
  for (const href of ['/one.html', '/posts.html', '/posts/a.html']) assert.ok(map.includes(`href="${href}"`), href)
})

test('replacement patterns in the home page stay literal', t => {
  const html = build(t, { 'pages/index.md': "# home\n\ncosts $1 or $` or $'" }).read('index.html')
  assert.match(html, /costs \$1 or \$` or \$(&#39;|')/)
  assert.doesNotMatch(html, /<!-- unfold -->/)
})

for (const [name, files, message] of [
  ['a page without an h1', { 'pages/bad.md': 'no heading' }, /pages\/bad\.md/],
  ['a post without a date', { 'pages/posts/bad.md': '# x' }, /pages\/posts\/bad\.md/],
  ['two posts with one name', { 'pages/posts/2026-01-01-a.md': '# x', 'pages/posts/2026-01-02-a.md': '# y' }, /posts\/a\.html/],
  ['a page named like a site file', { 'toybox.html': 'x', 'pages/toybox.md': '# x' }, /toybox\.html/],
  ['a home page without the marker', { 'index.html': '<body></body>' }, /index\.html/]
]) {
  test(`${name} stops the build and says which file`, t => {
    const site = build(t, files)
    assert.notEqual(site.status, 0)
    assert.match(site.stderr, message)
  })
}
