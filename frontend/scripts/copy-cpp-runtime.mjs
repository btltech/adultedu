// Puts the C++ compiler (YoWASP Clang) next to the app, so lesson programs are built on the
// learner's own device. Runs before dev/build; output is gitignored.
// The host takes files up to 25 MB, so the two big ones are compressed here and opened in the worker.
// Browsers keep the folder for good: if what goes in it changes, give the folder a new name.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.join(root, 'node_modules', '@yowasp', 'clang')
if (!fs.existsSync(source)) {
    console.error(`copy-cpp-runtime: ${source} not found. Run npm install first.`)
    process.exit(1)
}
const { version } = JSON.parse(fs.readFileSync(path.join(source, 'package.json'), 'utf8'))
const base = path.join(root, 'public', 'cpp')
const target = path.join(base, version)
const LIMIT = 25 * 1024 * 1024

// Headers and libraries that a lesson program never uses: graphics cards, other processors, other build styles.
const LEAVE_OUT = [
    /^include\/(?!c\+\+|wasm32-wasip1|__stdarg|__stddef|std|float|limits|inttypes|iso646|tgmath|varargs|module)/,
    /^include\/c\+\+\/v1\/(__cxx03|experimental|__pstl)\//,
    /\.so$/, /libc\+\+experimental\.a$/, /libclang_rt\.profile\.a$/, /crt1-reactor\.o$/, /modules\.json$/,
]

/** Copies a tar archive without the files that are not needed. */
function trimTar(tar) {
    const kept = []
    const text = (from, size) => tar.subarray(from, from + size).toString('latin1').replace(/\0.*$/s, '')
    for (let at = 0; at + 512 <= tar.length && tar[at] !== 0;) {
        const prefix = text(at + 345, 155)
        const name = (prefix ? `${prefix}/` : '') + text(at, 100)
        const size = parseInt(text(at + 124, 12).trim() || '0', 8)
        const end = at + 512 + Math.ceil(size / 512) * 512
        if (!LEAVE_OUT.some((one) => one.test(name))) kept.push(tar.subarray(at, end))
        at = end
    }
    return Buffer.concat([...kept, Buffer.alloc(1024)])
}

if (fs.existsSync(path.join(target, 'done'))) {
    console.log(`copy-cpp-runtime: public/cpp/${version} is ready`)
} else {
    fs.rmSync(base, { recursive: true, force: true })
    fs.mkdirSync(target, { recursive: true })
    const read = (name) => fs.readFileSync(path.join(source, 'gen', name))
    const write = (name, data) => {
        if (data.length > LIMIT) throw new Error(`${name} is too big for the host: ${data.length} bytes`)
        fs.writeFileSync(path.join(target, name), data)
        return data.length
    }
    write('bundle.js', read('bundle.js'))
    for (const name of ['llvm.core2.wasm', 'llvm.core3.wasm', 'llvm.core4.wasm']) write(name, read(name))
    const sizes = [
        write('llvm.core.wasm.pack', gzipSync(read('llvm.core.wasm'), { level: 9 })),
        write('llvm-resources.tar.pack', gzipSync(trimTar(read('llvm-resources.tar')), { level: 9 })),
    ]
    fs.writeFileSync(path.join(target, 'done'), '')
    console.log(`copy-cpp-runtime: ${sizes.map((size) => `${(size / 1e6).toFixed(1)} MB`).join(' + ')} in public/cpp/${version}`)
}
