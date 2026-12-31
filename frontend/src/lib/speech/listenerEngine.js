// The few calls we need from TinyASR (include/tinyasr.h in its project).

/** Give it the unpacked files. It returns hear(sound, onHeard, step), which gives the words as text. */
export function startEngine(program, model, speechFinder) {
    const tiny = new WebAssembly.Instance(new WebAssembly.Module(program), { env: { now: () => performance.now() / 1000 } }).exports
    // Looked up each time: the memory moves when it grows.
    const memory = () => new Uint8Array(tiny.memory.buffer)

    function lend(bytes, work) {
        const place = tiny.tinyasr_alloc(bytes.length)
        if (!place) throw new Error('out of memory')
        memory().set(bytes, place)
        try {
            return work(place)
        } finally {
            tiny.tinyasr_dealloc(place, bytes.length)
        }
    }

    function read(place) {
        if (!place) return ''
        const all = memory()
        return new TextDecoder().decode(all.slice(place, all.indexOf(0, place)))
    }

    const PROBLEM = 512
    const must = (make) => lend(new Uint8Array(PROBLEM), (problem) => {
        const made = make(problem, PROBLEM)
        if (!made) throw new Error(read(problem) || 'it would not start')
        return made
    })

    const loaded = lend(model, (first) => lend(speechFinder, (second) => must((problem, size) => tiny.tinyasr_load(first, model.length, second, speechFinder.length, problem, size))))
    const english = new TextEncoder().encode('en\0')

    return function hear(sound, onHeard = () => {}, step = 80_000) {
        const file = lend(english, (language) => must((problem, size) => tiny.tinyasr_file_new(loaded, language, 0, problem, size)))
        let text = ''
        const collect = () => {
            for (let part = tiny.tinyasr_file_next(file); part; part = tiny.tinyasr_file_next(file)) {
                for (const word of JSON.parse(read(part))) text += (word.join || !text ? '' : ' ') + word.text
            }
        }
        try {
            for (let from = 0; from < sound.length; from += step) {
                const some = sound.subarray(from, from + step)
                lend(new Uint8Array(some.buffer, some.byteOffset, some.byteLength), (place) => tiny.tinyasr_file_push(file, place, some.length))
                collect()
                onHeard(Math.min(sound.length, from + step))
            }
            tiny.tinyasr_file_finish(file)
            collect()
        } finally {
            tiny.tinyasr_file_free(file)
        }
        return text.trim()
    }
}
