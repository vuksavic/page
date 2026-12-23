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

test('folders nest, and the sidebar opens only the one you are in', t => {
  const site = build(t, {
    'pages/docs/index.md': '# all docs',
    'pages/docs/quick-setup/on_linux.md': '# linux',
    'pages/one.md': '# one'
  })
  assert.equal(site.status, 0, site.stderr)
  assert.match(site.read('docs.html'), /<h1>all docs<\/h1>/)
  const deep = site.read('docs/quick-setup/on_linux.html')
  assert.match(deep, /href="\/docs\.html" class="thisPage">&raquo;<i> docs\/</)
  assert.match(deep, /href="\/docs\/quick-setup\.html" class="thisPage">&raquo;<i> quick setup\/</)
  assert.match(deep, /href="\/docs\/quick-setup\/on_linux\.html" class="thisPage" aria-current="page">&raquo;<i> on linux</)
  assert.match(site.read('one.html'), /&rsaquo; docs\/</)
  assert.doesNotMatch(site.read('one.html'), /quick-setup/)
})

test('a page named like its folder is the folder page', t => {
  const site = build(t, {
    'pages/downloads/downloads.md': '# my downloads\n\n[old](old/old.md)',
    'pages/downloads/tool.md': '# tool\n\n[up](downloads.md)',
    'pages/downloads/old/old.md': '# old ones'
  })
  assert.equal(site.status, 0, site.stderr)
  const html = site.read('downloads.html')
  assert.match(html, /<h1>my downloads<\/h1>/)
  assert.match(html, /href="\/downloads\/old\.html">old</)
  assert.match(html, /href="\/downloads\/tool\.html">&rsaquo; tool</)
  assert.match(site.read('downloads/tool.html'), /href="\/downloads\.html">up</)
  assert.equal(site.has('downloads/downloads.html'), false)
})

test('a folder without a page of its own lists its pages, folders and files', t => {
  const site = build(t, {
    'pages/download/notes.md': '# release notes',
    'pages/download/old/a.md': '# a',
    'pages/download/tool-1.0.tgz': 'binary'
  })
  assert.equal(site.status, 0, site.stderr)
  const html = site.read('download.html')
  assert.match(html, /<h1>\/ download<\/h1>/)
  assert.match(html, /<a href="\/download\/notes\.html">release notes<\/a>/)
  assert.match(html, /<a href="\/download\/old\.html">old\/<\/a>/)
  assert.match(html, /<a href="\/download\/tool-1\.0\.tgz">tool-1\.0\.tgz<\/a>/)
  assert.equal(site.read('download/tool-1.0.tgz'), 'binary')
})

test('links between source files point at the built pages', t => {
  const site = build(t, {
    'pages/cv.md': '# cv',
    'pages/posts/2026-01-02-a.md': '# a',
    'pages/docs/pic.png': 'png',
    'pages/docs/raw.html': '<h1>raw</h1><a class="x" href="../cv.md">cv</a>',
    'pages/docs/index.md': [
      '# docs', '[up](../cv.md)', '[part](../cv.md#work)', '[post](../posts/2026-01-02-a.md)', '[root](/cv.md)',
      '[folder](../posts/)', '[beside](raw.html)', '[home](../index.md)', '![pic](pic.png)',
      '[out](https://example.com/x.md)', '[site](/toybox.html)', '`<a href="../cv.md">`'
    ].join('\n\n')
  })
  assert.equal(site.status, 0, site.stderr)
  const html = site.read('docs.html')
  for (const link of [
    'href="/cv.html">up', 'href="/cv.html#work">part', 'href="/posts/a.html">post', 'href="/cv.html">root',
    'href="/posts.html">folder', 'href="/docs/raw.html">beside', 'href="/#unfold">home', 'src="/docs/pic.png"',
    'href="https://example.com/x.md">out', 'href="/toybox.html">site', '&lt;a href=&quot;../cv.md&quot;&gt;'
  ]) assert.ok(html.includes(link), link)
  assert.match(site.read('docs/raw.html'), /href="\/cv\.html">cv/)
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
  ['a link to a missing page', { 'pages/docs/a.md': '# a\n\n[x](gone.md)' }, /pages\/docs\/a\.md.*gone\.md/],
  ['a folder with two index pages', { 'pages/docs/index.md': '# a', 'pages/docs/index.html': '<h1>b</h1>' }, /pages\/docs\/index\.md/],
  ['a folder with both an index and a page named like it', { 'pages/docs/index.md': '# a', 'pages/docs/docs.md': '# b' }, /pages\/docs\/docs\.md/],
  ['a page and a folder with one name', { 'pages/docs.md': '# a', 'pages/docs/b.md': '# b' }, /docs\.html/],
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
