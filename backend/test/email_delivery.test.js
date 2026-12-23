import { execFile } from 'node:child_process'
import http from 'node:http'
import { promisify } from 'node:util'
import { expect } from 'chai'
import request from 'supertest'
import app from '../src/index.js'
import config from '../src/config/env.js'
import prisma from '../src/lib/db.js'

const run = promisify(execFile)
const API = '/api/v1'

// The mail client is created when the module loads, so live behaviour is
// checked in a separate process with its own settings.
const sendAsLive = (env) => run(process.execPath, ['--input-type=module', '-e', `
    const { canSendEmail, sendPasswordResetEmail } = await import('./src/lib/email.js')
    let failed = null
    try { await sendPasswordResetEmail('someone@example.com', 'https://adult-edu.org/reset-password?token=SECRET') } catch (error) { failed = error.message }
    console.log('RESULT' + JSON.stringify({ can: canSendEmail(), failed }))
    process.exit(0)
`], { env: { ...process.env, NODE_ENV: 'production', SESSION_SECRET: 'x'.repeat(40), RESEND_API_KEY: '', ...env } })
const resultOf = (stdout) => JSON.parse(stdout.match(/RESULT(.*)/)[1])

describe('Email delivery', () => {
    it('fails openly on a live site with no key, and never logs the link', async () => {
        const { stdout, stderr } = await sendAsLive({})
        expect(resultOf(stdout).can).to.equal(false)
        expect(resultOf(stdout).failed).to.include('Email is not set up')
        expect(stdout + stderr).not.to.include('SECRET')
    })

    it('hands the message to the mail service when a key is set', async () => {
        const received = []
        const server = http.createServer((req, res) => {
            let body = ''
            req.on('data', (chunk) => { body += chunk })
            req.on('end', () => {
                received.push({ path: req.url, auth: req.headers.authorization, ...JSON.parse(body) })
                res.setHeader('content-type', 'application/json')
                res.end('{"id":"test"}')
            })
        })
        await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
        try {
            const { stdout } = await sendAsLive({ RESEND_API_KEY: 're_test_only', RESEND_BASE_URL: `http://127.0.0.1:${server.address().port}` })
            expect(resultOf(stdout)).to.deep.equal({ can: true, failed: null })
            expect(stdout).not.to.include('SECRET')
            expect(received).to.have.length(1)
            expect(received[0]).to.include({ path: '/emails', auth: 'Bearer re_test_only', to: 'someone@example.com', from: 'AdultEdu <noreply@adult-edu.org>' })
            expect(received[0].html).to.include('token=SECRET')
        } finally {
            server.close()
        }
    })

    it('says plainly that a reset email cannot be sent, whoever asks', async () => {
        const email = `reset.${Date.now()}@example.com`
        await prisma.user.create({ data: { email, passwordHash: 'not-used' } })
        const health = await request(app).get(`${API}/health`)
        const csrf = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN='))
        const ask = (address) => request(app).post(`${API}/auth/forgot-password`)
            .set('Cookie', [csrf]).set('X-CSRF-Token', csrf.split(';')[0].split('=')[1]).send({ email: address })
        const before = { isProd: config.isProd, apiKey: config.resend.apiKey }
        try {
            config.isProd = true
            config.resend.apiKey = ''
            const known = await ask(email)
            const unknown = await ask(`nobody.${Date.now()}@example.com`)
            expect(known.status).to.equal(503)
            expect(known.body).to.deep.equal(unknown.body)
            expect(known.body.message).to.include('hello@adult-edu.org')
            expect((await prisma.user.findUnique({ where: { email } })).passwordResetToken).to.equal(null)
        } finally {
            config.isProd = before.isProd
            config.resend.apiKey = before.apiKey
            await prisma.user.deleteMany({ where: { email } })
        }
    })

    it('sends only the verify email at sign-up, and one welcome email after it is confirmed', async () => {
        const email = `welcome.${Date.now()}@example.com`
        const agent = request.agent(app)
        const health = await agent.get(`${API}/health`)
        const csrf = health.headers['set-cookie'].find((cookie) => cookie.startsWith('XSRF-TOKEN=')).split(';')[0].split('=')[1]
        const post = (path, body) => agent.post(`${API}/auth/${path}`).set('X-CSRF-Token', csrf).send(body)
        const stored = () => prisma.user.findUnique({ where: { email } })
        try {
            const signup = await post('signup', { email, password: 'Local-Only-Test-1' })
            expect(signup.status).to.equal(201)
            expect(signup.body.verificationEmailSent).to.equal(true)
            const created = await stored()
            expect(created.verificationEmailSentAt).to.be.a('date')
            expect(created.welcomeEmailSentAt).to.equal(null)

            const token = created.emailVerificationToken
            const verified = await post('verify-email', { token })
            expect(verified.status).to.equal(200)
            expect(verified.body.user.emailVerified).to.equal(true)
            const confirmed = await stored()
            expect(confirmed.welcomeEmailSentAt).to.be.a('date')

            expect((await post('verify-email', { token })).status).to.equal(400)
            expect((await stored()).welcomeEmailSentAt).to.deep.equal(confirmed.welcomeEmailSentAt)
        } finally {
            await prisma.user.deleteMany({ where: { email } })
        }
    })

    it('leaves reminder emails off unless they are switched on', () => {
        expect(config.returnReminders.enabled).to.equal(false)
    })
})
