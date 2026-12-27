// Small working models of cloud services for the practice labs. Each takes the learner's settings
// and one test, and works out what would happen. Nothing here contacts a real cloud, and every price
// comes from the lesson, which says that it is invented.
import { decide, readJson, readPolicy } from './policy'

const pounds = (value) => `£${value.toFixed(2)}`
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const yes = (got) => ({ ok: true, got })
const no = (got) => ({ ok: false, got })
/** For tests where being stopped can be the right result. */
const wanted = (happened, want, got) => ({ ok: happened === (want !== false), got })

const NAMES = { anyone: 'a stranger', office: 'the office', blocked: 'the hostile address', web: 'the web server', app: 'the app server', db: 'the database', balancer: 'the load balancer' }

/** Follows one connection: route, public address, network ACL, then security group. */
function network(s, t) {
    const outside = ['anyone', 'office', 'blocked'].includes(t.from)
    const who = NAMES[t.from]
    if (t.event) {
        const open = t.of.find((place) => (t.event === 'private' || t.private) && s[`${place}Route`] === 'internet')
        if (open) return no(`The subnet for ${NAMES[open]} has a route to an internet gateway, so it is public.`)
        const loose = t.event === 'tight' && t.of.find((place) => (s[`${place}In`] || []).some((rule) => rule.endsWith(' anyone')))
        return loose ? no(`The group for ${NAMES[loose]} lets anyone in. Only the subnet is protecting it.`) : yes(t.event === 'private' ? 'Neither has a route to an internet gateway.' : 'Every rule names one group.')
    }
    if (t.to === 'internet') {
        const route = s[`${t.from}Route`]
        if (route === 'nat') return wanted(true, t.want, 'It got out through the NAT gateway.')
        if (route === 'internet' && s[`${t.from}Public`]) return wanted(true, t.want, 'It got out through the internet gateway.')
        return wanted(false, t.want, route === 'internet' ? 'Stopped. It has a route out but no public address of its own.' : 'Stopped. Its route table has no way out to the internet.')
    }
    if (t.to === 'storage') {
        if (s.storageDoor) return yes('It reached the storage by the private door. Nothing went over the internet.')
        const out = s[`${t.from}Route`] === 'nat'
        return no(out ? 'It reached the storage, but through the NAT gateway, which charges for every gigabyte.' : 'Stopped. It has no route to the storage.')
    }
    if (outside) {
        if (s[`${t.to}Route`] !== 'internet') return wanted(false, t.want, `Stopped. The route table for ${NAMES[t.to]} has no internet gateway.`)
        if (!s[`${t.to}Public`]) return wanted(false, t.want, `Stopped. ${NAMES[t.to][0].toUpperCase()}${NAMES[t.to].slice(1)} has no public address.`)
        if (s.denyRule) {
            const rules = [{ n: Number(s.denyRule), allow: false, hits: t.from === 'blocked' }, { n: 100, allow: true, hits: t.port === 443 }].filter((rule) => rule.hits).sort((a, b) => a.n - b.n)
            const first = rules[0]
            if (!first) return wanted(false, t.want, 'Stopped by the last rule of the network ACL, which refuses the rest.')
            if (!first.allow) return wanted(false, t.want, `Stopped by rule ${first.n} of the network ACL.`)
            if (!s.replies) return wanted(false, t.want, 'The request got in, but the reply was stopped. The network ACL has no rule that lets replies out.')
        }
    }
    const rule = (s[`${t.to}In`] || []).find((one) => { const [port, source] = one.split(' '); return Number(port) === t.port && (source === 'anyone' || source === t.from) })
    if (!rule) return wanted(false, t.want, `Stopped. No security group rule lets ${who} in on port ${t.port}.`)
    return wanted(true, t.want, `Connected on port ${t.port}.`)
}

export function readRange(text) {
    const match = /^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/.exec(String(text || '').trim())
    if (!match) return null
    const [a, b, c, d, size] = match.slice(1).map(Number)
    if ([a, b, c, d].some((n) => n > 255) || size > 32) return null
    const start = ((a * 256 + b) * 256 + c) * 256 + d
    const total = 2 ** (32 - size)
    return { start, end: start + total - 1, total, size, even: start % total === 0 }
}

