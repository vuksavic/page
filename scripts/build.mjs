// Builds the deployable site into dist/: plain files are copied as they are,
// and every .md or .html file in pages/ is wrapped in the shared unfolded layout.
// Allowlist on purpose, so repo-only things (.remember/, notes) never ship.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, posix } from 'node:path'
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

const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

const sources = new Map() // path under pages/ -> the page built from it, for links between files
const assets = [] // anything in pages/ that is not a page is copied as it is

// Reads a folder of pages/ into a tree. dir starts and ends with a slash.
// A folder is a page too: downloads/downloads.md or downloads/index.md (or .html), or else a listing of what is in it.
function load(dir) {
  const folder = { dir, name: basename(dir), children: [], files: [], path: `${dir.slice(0, -1)}.html` }
  folder.label = escape(folder.name.replace(/[-_]/g, ' ')) + '/'
  for (const entry of readdirSync(`pages${dir}`, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue
    const file = dir + entry.name
    if (entry.isDirectory()) {
      folder.children.push(load(`${file}/`))
      continue
    }
    const [, base, type] = entry.name.match(/^(.+)\.(md|html)$/) ?? []
    if (!base) {
      folder.files.push(entry.name)
      assets.push(file)
      continue
    }
    const text = readFileSync(`pages${file}`, 'utf8')
    const body = type === 'md' ? marked.parse(text) : text
    const h1 = body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)
    if (!h1) throw new Error(`pages${file}: needs a title, start it with "# title"`)
    const content = { source: `pages${file}`, title: h1[1].replace(/<[^>]+>/g, '').trim(), body }
    if (base === 'index' || base === folder.name) {
      if (folder.body) throw new Error(`${folder.source} and ${content.source}: keep only one`)
      sources.set(file, Object.assign(folder, content))
    } else {
      // a leading date orders the page and stays out of its address
      const [, date = '', name] = base.match(/^(?:(\d{4}-\d\d-\d\d)-)?(.+)$/)
      const page = { ...content, dir, date, name, path: `${dir}${name}.html`, label: escape(name.replace(/[-_]/g, ' ')) }
      sources.set(file, page)
      folder.children.push(page)
    }
  }
  // newest first, then everything without a date by name
  const order = (a, b) => a < b ? -1 : a > b ? 1 : 0
  folder.children.sort((a, b) => order(b.date ?? '', a.date ?? '') || order(a.name, b.name))
  folder.files.sort()
  sources.set(dir, folder).set(dir.slice(0, -1), folder)
  if (!folder.body) {
    const items = [
      ...folder.children.map(p => `<li>${p.date ? `${p.date} ` : ''}${link(p, p.children ? `${escape(p.name)}/` : p.title)}</li>`),
      ...folder.files.map(f => `<li><a href="${encodeURI(dir + f)}">${escape(f)}</a></li>`)
    ]
    folder.title = escape(folder.name)
    folder.body = `<h1>/ ${escape(dir.slice(1, -1))}</h1>\n<ul>\n${items.join('\n')}\n</ul>`
  }
  return folder
}

const link = (page, text) => `<a href="${encodeURI(page.path)}">${text}</a>`

// Points links and images at built pages, and makes relative ones absolute:
// a folder's index is served one level up, so relative addresses would break.
function resolveLinks(page) {
  return page.body.replace(/(<(?:a|img)\b[^>]*?\s(?:href|src)=")([^"?#]+)/g, (all, start, address) => {
    if (/^([a-z][a-z\d+.-]*:|\/\/|\/$)/i.test(address)) return all
    const target = posix.resolve(page.dir, decodeURI(address))
    const found = sources.get(target)
    if (!found && target.endsWith('.md')) throw new Error(`${page.source}: links to ${address}, which does not exist`)
    return start + encodeURI(found?.path ?? target) + (!found && address.endsWith('/') ? '/' : '')
  })
}

const home = load('/')
if (!home.source) throw new Error('pages/index.md is missing')
home.path = '/#unfold'

const siteMap = {
  path: '/sitemap.html',
  title: 'site map',
  dir: '/',
  body: `<h1>site map</h1>\n${mapOf(home)}`
}

function mapOf(folder) {
  return `<ul>\n${folder.children.map(p => `<li>${link(p, p.title)}${p.children?.length ? `\n${mapOf(p)}` : ''}</li>`).join('\n')}\n</ul>`
}

const contains = (folder, page) => folder === page || !!folder.children?.some(p => contains(p, page))

// Like werc, only the folders on the way to the current page are open.
function sidebar(folder, page) {
  return `<ul>\n${folder.children.map(p => {
    if (!contains(p, page)) return `<li><a href="${encodeURI(p.path)}">&rsaquo; ${p.label}</a></li>`
    const current = p === page ? ' aria-current="page"' : ''
    const open = p.children?.length ? `\n<li>${sidebar(p, page)}</li>` : ''
    return `<li><a href="${encodeURI(p.path)}" class="thisPage"${current}>&raquo;<i> ${p.label}</i></a></li>${open}`
  }).join('\n')}\n</ul>`
}

// Markup follows https://werc.cat-v.org, which is public domain.
function layout(page) {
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
${sidebar(home, page)}
</nav>
<article id="content">
${resolveLinks(page).trim()}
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

// Everything below home, folders before what is in them.
const below = folder => folder.children.flatMap(p => [p, ...(p.children ? below(p) : [])])

function output(path, source) {
  const out = `dist${path}`
  if (existsSync(out)) throw new Error(`${source}: ${path} is already taken`)
  mkdirSync(dirname(out), { recursive: true })
  return out
}

for (const page of [...below(home), siteMap]) writeFileSync(output(page.path, page.source ?? `pages${page.dir}`), documentFor(page))
for (const file of assets) cpSync(`pages${file}`, output(file, `pages${file}`))

const index = readFileSync('index.html', 'utf8')
if (!index.includes('<!-- unfold -->')) throw new Error('index.html needs <!-- unfold -->')
// a function, so "$&" and friends in the page stay literal
writeFileSync('dist/index.html', index.replace('<!-- unfold -->', () => layout(home)))
