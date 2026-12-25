import rateLimit, { ipKeyGenerator } from 'express-rate-limit'
import { createHash } from 'node:crypto'
import { isIP } from 'node:net'

const QUARTER_HOUR = 15 * 60 * 1000
const TOO_MANY = { error: 'Too Many Requests', message: 'Too many requests, please try again later.' }
const TOO_MANY_AUTH = { error: 'Too Many Requests', message: 'Too many attempts. Please wait 15 minutes and try again.' }

/**
 * The learner's own address. The website passes requests on, so req.ip is an
 * address that visitors all over the world share. The website sends the real
 * one in this header.
 *
 * Someone calling the API directly could invent the header, so every limit that
 * uses it is backed by a ceiling on the address that really connected.
 */
export function clientAddress(req) {
    const forwarded = req.get?.('x-adultedu-client-ip')?.trim()
    return ipKeyGenerator(forwarded && isIP(forwarded) ? forwarded : req.ip)
}

const hash = (value) => createHash('sha256').update(value).digest('hex')

// apiLimiter runs before route authentication, so req.user is not available.
// The session cookie is already parsed at this point and is a stable,
// per-learner identifier. Hash it so the raw session token never becomes a
// rate-limit key in logs or diagnostics. Anonymous traffic remains IP-keyed.
export function apiRateLimitKey(req) {
    const sessionToken = req.cookies?.session
    return sessionToken ? `session:${hash(sessionToken)}` : `ip:${clientAddress(req)}`
}

const limiter = (options) => rateLimit({
    windowMs: QUARTER_HOUR,
    standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
    legacyHeaders: false, // Disable the `X-RateLimit-*` headers
    keyGenerator: (req) => `ip:${clientAddress(req)}`,
    message: TOO_MANY,
    ...options,
})

// Always listed after the visitor's own limit. A visitor who is already blocked
// then stops there, and cannot use up the room everyone else shares.
const ceiling = (max, message) => limiter({
    max, message, standardHeaders: false, keyGenerator: (req) => `connection:${ipKeyGenerator(req.ip)}`,
})

// Usage counts have their own limit, so they never use up a learner's.
const isUsageCount = (req) => req.path === '/usage'

// One learner needs about two requests for each answer. Guests are counted by
// connection, so a whole class or library has to fit in the guest allowance.
export const apiLimiter = [
    limiter({ max: (req) => (req.cookies?.session ? 400 : 2000), keyGenerator: apiRateLimitKey, skip: isUsageCount }),
    ceiling(20000, TOO_MANY),
]

// Room for a class to sign up, confirm and sign in together.
export const authLimiter = [
    limiter({ max: 150, message: TOO_MANY_AUTH }),
    ceiling(1000, TOO_MANY_AUTH),
]

const emailKey = (req) => `email:${hash(String(req.body?.email || '').toLowerCase().trim())}`

// Guessing one person's password stays slow. Wrong guesses count against the
// place they come from, so a stranger cannot lock the real person out. The
// second limit covers guesses spread over many places.
export const loginAccountLimiter = [
    limiter({
        max: 20, message: TOO_MANY_AUTH, skipSuccessfulRequests: true,
        keyGenerator: (req) => `${emailKey(req)}|ip:${clientAddress(req)}`,
    }),
    limiter({ max: 100, message: TOO_MANY_AUTH, keyGenerator: emailKey, skipSuccessfulRequests: true }),
]

// Nobody can fill someone else's inbox with reset emails.
export const resetEmailLimiter = limiter({ max: 5, message: TOO_MANY_AUTH, keyGenerator: emailKey })

// High enough for a college sharing one connection.
export const usageLimiter = [
    limiter({ max: 600, keyGenerator: apiRateLimitKey }),
    ceiling(20000, TOO_MANY),
]

// Reporting a question is an unauthenticated write, and the per-user duplicate
// check in the route cannot cover anonymous submissions. Without this, one IP
// could fill the moderation queue up to the general API budget.
const TOO_MANY_REPORTS = { error: 'Too Many Requests', message: 'Too many reports from this connection. Please try again later.' }
export const reportLimiter = [
    limiter({
        windowMs: 60 * 60 * 1000, // 1 hour
        max: 15, // generous for a real learner, useless for flooding
        // Signed-in learners get an independent bucket, so a shared library or
        // college connection cannot exhaust the allowance for everyone.
        keyGenerator: (req) => (req.user?.id ? `user:${req.user.id}` : `ip:${clientAddress(req)}`),
        message: TOO_MANY_REPORTS,
    }),
    ceiling(200, TOO_MANY_REPORTS),
]
