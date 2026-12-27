import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import LessonBlock from '../components/lesson/LessonBlock'
import { startOf, tryLab } from '../lib/cloud/models'
import { readJson, readPolicy } from '../lib/cloud/policy'
import { createShell } from '../lib/terminal/shell'

const bucket = {
    type: 'interactive', widget: 'cloud-lab', model: 'bucket', title: 'Set up a bucket', intro: ['Choose the settings.'], hint: 'Think about who opens it.', why: 'Well chosen.',
    settings: [
        { id: 'block', label: 'Block Public Access is on', kind: 'switch', start: false },
        { id: 'access', label: 'Bucket policy', kind: 'choice', start: 'public', options: [{ value: 'public', label: 'Anyone may read' }, { value: 'cdn', label: 'Only CloudFront' }] },
    ],
    tests: [{ say: 'A stranger cannot open a file.', event: 'stranger' }, { say: 'A visitor can see the pictures.', event: 'visitor' }],
    answer: { block: true, access: 'cdn' },
}
const only = (model, settings, test, more = {}) => tryLab({ model, tests: [test], settings: [], ...more }, settings)[0]

describe('cloud labs', () => {
    it('tests the settings, says why, and asks for a new test after a change', async () => {
        const user = userEvent.setup()
        render(<LessonBlock block={bucket} />)
        await user.click(screen.getByRole('button', { name: 'Test my setup' }))
        const lab = screen.getByRole('region', { name: 'Set up a bucket' })
        expect(within(lab).getByText(/Anyone with the address can read it/)).toBeVisible()
        expect(within(lab).getByRole('status')).toHaveTextContent('1 of 2 are true so far.')

        fireEvent.change(within(lab).getByLabelText('Bucket policy'), { target: { value: 'cdn' } })
        expect(within(lab).getByRole('status')).toHaveTextContent('Test it again.')
        await user.click(within(lab).getByRole('button', { name: 'Test my setup' }))
        expect(within(lab).getByRole('status')).toHaveTextContent('All 2 are true. Well chosen.')
    })

    it('offers working settings only after a try, and shows nothing for an unknown lab', async () => {
        const user = userEvent.setup()
        const { rerender } = render(<LessonBlock block={bucket} />)
        expect(screen.queryByRole('button', { name: 'Show settings that work' })).toBeNull()
        await user.click(screen.getByRole('button', { name: 'Test my setup' }))
        await user.click(screen.getByRole('button', { name: 'Show settings that work' }))
        expect(screen.getByLabelText('Block Public Access is on')).toBeChecked()
        rerender(<LessonBlock block={{ ...bucket, model: 'unknown' }} />)
        expect(screen.queryByText('Set up a bucket')).toBeNull()
    })
})

