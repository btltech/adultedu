// A tiny pretend command line for lessons. It only reads the made-up files that a
// lesson gives it: nothing here touches the learner's device or the network.

import { createAws } from './aws'

const MAX_LINES = 400

function split(line) {
    const stages = [[]]
    let word = null
    let quote = null
    for (const ch of line) {
        if (quote) {
            if (ch === quote) quote = null
            else word += ch
        } else if (ch === '"' || ch === "'") {
            quote = ch
            word ??= ''
        } else if (ch === '|') {
            if (word !== null) stages.at(-1).push(word)
            word = null
            stages.push([])
        } else if (/\s/.test(ch)) {
            if (word !== null) stages.at(-1).push(word)
            word = null
        } else if ('<>;&`$'.includes(ch)) {
            throw new Error(`This practice command line does not use ${ch}`)
        } else {
            word = (word ?? '') + ch
        }
    }
    if (quote) throw new Error('A quotation mark is missing')
    if (word !== null) stages.at(-1).push(word)
    if (stages.some((stage) => !stage.length) && stages.length > 1) throw new Error('A command is missing beside |')
    return stages
}

export function resolvePath(cwd, path = '', home = '/') {
    const full = path === '~' || path.startsWith('~/') ? home + path.slice(1) : path.startsWith('/') ? path : `${cwd}/${path}`
    const parts = []
    for (const part of full.split('/')) {
        if (part === '..') parts.pop()
        else if (part && part !== '.') parts.push(part)
    }
    return `/${parts.join('/')}`
}

const under = (dir) => (dir === '/' ? '/' : `${dir}/`)
const lines = (text) => (text === '' ? [] : text.replace(/\n$/, '').split('\n'))

