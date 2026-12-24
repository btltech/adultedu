// Copies Python (Pyodide) next to the app so lesson programs run from this site
// (the Content-Security-Policy blocks CDNs). Runs before dev/build; output is gitignored.
// The folder carries the version, so browsers may keep the files for good.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'node_modules', 'pyodide')
if (!fs.existsSync(source)) {
    console.error(`copy-python-runtime: ${source} not found. Run npm install first.`)
    process.exit(1)
}
const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
const target = path.join(root, 'public', 'python')
const files = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json']

fs.rmSync(target, { recursive: true, force: true })
fs.mkdirSync(path.join(target, version), { recursive: true })
for (const file of files) fs.copyFileSync(path.join(source, file), path.join(target, version, file))
console.log(`copy-python-runtime: copied ${files.length} files to public/python/${version}`)