describe('the models behind the labs', () => {
    it('follows a connection through route, address, rules and replies', () => {
        const s = { webRoute: 'internet', webPublic: true, webIn: ['443 anyone'], denyRule: '120', replies: true }
        const visit = { from: 'anyone', to: 'web', port: 443 }
        expect(only('network', s, visit).ok).toBe(true)
        expect(only('network', { ...s, webRoute: 'none' }, visit).got).toMatch(/no internet gateway/)
        expect(only('network', { ...s, webPublic: false }, visit).got).toMatch(/no public address/)
        expect(only('network', { ...s, webIn: [] }, visit).got).toMatch(/No security group rule/)
        expect(only('network', { ...s, replies: false }, visit).got).toMatch(/reply was stopped/)
        const attack = { from: 'blocked', to: 'web', port: 443, want: false }
        expect(only('network', s, attack).ok).toBe(false)
        expect(only('network', { ...s, denyRule: '90' }, attack).ok).toBe(true)
    })

    it('reads address ranges', () => {
        const more = { settings: [{ id: 'vpc', label: 'VPC range' }, { id: 'a', label: 'Subnet A' }] }
        const s = { vpc: '10.1.0.0/16', a: '10.1.4.0/22' }
        expect(only('addresses', s, { check: 'inside', of: 'a', other: 'vpc' }, more).ok).toBe(true)
        expect(only('addresses', s, { check: 'room', of: 'a', least: 1000 }, more).got).toMatch(/1019 can be used/)
        expect(only('addresses', { ...s, a: '10.1.1.0/22' }, { check: 'inside', of: 'a', other: 'vpc' }, more).got).toMatch(/cannot start at that address/)
        expect(only('addresses', { ...s, a: '10.1.1' }, { check: 'inside', of: 'a', other: 'vpc' }, more).got).toMatch(/four numbers and a slash/)
    })

    it('decides a policy as AWS does: deny, then allow, then no', () => {
        const rule = (more) => JSON.stringify({ Statement: [{ Effect: 'Allow', Action: 's3:Get*', Resource: 'arn:aws:s3:::x/*' }, more].filter(Boolean) })
        const ask = { action: 's3:GetObject', resource: 'arn:aws:s3:::x/a.pdf', about: { 'aws:SecureTransport': 'false' }, want: 'allow' }
        expect(only('policy', { policy: rule() }, ask).ok).toBe(true)
        expect(only('policy', { policy: rule() }, { ...ask, action: 's3:PutObject', want: 'deny' }).got).toMatch(/nothing allows it/)
        const deny = rule({ Effect: 'Deny', Action: 's3:*', Resource: '*', Condition: { Bool: { 'aws:SecureTransport': false } } })
        expect(only('policy', { policy: deny }, ask).got).toMatch(/A Deny always wins/)
        expect(only('policy', { policy: deny }, { ...ask, about: { 'aws:SecureTransport': 'true' } }).ok).toBe(true)
        expect(readPolicy('{"Statement": [{"Effect": "allow"}]}').error).toMatch(/capital letter/)
        expect(readPolicy('{"Statement": [{"Effect": "Allow", "Action": "*", "Resource": "*", "Condition": {"IpAddress": {}}}]}').error).toMatch(/does not read/)
    })

    it('says where typed JSON goes wrong', () => {
        expect(readJson('{\n  "a": 1\n  "b": 2\n}').error).toMatch(/line 2\. A comma is missing/)
        expect(readJson('{\n  "a": 1,\n}').error).toMatch(/line 2\. There is a comma after the last item/)
        expect(readJson('{\n  "a": [1, 2]').error).toMatch(/ends too soon/)
        expect(readJson('{ “a”: 1 }').error).toMatch(/straight quotation marks/)
        expect(readJson('{\n  "a": true,\n  "b\n}').error).toMatch(/line 2|line 3/)
        expect(readJson('{ "a": [true, null, -1.5, "x\\"y"] }').data.a).toHaveLength(4)
    })

    it('never breaks the page when a setting is odd', () => {
        expect(only('template', { template: '' }, { type: 'AWS::S3::Bucket' }).ok).toBe(false)
        expect(only('disk', { type: 'missing' }, { event: 'start' }, { types: {} }).got).toMatch(/could not run/)
        expect(startOf({ settings: [{ id: 'a', start: '1' }] })).toEqual({ a: '1' })
    })
})

describe('the pretend AWS command line', () => {
    const shell = () => createShell({ files: { '/home/ada/note.txt': 'hello' }, cloud: { account: '1', person: 'ada', buckets: { photos: { 'a.jpg': 5 } }, servers: [{ id: 'i-1', name: 'web', type: 't3.small', state: 'running' }] } })
    const run = (sh, line) => sh.run(line, sh.home).output

    it('changes its own pretend account and nothing else', () => {
        const one = shell()
        expect(run(one, 'aws s3 cp note.txt s3://photos/')).toBe('upload: ./note.txt to s3://photos/note.txt')
        expect(run(one, 'aws s3 ls s3://photos')).toMatch(/5 a\.jpg\n +5 note\.txt/)
        expect(run(one, 'aws ec2 stop-instances --instance-ids i-1')).toMatch(/"CurrentState": "stopping"/)
        expect(run(one, 'aws ec2 describe-instances | grep State')).toMatch(/stopped/)
        expect(run(shell(), 'aws s3 ls s3://photos')).not.toMatch(/note/)
    })

    it('explains mistakes, and is not there in other lessons', () => {
        expect(run(shell(), 'aws s3 ls s3://none')).toMatch(/does not exist/)
        expect(run(shell(), 'aws iam list-users')).toMatch(/not available here/)
        expect(createShell({ files: {} }).run('aws help', '/').output).toMatch(/command not found/)
    })
})