function addresses(s, t, block) {
    const label = (id) => block.settings.find((one) => one.id === id)?.label || id
    for (const id of [t.of, t.other].filter((one) => one && s[one] !== undefined)) {
        const range = readRange(s[id])
        if (!range) return no(`${label(id)}: write four numbers and a slash, such as 10.0.1.0/24.`)
        if (!range.even) return no(`${label(id)}: a /${range.size} range cannot start at that address.`)
        if (id !== 'office' && (range.size < 16 || range.size > 28)) return no(`${label(id)}: AWS allows sizes from /16 to /28 here.`)
    }
    const one = readRange(s[t.of])
    if (t.check === 'room') return { ok: one.total - 5 >= t.least, got: `${one.total} addresses. AWS keeps 5, so ${one.total - 5} can be used.` }
    const other = readRange(s[t.other] ?? t.other)
    if (t.check === 'inside') return one.start >= other.start && one.end <= other.end ? yes('It fits inside.') : no('Some of its addresses are outside.')
    return one.end < other.start || other.end < one.start ? yes('They share no addresses.') : no('They overlap, so some addresses would mean two places.')
}

function bucket(s, t) {
    const open = s.access === 'public' && !s.block
    if (t.event === 'stranger') return open ? no('The file opened. Anyone with the address can read it.') : yes(s.access === 'public' ? 'Refused. Block Public Access overrode the open policy.' : 'Refused.')
    if (t.event === 'visitor') return s.access === 'cdn' || open ? yes('The picture loaded.') : no('Refused. Nothing gives the website permission to read the picture.')
    if (t.event === 'slip') return s.block ? yes('Block Public Access overrode the mistake.') : no('Nothing overrode the mistake, so strangers could read every file.')
    const kept = s.versions && (s.keepOld === 'always' || t.days <= Number(s.keepOld))
    if (t.event === 'recover') return kept ? yes('Recovered. The earlier version was still there.') : no(s.versions ? 'Lost. The rule had already removed the earlier version.' : 'Lost. The bucket kept no earlier version.')
    return kept ? no('It is still stored, and still charged for.') : yes(s.versions ? 'Removed by the rule.' : 'There was no earlier version to keep.')
}

const SHELVES = { standard: 'Standard', ia: 'Standard-IA', deep: 'Glacier Deep Archive' }
function lifecycle(s, t, block) {
    const ia = s.toIa === 'never' ? Infinity : Number(s.toIa)
    const deep = s.toDeep === 'never' ? Infinity : Number(s.toDeep)
    const end = s.remove === 'never' ? Infinity : Number(s.remove)
    const shelf = (day) => (day >= end ? null : day >= deep ? 'deep' : day >= ia ? 'ia' : 'standard')
    if (t.event === 'open') {
        const at = shelf(t.day)
        if (!at) return no('It had already been deleted.')
        return at === 'deep' && t.soon ? no('It is in Glacier Deep Archive. A standard restore can take up to 12 hours.') : yes(`It is in ${SHELVES[at]}.${at === 'deep' ? ' A restore takes hours, which is fine here.' : ' It opened at once.'}`)
    }
    if (t.event === 'kept') return shelf(t.day) ? yes(`Still there, in ${SHELVES[shelf(t.day)]}.`) : no('It had already been deleted.')
    if (t.event === 'gone') return shelf(t.day) ? no('It is still stored.') : yes('Deleted by the rule.')
    let total = 0
    for (let month = 0; month < t.months; month += 1) {
        const at = shelf(month * 30)
        if (!at) break
        total += block.gb * block.rates[at] + (block.reading[month] || 0) * (at === 'standard' ? 0 : block.rates.read)
    }
    return { ok: total <= t.most, got: `It costs ${pounds(total)}.` }
}

