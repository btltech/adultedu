// The languages that lesson programs can run in, and what the page says while they do.
import { canRunCpp, runCpp, stopCpp } from './cpp/cppClient'
import { canRunPython, runPython, stopPython } from './python/pythonClient'

const SHARED = {
    running: 'Running…',
    asking: 'The program is waiting for you to type something.',
    done: 'Finished.',
    checking: 'Checking your code…',
    checked: '',
    'too-much': 'Stopped, because the program printed too much. Check for a loop that never ends.',
    'too-long': 'Stopped after 10 seconds. Check for a loop that never ends.',
    stopped: 'Stopped.',
}

const LANGUAGES = {
    python: {
        name: 'Python',
        firstRun: 'The first run downloads about 6 MB.',
        run: runPython,
        stop: stopPython,
        canRun: canRunPython,
        indentAfter: ':',
        asks: 'Count your uses of input().',
        noReturn: 'None',
        messages: {
            ...SHARED,
            loading: 'Getting Python ready…',
            error: 'Python stopped at an error. The last line says what went wrong.',
            'no-module': 'This page has only the modules that come with Python. Run this program on your own computer to use others.',
            offline: 'Programs on this page cannot reach the internet. Run this one on your own computer.',
            failed: 'Python could not start. Check your connection, then press Run again. An up-to-date browser may also help.',
        },
    },
    cpp: {
        name: 'C++',
        firstRun: 'The first run downloads about 25 MB, so use Wi-Fi if you can. A computer works better than an older phone.',
        run: runCpp,
        stop: stopCpp,
        canRun: canRunCpp,
        canEnd: true,
        indentAfter: '{',
        asks: 'Count the values it reads with std::cin or std::getline.',
        messages: {
            ...SHARED,
            loading: 'Getting the C++ compiler ready. The first time, this downloads about 25 MB…',
            building: 'Building your program…',
            error: 'The program stopped at an error. The last line says what went wrong.',
            mistake: 'The program was not built. Read the first message, fix that line, then try again.',
            'no-exceptions': 'This page cannot run try, throw and catch. Build this program on your own computer.',
            'no-threads': 'This page cannot run threads. Build this program on your own computer.',
            'slow-start': 'The C++ compiler took too long to start, so it was stopped. Check your connection, then press Run again.',
            'slow-build': 'Building the program took too long, so it was stopped. Press Run again. If it happens twice, try a smaller program, or a computer in place of a phone.',
            failed: 'The C++ compiler could not start. Check your connection, then press Run again. It needs an up-to-date browser and some free memory, so a computer may work better than an older phone.',
        },
    },
}

export const languageOf = (name) => LANGUAGES[name] || LANGUAGES.python
