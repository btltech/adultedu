// Adds the answer times of new recordings to src/lib/speech/answerTimes.json, so the Listen button
// can skip the answers while the page hides them. run.sh does this after recording.
//   node scripts/voice/answer-times.mjs <recordings folder>
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const made = path.join(path.resolve(process.argv[2]), 'answers.tsv')
const target = process.argv[3] || fileURLToPath(new URL('../../src/lib/speech/answerTimes.json', import.meta.url))
const times = JSON.parse(readFileSync(target, 'utf8'))
if (existsSync(made)) {
    for (const line of readFileSync(made, 'utf8').trim().split('\n')) {
        const [name, answers] = line.split('\t')
        times[name] = JSON.parse(answers)
    }
}
writeFileSync(target, `{\n${Object.keys(times).sort().map((name) => `"${name}":${JSON.stringify(times[name])}`).join(',\n')}\n}\n`)
console.log(`${Object.keys(times).length} recordings have answer times.`)