function servers(s, t, block) {
    const least = Number(s.least)
    const most = Number(s.most)
    if (least > most) return no('The smallest number is bigger than the largest number.')
    const need = (one) => Math.ceil(one.visitors / block.perServer)
    const running = (one) => Math.min(most, Math.max(least, need(one)))
    if (t.event === 'cope') {
        const bad = block.day.find((one) => running(one) < need(one))
        return bad ? no(`At ${bad.time} it needed ${count(need(bad), 'server')} and had ${running(bad)}. Some visitors were turned away.`) : yes('Every visitor was served.')
    }
    if (t.event === 'zone') {
        const zones = Number(s.zones)
        const at = block.day.find((one) => one.time === t.time)
        const left = running(at) - Math.ceil(running(at) / zones)
        return { ok: left >= need(at), got: `${count(running(at), 'server')} in ${count(zones, 'zone')}: ${left} left running, and ${need(at)} needed.` }
    }
    const hours = block.day.reduce((sum, one) => sum + running(one) * one.hours, 0)
    return { ok: hours * block.rate <= t.most, got: `${count(hours, 'server hour')}, which is ${pounds(hours * block.rate)}.` }
}

function bill(s, t, block) {
    const parts = block.work.map((one) => {
        const how = block.ways[s[one.id]]
        return { ...one, how, cost: one.servers * (how.always ? 730 : one.hours) * how.rate }
    })
    if (t.event === 'safe') {
        const one = parts.find((part) => part.id === t.of)
        return one.how.canStop && !one.canStop ? no('AWS took the spare capacity back, and the work stopped.') : yes(one.how.canStop ? 'It was interrupted once, and started again without harm.' : 'It kept running.')
    }
    const total = parts.reduce((sum, one) => sum + one.cost, 0)
    return { ok: total <= t.most, got: `The month costs ${pounds(total)}: ${parts.map((one) => `${one.name} ${pounds(one.cost)}`).join(', ')}.` }
}

function saving(s, t, block) {
    const size = block.sizes[s.size]
    if (t.event === 'busy') { const load = Math.round(block.peak / size.power); return { ok: load <= 80, got: `At the busiest time the server is ${load}% busy.` } }
    if (t.event === 'open') { const works = s.hours === 'always' || (s.hours === 'long' && t.time !== 'Sunday, 3am') || (s.hours === 'short' && t.time === 'Tuesday, 11am'); return works ? yes('The server was on.') : no('The server was switched off.') }
    if (t.event === 'data') return s.disk === 'delete' ? no('The disk was deleted with no copy. The old records are gone.') : yes(s.disk === 'snapshot' ? 'The records are safe in the snapshot.' : 'The records are still on the disk.')
    const hours = { always: 730, long: 380, short: 220 }[s.hours]
    const total = hours * size.rate + block.disk[s.disk]
    return { ok: total <= t.most, got: `Server ${pounds(hours * size.rate)}, old disk ${pounds(block.disk[s.disk])}. Total ${pounds(total)}.` }
}

function budget(s, t) {
    const line = Number(s.amount) * Number(s.percent) / 100
    const day = t.spent.findIndex((sum) => sum >= line)
    const told = day < 0 ? null : t.days[day]
    if (t.want === 'quiet') return told === null ? yes(`No message. Spending stayed under ${pounds(line)}.`) : no(`A message went out on day ${told}, though nothing was wrong.`)
    if (told === null) return no(`No message. Spending never reached ${pounds(line)}.`)
    if (!s.who) return no(`Spending passed ${pounds(line)} on day ${told}, but nobody was on the list to be told.`)
    return { ok: told <= t.by, got: `The message went out on day ${told}, when spending had passed ${pounds(line)}.` }
}

