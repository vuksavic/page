// Builds the deployable site into dist/: plain files are copied as they are,
// and every .md or .html file in pages/ is wrapped in the shared unfolded layout.
// Allowlist on purpose, so repo-only things (.remember/, notes) never ship.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { marked } from 'marked'

const files = [
  'index.html', 'toybox.html', '403.html', '404.html',
  'styles.css', 'flat.css', 'mode.js', 'cv.pdf', 'assets', 'toybox'
]

rmSync('dist', { recursive: true, force: true })
for (const f of files) {
  // cv.pdf is gitignored and may be missing locally
  if (existsSync(f)) cpSync(f, `dist/${f}`, { recursive: true })
  else console.warn(`build: skipped missing ${f}`)
}

// Reads every page in a folder. The title is the page's first <h1>, already escaped.
function load(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(f => /\.(md|html)$/.test(f)).sort().map(f => {
    const source = `${dir}/${f}`
    const text = readFileSync(source, 'utf8')
    const body = f.endsWith('.md') ? marked.parse(text) : text
    const h1 = body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
    if (!h1) throw new Error(`${source}: needs a title, start it with "# title"`)
    return { source, name: f.replace(/\.\w+$/, ''), title: h1[1].replace(/<[^>]+>/g, '').trim(), body }
  })
}

const all = load('pages')
const home = all.find(p => p.name === 'index')
const pages = all.filter(p => p !== home).map(p => ({ ...p, path: `/${p.name}.html`, label: p.name }))

const posts = load('pages/posts').map(p => {
  const [, date, name] = p.name.match(/^(\d{4}-\d\d-\d\d)-(.+)$/) ?? []
  if (!name) throw new Error(`${p.source}: name it like 2026-12-31-title.md`)
  return { ...p, date, path: `/posts/${name}.html`, label: p.title }
}).reverse()

if (posts.length) {
  const list = posts.map(p => `<li>${p.date} <a href="${p.path}">${p.title}</a></li>`).join('\n')
  pages.push({ path: '/posts.html', label: 'posts/', title: 'posts', body: `<h1>posts</h1>\n<ul>\n${list}\n</ul>` })
}
pages.sort((a, b) => a.path < b.path ? -1 : 1)

const tree = item => pages.map(p => {
  const children = p.path === '/posts.html' ? `\n<li><ul>\n${posts.map(item).join('\n')}\n</ul></li>` : ''
  return item(p) + children
}).join('\n')

const siteMap = {
  path: '/sitemap.html',
  title: 'site map',
  body: `<h1>site map</h1>\n<ul>\n${tree(p => `<li><a href="${p.path}">${p.title}</a></li>`)}\n</ul>`
}

// Markup follows https://werc.cat-v.org, which is public domain.
function layout(page) {
  const sidebar = tree(p => p === page
    ? `<li><a href="${p.path}" class="thisPage" aria-current="page">&raquo;<i> ${p.label}</i></a></li>`
    : `<li><a href="${p.path}">&rsaquo; ${p.label}</a></li>`)
  // no skip link on the home page: its hash would replace #unfold and bring the cube back
  const skip = page === home ? '' : '<a class="skip" href="#content">skip to content</a>\n'
  return `<div class="flat">
${skip}<header>
<nav>
<div>
<a href="https://github.com/vuksavic/">github</a> |
<a href="https://linkedin.com/in/savicvuk">linkedin</a> |
<a href="https://balkan.fedive.rs/@vuk" rel="me">fediverse</a>
</div>
<div>
<a href="/#cube">cube</a> |
<a href="/sitemap.html">site map</a> |
</div>
</nav>
<h1><a href="/#unfold">vuk savić <span>unfolded, for serious people</span></a></h1>
</header>
<nav class="side-bar">
<ul>
${sidebar}
</ul>
</nav>
<article id="content">
${page.body.trim()}
</article>
<footer>
<a href="mailto:vuk@posteo.net">vuk at posteo dot net</a>
</footer>
</div>`
}

const documentFor = page => `<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title} - vuk savić</title>
<link rel="stylesheet" href="/flat.css?v=1">
<noscript><style>:root { color-scheme: light dark; }</style></noscript>
<script src="/mode.js"></script>
<link rel="shortcut icon" href="/assets/favicon.ico">

<body>
${layout(page)}
</body>

</html>
`

if (posts.length) mkdirSync('dist/posts')
for (const page of [...pages, ...posts, siteMap]) {
  const out = `dist${page.path}`
  if (existsSync(out)) throw new Error(`${page.source ?? 'build'}: ${page.path} is already taken`)
  writeFileSync(out, documentFor(page))
}

const index = readFileSync('index.html', 'utf8')
if (!home || !index.includes('<!-- unfold -->')) throw new Error('index.html needs <!-- unfold -->, and pages/index.md must exist')
// a function, so "$&" and friends in the page stay literal
writeFileSync('dist/index.html', index.replace('<!-- unfold -->', () => layout(home)))
