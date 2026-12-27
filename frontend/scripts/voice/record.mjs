// Records lessons with the Kokoro voice, one MP3 for each lesson. See docs/natural-voice.md.
//   node scripts/voice/record.mjs <lessons.json> <model folder> <output folder>
// The file can also hold single lines from conversations, as { voice, say }.
// Several copies can run at once: each claims a lesson before recording it. Finished
// recordings are skipped, so it can be stopped and started again at any time.
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'node:fs'
import path from 'node:path'
import { AutoTokenizer, StyleTextToSpeech2Model, env } from '@huggingface/transformers'
import { KokoroTTS } from 'kokoro-js'
import { withAnswerSections } from '../../src/lib/answerSections.js'
import { lessonToPieces } from '../../src/lib/speech/speakable.js'
import { pronounce } from './pronounce.mjs'
import { linePath } from '../../src/lib/speech/lineKey.js'
import { recordingPath } from '../../src/lib/speech/recordingKey.js'

const [lessonFile, modelFolder, output] = process.argv.slice(2).map((name) => path.resolve(name))
const VOICE = 'bf_emma'
const SPEED = 0.95
const RATE = 24000
const LONGEST = 500 // the model drops anything past 510 sounds
const PAUSE = { sentence: 0.12, piece: 0.35, heading: 0.6 }
const STALE_CLAIM = 60 * 60 * 1000

env.allowRemoteModels = false
env.localModelPath = `${modelFolder}/`
const model = await StyleTextToSpeech2Model.from_pretrained('v1.0', {
    dtype: 'q8', device: 'cpu', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 },
})
const tokenizer = await AutoTokenizer.from_pretrained('v1.0')
class TooLong extends Error {}
const tts = new KokoroTTS(model, (text) => {
    const tokens = tokenizer(text, { truncation: false })
    if (tokens.input_ids.dims.at(-1) > LONGEST) throw new TooLong()
    return tokens
})

function halve(text) {
    const middle = text.length / 2
    const nearest = (pattern) => [...text.matchAll(pattern)].map((match) => match.index + 1)
        .filter((at) => at > text.length * 0.2 && at < text.length * 0.8)
        .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0]
    const at = nearest(/[;:,](?= )/g) ?? nearest(/ /g)
    if (!at) throw new Error(`Cannot split: ${text.slice(0, 80)}`)
    return [text.slice(0, at).trim(), text.slice(at).trim()]
}

async function say(text, voice = VOICE) {
    if (!/[\p{L}\p{N}]/u.test(text)) return []
    try {
        return [(await tts.generate(pronounce(text), { voice, speed: SPEED })).audio]
    } catch (error) {
        if (!(error instanceof TooLong)) throw error
        const [first, second] = halve(text)
        return [...await say(first, voice), ...await say(second, voice)]
    }
}

const quiet = (seconds) => new Float32Array(Math.round(seconds * RATE))

// Where the answers begin and end, in seconds: the Listen button skips them while the page hides them.
function answerTimes(lesson, starts) {
    const pieces = (blocks) => lessonToPieces({ ...lesson, contentBlocks: blocks }).length
    return withAnswerSections(lesson.contentBlocks).filter((part) => part.answers).map((part) => {
        const from = starts[pieces(lesson.contentBlocks.slice(0, part.index))]
        const to = starts[pieces(lesson.contentBlocks.slice(0, part.answers.at(-1).index + 1))]
        return [from, to].filter((time) => time !== undefined).map((time) => Number(time.toFixed(1)))
    })
}

const lengthOf = (sound) => sound.reduce((sum, part) => sum + part.length, 0) / RATE

async function record(lesson, starts) {
    if (lesson.say) return [quiet(PAUSE.sentence), ...await say(lesson.say, lesson.voice), quiet(PAUSE.sentence)]
    const sound = []
    for (const piece of lessonToPieces(lesson)) {
        starts.push(lengthOf(sound))
        if (piece.heading && sound.length) sound.push(quiet(PAUSE.heading))
        for (const sentence of piece.sentences) sound.push(...await say(sentence), quiet(PAUSE.sentence))
        sound.push(quiet(PAUSE.piece))
    }
    return sound
}

function encode(sound, file) {
    return new Promise((resolve, reject) => {
        const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-f', 'mp3', file], { stdio: ['pipe', 'inherit', 'inherit'] })
        ffmpeg.on('error', reject)
        ffmpeg.on('close', (code) => (code ? reject(new Error(`ffmpeg ${code}`)) : resolve()))
        for (const part of sound) ffmpeg.stdin.write(Buffer.from(part.buffer, part.byteOffset, part.byteLength))
        ffmpeg.stdin.end()
    })
}

for (const lesson of JSON.parse(readFileSync(lessonFile, 'utf8'))) {
    const file = path.join(output, await (lesson.say ? linePath(lesson) : recordingPath(lesson)))
    const claim = `${file}.claim`
    if (existsSync(file)) continue
    mkdirSync(path.dirname(file), { recursive: true })
    if (existsSync(claim) && Date.now() - statSync(claim).mtimeMs > STALE_CLAIM) rmSync(claim, { recursive: true })
    try { mkdirSync(claim) } catch { continue }
    const started = Date.now()
    try {
        const starts = []
        const sound = await record(lesson, starts)
        const seconds = lengthOf(sound)
        await encode(sound, `${file}.part`)
        const answers = lesson.say ? [] : answerTimes(lesson, starts)
        if (answers.length) appendFileSync(path.join(output, 'answers.tsv'), `${path.basename(file, '.mp3')}\t${JSON.stringify(answers)}\n`)
        renameSync(`${file}.part`, file)
        appendFileSync(path.join(output, 'log.tsv'), [lesson.id || lesson.voice, seconds.toFixed(1), ((Date.now() - started) / 1000).toFixed(1), statSync(file).size, lesson.track, lesson.title || lesson.say].join('\t') + '\n')
    } catch (error) {
        appendFileSync(path.join(output, 'errors.tsv'), `${lesson.id || lesson.voice}\t${lesson.title || lesson.say}\t${error.message}\n`)
    }
    rmSync(claim, { recursive: true, force: true })
}
