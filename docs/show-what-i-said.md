# Show what I said

After recording in a speaking or conversation activity, a learner can press **Show what I said** to
see their words in writing. It is practice help only. It never marks, and it never judges how
someone speaks.

The recording never leaves the device. The browser downloads a small program once (about 35 MB, only
after the button is pressed), keeps it, and runs it there.

## How it fits together

| Part | What it does |
|---|---|
| `src/components/lesson/SaidWords.jsx` | The button, the progress and the words |
| `src/lib/speech/listener.js` | Decides if the device can do it, prepares the sound, starts and stops the worker |
| `src/lib/speech/listener.worker.js` | Downloads and keeps the files, then does the work away from the page |
| `src/lib/speech/listenerEngine.js` | The calls to TinyASR |
| `src/lib/speech/listenerFiles.js` | The version, names and sizes of the files |
| `src/lib/speech/britishSpelling.js` | Changes "neighbor" to "neighbour", because the program writes American spellings |
| `functions/listener/[[path]].js` | Serves the files from `adultedu-audio`, under `listener/` |

The button is not shown on browsers that cannot run it, or on phones that report under 2 GB of memory.
While it works it uses about 110 MB, and gives it back as soon as it finishes.

## The program

[TinyASR](https://github.com/dkaraush/tinyasr) by dkaraush, under the Apache License 2.0, with the
Silero VAD speech finder (MIT). We use its files unchanged, from one fixed version. The licence is
stored beside them.

It has two main English models. We use `en-es-it-pt`. The other, `en-ru-uk`, turned "half past six" into
"11:30" in our tests.

## Putting the files in storage

From `frontend/`, signed in to Cloudflare: `zsh scripts/listener/upload.sh`. It fetches the files,
checks them against the ones we tested, and sends them. Do this before the website goes live, or the
button will say that it did not work.

To move to a newer version, change the commit and checksums there, and the version and sizes in
`listenerFiles.js`, then test with real voices. Never put different files under an old version:
browsers keep them for a year.

## What it gets wrong

It mishears some words, most often names and places, strong accents and noisy rooms. It leaves out most
"ums", and can miss a whole phrase. It has not been tested with many real learners, so keep the
warning beside the words, and do not use it for marks or for short answers such as "B".