function database(s, t) {
    if (t.event === 'zone') return s.standby ? yes('RDS switched to the standby. Connections dropped briefly and came back.') : no('The database was down until it could be rebuilt.')
    if (t.event === 'reports') return Number(s.copies) > 0 ? yes('The reports ran on the read replica, and the tills stayed quick.') : no(`The reports and the tills shared one database, and the tills slowed down.${s.standby ? ' The standby does not answer questions.' : ''}`)
    if (t.event === 'mistake') return Number(s.keep) >= t.days ? yes('Restored to a new database, as it was one minute before the mistake.') : no(Number(s.keep) ? `Backups go back only ${count(Number(s.keep), 'day')}.` : 'Automated backups were off, so there was nothing to restore.')
    if (t.event === 'stranger') return s.open ? no('The database answered. Strangers can now try passwords on it.') : yes('No answer. The database has no public address.')
    const total = t.base * (s.standby ? 2 : 1) + t.base * Number(s.copies)
    return { ok: total <= t.most, got: `It costs ${pounds(total)} a month.` }
}

function table(s, t, block) {
    const { items } = block
    if (s.key === s.sort) return no('The partition key and the sort key must be different.')
    if (t.event === 'unique') {
        const seen = new Set(items.map((item) => `${item[s.key]}|${s.sort === 'none' ? '' : item[s.sort]}`))
        return seen.size === items.length ? yes(`All ${items.length} items have a place of their own.`) : no(`Only ${seen.size} of ${items.length} items were kept. Items with the same key replaced each other.`)
    }
    if (t.event === 'spread') {
        const groups = {}
        for (const item of items) groups[item[s.key]] = (groups[item[s.key]] || 0) + 1
        const share = Math.round(Math.max(...Object.values(groups)) / items.length * 100)
        return { ok: share <= t.most, got: `The busiest key holds ${share}% of the items.` }
    }
    const [field, value] = Object.entries(t.find)[0]
    if (field !== s.key) return no(`It had to scan the whole table: ${items.length} items read.`)
    const read = items.filter((item) => item[field] === value && (!t.since || s.sort !== t.since[0] || item[t.since[0]] >= t.since[1])).length
    return { ok: read <= t.most, got: `It read ${count(read, 'item')} of ${items.length}.` }
}

function cache(s, t) {
    if (t.event === 'private') return s.account === '0' ? yes('Each visitor got a page made for them.') : no('A second visitor was shown the first visitor’s account page.')
    const keep = Number(s[t.what])
    if (t.event === 'change') {
        if (t.what === 'poster' && s.names) return yes('The new poster has a new name, so no old copy could be shown.')
        return keep <= t.after ? yes('The visitor saw the new version.') : no(`The visitor saw the old version. The copy is kept for ${count(keep, 'minute')}.`)
    }
    const asks = keep ? Math.ceil(60 / keep) : t.visits
    return { ok: asks <= t.most, got: `Your server was asked ${count(asks, 'time')} in the hour.` }
}

const METHODS = { all: { share: 100, back: 20 }, rolling: { share: 25, back: 15 }, canary: { share: 10, back: 1 }, blue: { share: 100, back: 1 } }
function release(s, t) {
    if (t.event === 'caught') return s.tests ? yes('The tests failed, so the pipeline stopped. No visitor saw it.') : no('Nothing tested it, so the fault went live.')
    if (t.event === 'agreed') return s.approval ? yes('It waited for a person to approve it.') : no('It went live on its own.')
    const { share, back } = METHODS[s.method]
    if (t.event === 'share') return { ok: share <= t.most, got: `${share}% of visitors had the faulty version when the fault showed.` }
    const time = (s.alarm ? 5 : 60) + back
    return { ok: time <= t.most, got: `${s.alarm ? 'The alarm noticed in 5 minutes.' : 'Nobody noticed for an hour.'} Going back took ${count(back, 'minute')}. Total ${time}.` }
}

function update(s, t) {
    const tasks = Number(s.tasks)
    const low = Math.ceil(tasks * Number(s.low) / 100)
    const high = Math.floor(tasks * Number(s.high) / 100)
    if (t.event === 'fault') return s.breaker ? yes('The new tasks kept failing, so ECS went back to the last version that worked.') : no('ECS kept starting new tasks that failed, over and over.')
    if (low >= tasks && high <= tasks) return no('The update could not start. ECS may neither stop an old task nor start a new one.')
    if (t.event === 'room') return { ok: high <= t.most, got: `Up to ${count(high, 'task')} ran at once.` }
    return { ok: low >= t.least, got: `At the lowest point, ${count(low, 'healthy task')} served visitors.` }
}

