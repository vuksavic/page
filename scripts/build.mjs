// Copies the deployable site into dist/. Nothing is compiled: the site is plain files.
// Allowlist on purpose, so repo-only things (.remember/, node_modules, notes) never ship.
import { cpSync, existsSync, rmSync } from 'node:fs'

const files = [
  'index.html', 'toybox.html', '403.html', '404.html',
  'styles.css', 'quotes.json', 'cv.pdf', 'assets', 'toybox'
]
const skip = /node_modules|package(-lock)?\.json$|vite\.config\.js$|README\.md$/

rmSync('dist', { recursive: true, force: true })
for (const f of files) {
  // cv.pdf is gitignored and may be missing locally
  if (existsSync(f)) cpSync(f, `dist/${f}`, { recursive: true, filter: (src) => !skip.test(src) })
  else console.warn(`build: skipped missing ${f}`)
}
