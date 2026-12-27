// @vitest-environment node
// Uses the real Python that learners get, loaded in Node.
import path from 'node:path'
import { loadPyodide } from 'pyodide'
import { beforeAll, describe, expect, it } from 'vitest'
import { createSession } from '../lib/python/session'

let session
const run = (code, answers = [], seed = 1) => {
    let output = ''
    const result = session(code, answers, seed, (text) => { output += text })
    return { result, output }
}

beforeAll(async () => {
    session = createSession(await loadPyodide({ indexURL: `${path.resolve('node_modules/pyodide')}/` }))
}, 60_000)

describe('running a learner\'s program', () => {
    it('shows what the program prints', () => {
        expect(run('for n in range(3):\n    print(n)')).toEqual({ result: 'done', output: '0\n1\n2\n' })
    })

    it('shows an error the way Python does on a computer, without this site\'s own steps', () => {
        const { result, output } = run('town = "Leeds"\nprint(town[5])')
        expect(result).toBe('error')
        expect(output).toBe([
            'Traceback (most recent call last):',
            '  File "program.py", line 2, in <module>',
            '    print(town[5])',
            '          ~~~~^^^',
            'IndexError: string index out of range',
            '',
        ].join('\n'))
        expect(run('print("a"').output).toContain("SyntaxError: '(' was never closed")
    })

    it('asks for each answer in turn, then carries on', () => {
        const code = 'name = input("Name: ")\nage = int(input("Age: "))\nprint(name, age + 1)'
        expect(run(code)).toEqual({ result: 'asking', output: 'Name: ' })
        expect(run(code, ['Ada'])).toEqual({ result: 'asking', output: 'Name: Ada\nAge: ' })
        expect(run(code, ['Ada', '41'])).toEqual({ result: 'done', output: 'Name: Ada\nAge: 41\nAda 42\n' })
    })

    it('repeats the same random choices while a program is waiting for answers', () => {
        const code = 'import random\nprint(random.randint(1, 10**9))'
        expect(run(code, [], 7).output).toBe(run(code, [], 7).output)
        expect(run(code, [], 7).output).not.toBe(run(code, [], 8).output)
    })

    it('starts every program afresh', () => {
        run('import builtins, os\nbuiltins.len = None\nos.environ["KEY"] = "x"\nopen("hall.py", "w").write("cost = 1")\nimport hall\nleft = 1')
        expect(run('import os\nprint(len("abc"), os.listdir("."), "KEY" in os.environ, "left" in globals())').output)
            .toBe('3 [] False False\n')
        run('open("hall.py", "w").write("cost = 2")')
        expect(run('open("hall.py", "w").write("cost = 3")\nimport hall\nprint(hall.cost)').output).toBe('3\n')
    })

    it('cuts off a program that never stops printing, even one that hides errors', () => {
        const flood = run('while True:\n    print("hello")')
        expect(flood.result).toBe('too-much')
        expect(flood.output.length).toBe(20_000)
        expect(run('while True:\n    try:\n        print("y" * 500)\n    except:\n        break').result).toBe('too-much')
    })

    it('says when a program needs something this page does not have', () => {
        expect(run('import requests').result).toBe('no-module')
        expect(run('from urllib.request import urlopen\nurlopen("http://example.invalid", timeout=1)').result).toBe('offline')
        expect(run('open("missing.txt")').result).toBe('error')
    })

    it('checks an exercise by what it gives, prints and uses', () => {
        const checks = [
            { say: 'gives', expr: 'double(2)', value: '4' },
            { say: 'prints', prints: '6' },
            { say: 'shows', shows: ['Hi Ada'], inputs: ['Ada'] },
            { say: 'uses', uses: 'while|for' },
        ]
        const good = 'def double(n):\n    return n * 2\nprint(double(3))'
        expect(session.check(good, checks)).toEqual([
            { ok: true, got: '4', printed: '' },
            { ok: true, got: '6', close: false },
            { ok: false, got: '6', missing: ['Hi Ada'] },
            { ok: false },
        ])
        expect(session.check('def double(n):\n    print(n * 2)', checks)[0]).toMatchObject({ ok: false, got: 'None' })
        expect(session.check('for x in range(0): pass', checks)[3]).toEqual({ ok: true })
    })

    it('says why an exercise could not be checked', () => {
        const [stopped, asks, close, flag] = [
            session.check('print(town)', [{ prints: 'Leeds' }]),
            session.check('input()', [{ prints: 'Leeds' }]),
            session.check('print("leeds ")', [{ prints: 'Leeds' }]),
            session.check('x = 1', [{ expr: 'x', value: 'True' }]),
        ].map(([one]) => one)
        expect(stopped).toEqual({ ok: false, why: 'error', got: "NameError: name 'town' is not defined" })
        expect(asks).toEqual({ ok: false, why: 'asks' })
        expect(close).toMatchObject({ ok: false, close: true })
        expect(flag.ok).toBe(false)
    })
})