const RESTORE = { instant: [0, 'at once'], flexible: [5, 'in up to 5 hours'], deep: [12, 'in up to 12 hours'] }
function recovery(s, t) {
    if (t.event === 'lose') return { ok: Number(s.every) <= t.most, got: `Up to ${count(Number(s.every), 'hour')} of work could be lost.` }
    if (t.event === 'back') { const [hours, words] = RESTORE[s.store]; return { ok: hours + t.work <= t.most, got: `The copy can be read ${words}. With ${count(t.work, 'hour')} to load it, that is ${count(hours + t.work, 'hour')}.` } }
    if (t.event === 'region') return s.place === 'other' ? yes('The copy in the other Region was untouched.') : no('The copy was in the same Region, so it could not be reached.')
    if (t.event === 'stolen') return s.lock ? yes('Refused. Object Lock keeps the copies until the date you set.') : no('The copies were deleted.')
    return null
}

function disk(s, t, block) {
    const type = block.types[s.type]
    if (t.event === 'start') return type.boot ? yes('The server started from it.') : no('A server cannot start from this type of volume.')
    if (t.event === 'small') return { ok: type.iops >= t.least, got: `It manages ${type.iops.toLocaleString('en-GB')} small reads and writes a second.` }
    if (t.event === 'copy') { const minutes = Math.round(t.gb * 1000 / type.mb / 60); return { ok: minutes <= t.most, got: `At ${type.mb} MB a second, it took ${count(minutes, 'minute')}.` } }
    if (t.event === 'lost') return s.snapshots === 'none' ? no('There was no snapshot, so the work was lost.') : { ok: Number(s.snapshots) <= t.most, got: `The last snapshot was up to ${count(Number(s.snapshots), 'hour')} old.` }
    if (t.event === 'secret') return s.secret ? yes('The data on it cannot be read without the key.') : no('The volume is not encrypted.')
    const total = block.gb * type.rate
    return { ok: total <= t.most, got: `It costs ${pounds(total)} a month.` }
}

function policy(s, t, block) {
    const { rules, error } = readPolicy(s.policy)
    if (error) return no(error)
    const extra = block.also || []
    const answer = decide([...rules, ...extra], t)
    const mine = answer.index < rules.length ? (answer.by?.Sid ? `“${answer.by.Sid}”` : `statement ${answer.index + 1}`) : 'the permissions already in place'
    const got = answer.allowed ? `Allowed by ${mine}.` : answer.by ? `Denied by ${mine}. A Deny always wins.` : 'Denied, because nothing allows it.'
    return { ok: answer.allowed === (t.want === 'allow'), got }
}

function template(s, t) {
    const { data, error } = readJson(s.template)
    if (error) return no(error)
    const found = Object.entries(data?.Resources || {}).filter(([, one]) => one?.Type === t.type)
    if (!found.length) return no(`The template has no resource of type ${t.type}.`)
    if (!t.path) return yes(`Found it. You named it ${found[0][0]}.`)
    const [name, one] = found[0]
    const value = t.path.split('.').reduce((at, key) => at?.[key], one)
    const last = t.path.split('.').at(-1)
    if (value === undefined) return no(`${name} has no ${t.path.replaceAll('.', ' → ')}.`)
    return { ok: JSON.stringify(value) === JSON.stringify(t.is), got: `${last} is ${JSON.stringify(value)}.` }
}

export const MODELS = { network, addresses, bucket, lifecycle, servers, bill, saving, budget, database, table, cache, release, update, recovery, disk, policy, template }

/** Runs every test in a lab with the learner's settings. */
export function tryLab(block, settings) {
    const model = MODELS[block.model]
    return (block.tests || []).map((test) => {
        try {
            return model(settings, test, block) || no('This test could not run.')
        } catch {
            return no('This test could not run. Check the settings above.')
        }
    })
}

/** The settings a lab starts with. */
export const startOf = (block) => Object.fromEntries((block.settings || []).map((one) => [one.id, one.start]))
