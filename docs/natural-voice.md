# Listen to this lesson

Every lesson has a **Listen to this lesson** button. It plays a recording made once, on our own
computer, with the Kokoro-82M voice (`bf_emma`, British English). Learners download only the
sound they play: about 0.3MB a minute.

The browser's own voice is never used, because on many devices it sounds robotic. A lesson with no
matching recording says "Listening is coming soon for this lesson".

## How it fits together

| Part | What it does |
|---|---|
| `src/lib/speech/speakable.js` | Turns lesson text into words that sound right: money, units, formulas, "Henry VIII", initials |
| `src/lib/speech/recordingKey.js` | Names a recording after the words in the lesson |
| `scripts/voice/pronounce.mjs` | Spelling fixes for the recorded voice only |
| `scripts/voice/record.mjs`, `run.sh` | Make the recordings |
| `functions/audio/[[path]].js` | Serves them from the `adultedu-audio` storage (binding `LESSON_AUDIO`) |
| `src/lib/speech/readAloud.js` | Finds and plays them |

Code, interactive activities, and writing and speaking activities are skipped.

## When a lesson is edited or added

A recording's name comes from the lesson's title, summary and text. Edit the lesson and the name
changes, so the old recording stops being used at once and the lesson says listening is coming soon.
To record what is new, from `frontend/`:

1. `python3 scripts/voice/lessons.py lessons.json` saves the live lessons to a file.
2. `npm run voice:record -- <lessons.json> <model folder> <recordings folder>`. Lessons already
   recorded are skipped. It can be stopped and started again. It needs `ffmpeg`.
3. `zsh scripts/voice/upload.sh <recordings folder>` sends the new files to `adultedu-audio`.
   It remembers what it has sent in `uploaded.txt`.

One lesson is about 10 minutes of sound and takes about 7 minutes to make on one processor core.

Browsers and Cloudflare keep a recording for a year, so **never upload different sound under an old
name**. To record a lesson again when its words have not changed, for example to fix how a word is
said, add its key (the file name without `.mp3`) to `src/lib/speech/remade.js` first. Its new
recording then goes in folder `2`. Upload it, then deploy the website.

To replace every recording, for example with another voice, give `RECORDING_SET` in
`recordingKey.js` a number that has not been used.

The model files (`config.json`, `tokenizer.json`, `tokenizer_config.json`,
`onnx/model_quantized.onnx`) and the recordings are kept outside git, in
`backend/prisma/backups/voice/`. The model's page gives its licence as Apache-2.0.

## Answers

Recordings include the answers, but the page keeps answers closed until the learner asks for them.
While they are closed, the Listen button skips them. `answerTimes.json` holds where they start and
end in each recording. `run.sh` adds new recordings to it, so commit that file and deploy the
website after recording. A recording with no entry plays from start to finish.

## Lines in conversations

"Listen and reply" activities play one short recording for each thing the other person says, in
several British voices. `lineKey.js` names the file after the voice and the words. To record them,
give `run.sh` a file of `{ "voice", "say" }` items in place of lessons, then upload as usual. If a
line has no recording, the page shows its words.

## Limits

- English only. Words in other languages are read with an English accent.
- Listening needs an internet connection.