export function createShell({ files = {}, modes = {}, home = '/home/ada', user = 'ada', cloud = null }) {
    const isDir = (path) => path === '/' || path === home || Object.keys(files).some((name) => name.startsWith(under(path)))
    const has = (path) => Object.prototype.hasOwnProperty.call(files, path)

    function children(dir) {
        const names = new Set()
        for (const name of Object.keys(files)) if (name.startsWith(under(dir))) names.add(name.slice(under(dir).length).split('/')[0])
        return [...names].sort()
    }

    function flags(args, allowed, takesNumber = '') {
        const on = {}
        const rest = []
        for (let i = 0; i < args.length; i += 1) {
            const arg = args[i]
            if (takesNumber && /^-\d+$/.test(arg)) on[takesNumber] = Number(arg.slice(1))
            else if (takesNumber && arg.startsWith(`-${takesNumber}`)) on[takesNumber] = Number(arg.slice(2) || args[(i += 1)])
            else if (/^-[a-zA-Z]+$/.test(arg)) {
                for (const letter of arg.slice(1)) {
                    if (!allowed.includes(letter)) throw new Error(`The option -${letter} is not available here`)
                    on[letter] = true
                }
            } else rest.push(arg)
        }
        return [on, rest]
    }

    function read(cwd, names, input, command) {
        if (!names.length) {
            if (input === null) throw new Error(`${command}: give the name of a file`)
            return [{ name: '', text: input }]
        }
        return names.flatMap((name) => {
            const star = name.includes('*')
            const path = resolvePath(cwd, name, home)
            if (star) {
                const at = path.lastIndexOf('/')
                const dir = path.slice(0, at) || '/'
                const test = new RegExp(`^${path.slice(at + 1).replace(/[.+^${}()|[\]\\?]/g, '\\$&').replace(/\*/g, '.*')}$`)
                const found = children(dir).filter((child) => test.test(child) && has(under(dir) + child))
                if (!found.length) throw new Error(`${command}: ${name}: No such file or directory`)
                return found.map((child) => ({ name: child, text: files[under(dir) + child] }))
            }
            if (has(path)) {
                const [mode, owner] = (modes[path] || `-rw-r--r-- ${user}`).split(' ')
                if (mode[owner === user ? 1 : 7] !== 'r') throw new Error(`${command}: ${name}: Permission denied`)
                return [{ name, text: files[path] }]
            }
            throw new Error(`${command}: ${name}: ${isDir(path) ? 'Is a directory' : 'No such file or directory'}`)
        })
    }

    const commands = {
        help: () => `Commands you can use here:\n${cloud ? 'aws  ' : ''}pwd  ls  cd  cat  head  tail  grep  wc  sort  uniq  cut  find  whoami  echo  clear\nJoin commands with |`,
        ...(cloud && { aws: createAws(cloud, { readFile: (cwd, name) => read(cwd, [name], null, 'aws')[0].text, nameOf: (cwd, name) => resolvePath(cwd, name, home).split('/').at(-1) }) }),
        pwd: (args, state) => state.cwd,
        whoami: () => user,
        echo: (args) => args.join(' '),
        cd: (args, state) => {
            const path = resolvePath(state.cwd, args[0] || '~', home)
            if (!isDir(path)) throw new Error(`cd: ${args[0]}: ${has(path) ? 'Not a directory' : 'No such file or directory'}`)
            state.cwd = path
            return ''
        },
        ls: (args, state) => {
            const [on, rest] = flags(args, 'la')
            const path = resolvePath(state.cwd, rest[0] || '.', home)
            if (has(path)) return rest[0]
            if (!isDir(path)) throw new Error(`ls: ${rest[0]}: No such file or directory`)
            const names = children(path).filter((name) => on.a || !name.startsWith('.'))
            if (!on.l) return names.join('\n')
            return names.map((name) => {
                const full = under(path) + name
                const mode = modes[full] || (has(full) ? `-rw-r--r-- ${user}` : `drwxr-xr-x ${user}`)
                return `${mode.padEnd(16)} ${String(has(full) ? files[full].length : 4096).padStart(6)} ${name}`
            }).join('\n')
        },
        cat: (args, state, input) => read(state.cwd, args, input, 'cat').map((file) => file.text.replace(/\n$/, '')).join('\n'),
        head: (args, state, input) => {
            const [on, rest] = flags(args, '', 'n')
            return read(state.cwd, rest, input, 'head').map((file) => lines(file.text).slice(0, on.n ?? 10).join('\n')).join('\n')
        },
        tail: (args, state, input) => {
            const [on, rest] = flags(args, '', 'n')
            const count = on.n ?? 10
            return read(state.cwd, rest, input, 'tail').map((file) => (count ? lines(file.text).slice(-count).join('\n') : '')).join('\n')
        },
        grep: (args, state, input) => {
            const [on, [pattern, ...names]] = flags(args, 'incvE')
            if (pattern === undefined) throw new Error('grep: give the text to look for')
            let test
            try {
                test = new RegExp(pattern, on.i ? 'i' : '')
            } catch {
                throw new Error('grep: that search pattern is not complete')
            }
            const found = read(state.cwd, names, input, 'grep')
            return found.flatMap((file) => {
                const label = found.length > 1 ? `${file.name}:` : ''
                const hits = lines(file.text).map((text, i) => [text, i + 1]).filter(([text]) => test.test(text) !== Boolean(on.v))
                return on.c ? [`${label}${hits.length}`] : hits.map(([text, n]) => `${label}${on.n ? `${n}:` : ''}${text}`)
            }).join('\n')
        },
        wc: (args, state, input) => {
            const [on, rest] = flags(args, 'lw')
            return read(state.cwd, rest, input, 'wc').map((file) => {
                const l = lines(file.text).length
                const w = file.text.split(/\s+/).filter(Boolean).length
                return [...(on.l || !on.w ? [l] : []), ...(on.w || !on.l ? [w] : []), ...(file.name ? [file.name] : [])].join(' ')
            }).join('\n')
        },
        sort: (args, state, input) => {
            const [on, rest] = flags(args, 'rnu')
            let all = read(state.cwd, rest, input, 'sort').flatMap((file) => lines(file.text))
            const number = (text) => Number.parseFloat(text) || 0
            all.sort((a, b) => (on.n ? number(a) - number(b) : 0) || (a < b ? -1 : a > b ? 1 : 0))
            if (on.u) all = [...new Set(all)]
            if (on.r) all.reverse()
            return all.join('\n')
        },
        uniq: (args, state, input) => {
            const [on, rest] = flags(args, 'c')
            const groups = []
            for (const text of read(state.cwd, rest, input, 'uniq').flatMap((file) => lines(file.text))) {
                if (groups.length && groups.at(-1).text === text) groups.at(-1).count += 1
                else groups.push({ text, count: 1 })
            }
            return groups.map((group) => (on.c ? `${String(group.count).padStart(4)} ${group.text}` : group.text)).join('\n')
        },
        cut: (args, state, input) => {
            let mark = '\t'
            let field = 0
            const names = []
            for (let i = 0; i < args.length; i += 1) {
                if (args[i].startsWith('-d')) mark = args[i].slice(2) || args[(i += 1)] || ' '
                else if (args[i].startsWith('-f')) field = Number(args[i].slice(2) || args[(i += 1)])
                else names.push(args[i])
            }
            if (!(field >= 1)) throw new Error('cut: choose one column, for example -f1')
            return read(state.cwd, names, input, 'cut').flatMap((file) => lines(file.text)).map((text) => (text.includes(mark) ? text.split(mark)[field - 1] ?? '' : text)).join('\n')
        },
        find: (args, state) => {
            const at = args.indexOf('-name')
            const start = args[0] && args[0] !== '-name' ? args[0] : '.'
            const path = resolvePath(state.cwd, start, home)
            if (!isDir(path)) throw new Error(`find: ${start}: No such file or directory`)
            const test = at >= 0 ? new RegExp(`^${(args[at + 1] || '').replace(/[.+^${}()|[\]\\?]/g, '\\$&').replace(/\*/g, '.*')}$`) : /./
            return Object.keys(files).filter((name) => name.startsWith(under(path)) && test.test(name.split('/').at(-1))).sort()
                .map((name) => `${start.replace(/\/$/, '')}/${name.slice(under(path).length)}`).join('\n')
        },
    }

    /** Run one line. Returns { output, cwd, clear, failed }. */
    function run(line, cwd) {
        const state = { cwd }
        try {
            const stages = split(line.trim())
            if (!stages[0].length) return { output: '', cwd }
            if (stages[0][0] === 'clear') return { output: '', cwd, clear: true }
            let input = null
            for (const [name, ...args] of stages) {
                if (!Object.prototype.hasOwnProperty.call(commands, name)) throw new Error(`${name}: command not found. Type help to see the commands.`)
                input = commands[name](args, state, input)
            }
            const all = input.split('\n')
            const output = all.length > MAX_LINES ? [...all.slice(0, MAX_LINES), `(${all.length - MAX_LINES} more lines not shown)`].join('\n') : input
            return { output, cwd: state.cwd }
        } catch (error) {
            return { output: error.message, cwd, failed: true }
        }
    }

    return { run, home, user }
}
