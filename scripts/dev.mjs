// Serves dist/ and rebuilds it whenever a source changes.
// Watches folders, not files: editors that save by replacing a file would shake off a file watcher.
import { spawn, spawnSync } from 'node:child_process'
import { watch } from 'node:fs'

const build = () => {
  const { status } = spawnSync(process.execPath, ['scripts/build.mjs'], { stdio: 'inherit' })
  console.log(status ? 'build failed, fix it and save again' : 'built')
}

let timer
const changed = (_, file) => {
  if (file === 'dist') return // our own output
  clearTimeout(timer)
  timer = setTimeout(build, 100)
}

build()
watch('.', changed)
for (const dir of ['pages', 'scripts', 'assets', 'toybox']) watch(dir, { recursive: true }, changed)

const server = spawn('npm', ['run', '--silent', 'start', '--', ...process.argv.slice(2)], { stdio: 'inherit' })
server.on('exit', code => process.exit(code ?? 0))
