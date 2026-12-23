import { Router } from 'express'
import prisma from '../lib/db.js'
import { countUse, looksAutomated, siteUseReport, USAGE_EVENTS } from '../lib/siteUse.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { usageLimiter } from '../middleware/rateLimiter.js'

const router = Router()
const RANGES = [7, 30, 90]

/**
 * POST /usage
 * Adds one to today's total. Open to guests, and keeps nothing about them.
 */
router.post('/usage', usageLimiter, async (req, res, next) => {
    try {
        const { event, track } = req.body || {}
        const rule = typeof event === 'string' && Object.hasOwn(USAGE_EVENTS, event) ? USAGE_EVENTS[event] : null
        if (!rule) return res.status(400).json({ error: 'Bad Request', message: 'Unknown event.' })
        if (looksAutomated(req.get('user-agent'))) return res.status(204).end()

        let trackId = ''
        if (rule.course) {
            const course = typeof track === 'string' && await prisma.track.findUnique({ where: { slug: track }, select: { id: true, isLive: true } })
            if (!course || !course.isLive) return res.status(400).json({ error: 'Bad Request', message: 'Unknown course.' })
            trackId = course.id
        }

        await countUse(event, trackId)
        return res.status(204).end()
    } catch (error) {
        return next(error)
    }
})

/** GET /admin/site-use?days=7|30|90 */
router.get('/admin/site-use', requireAuth, requireAdmin, async (req, res, next) => {
    try {
        const days = Number(req.query.days || 30)
        if (!RANGES.includes(days)) return res.status(400).json({ error: 'Bad Request', message: 'Choose 7, 30 or 90 days.' })
        return res.json(await siteUseReport(days))
    } catch (error) {
        return next(error)
    }
})

export default router
