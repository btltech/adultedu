import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import LessonBlock from '../components/lesson/LessonBlock'
import { createShell } from '../lib/terminal/shell'

const files = {
    '/home/ada/notes.txt': 'first\nsecond\n',
    '/home/ada/.secret': 'hidden\n',
    '/var/log/auth.log': 'FAIL 10.0.0.5\nOK 10.0.0.7\nfail 10.0.0.5\nFAIL 10.0.0.9\n',
    '/etc/shadow': 'x\n',
}
const shell = createShell({ files, modes: { '/etc/shadow': '-rw-r----- root' } })
const out = (line, cwd = '/home/ada') => shell.run(line, cwd).output

describe('Practice command line', () => {
    it('moves around and lists files', () => {
        expect(out('pwd')).toBe('/home/ada')
        expect(shell.run('cd /var/log', '/home/ada').cwd).toBe('/var/log')
        expect(shell.run('cd ../..', '/var/log').cwd).toBe('/')
        expect(shell.run('cd', '/var/log').cwd).toBe('/home/ada')
        expect(out('ls')).toBe('notes.txt')
        expect(out('ls -a')).toBe('.secret\nnotes.txt')
        expect(out('ls /')).toBe('etc\nhome\nvar')
    })

    it('searches, counts and sorts through pipes', () => {
        expect(out('grep -c FAIL /var/log/auth.log')).toBe('2')
        expect(out('grep -ci fail /var/log/auth.log')).toBe('3')
        expect(out('grep -v FAIL /var/log/auth.log | wc -l')).toBe('2')
        expect(out('grep -i fail /var/log/auth.log | cut -d " " -f2 | sort | uniq -c | sort -rn | head -n 1')).toBe('   2 10.0.0.5')
        expect(out('find / -name "*.log"')).toBe('/var/log/auth.log')
        expect(out('tail -1 notes.txt')).toBe('second')
    })

    it('explains mistakes instead of breaking', () => {
        expect(out('cat missing.txt')).toMatch(/No such file/)
        expect(out('cat /etc/shadow')).toMatch(/Permission denied/)
        expect(out('constructor')).toMatch(/command not found/)
        expect(out('cat notes.txt > other')).toMatch(/does not use >/)
        expect(out('grep "(" notes.txt')).toMatch(/not complete/)
        expect(out('ls |')).toMatch(/missing/)
    })

    it('runs commands, checks answers and gives hints', () => {
        const block = { type: 'interactive', widget: 'terminal-lab', title: 'Find it', files, tasks: [{ ask: 'What is the second word?', answer: ['second'], hint: 'cat notes.txt', why: 'You read the file.' }] }
        render(<LessonBlock block={block} index={0} />)
        fireEvent.change(screen.getByLabelText(/Type a command/), { target: { value: 'cat notes.txt' } })
        fireEvent.click(screen.getByRole('button', { name: 'Run' }))
        expect(screen.getByRole('log').textContent).toContain('second')
        const answer = screen.getByLabelText(/What is the second word/)
        fireEvent.change(answer, { target: { value: 'first' } })
        fireEvent.click(screen.getByRole('button', { name: 'Check' }))
        expect(screen.getByText(/Not yet/)).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: 'Show a hint' }))
        expect(screen.getByText('cat notes.txt', { selector: 'code' })).toBeTruthy()
        fireEvent.change(answer, { target: { value: ' Second ' } })
        fireEvent.click(screen.getByRole('button', { name: 'Check' }))
        expect(screen.getByText('Right. You read the file.')).toBeTruthy()
        expect(screen.getByText('1 of 1 done')).toBeTruthy()
    })
})
