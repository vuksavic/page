// Copies the deployable site into dist/. Nothing is compiled: the site is plain files.
// Allowlist on purpose, so repo-only things (.remember/, notes) never ship.
import { cpSync, existsSync, rmSync } from 'node:fs'

const files = [
  'index.html', 'toybox.html', '403.html', '404.html',
  'styles.css', 'mode.js', 'cv.pdf', 'assets', 'toybox'
]

rmSync('dist', { recursive: true, force: true })
for (const f of files) {
  // cv.pdf is gitignored and may be missing locally
  if (existsSync(f)) cpSync(f, `dist/${f}`, { recursive: true })
  else console.warn(`build: skipped missing ${f}`)
}
