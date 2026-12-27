// A small part of the AWS command line, answering from a made-up account. Nothing leaves the page.
const HELP = `Commands you can use here:
aws sts get-caller-identity
aws s3 ls
aws s3 ls s3://BUCKET
aws s3 mb s3://NEW-BUCKET
aws s3 cp FILE s3://BUCKET/
aws s3 rm s3://BUCKET/FILE
aws ec2 describe-instances
aws ec2 stop-instances --instance-ids ID
aws ec2 start-instances --instance-ids ID`

const show = (data) => JSON.stringify(data, null, 2)

export function createAws(start, { readFile, nameOf }) {
    const buckets = structuredClone(start.buckets || {})
    const servers = structuredClone(start.servers || [])

    function address(text = '') {
        const match = /^s3:\/\/([^/]+)\/?(.*)$/.exec(text)
        if (!match) throw new Error('Write the address as s3://BUCKET or s3://BUCKET/FILE')
        return match.slice(1)
    }
    function bucketOf(name) {
        if (!Object.hasOwn(buckets, name)) throw new Error(`An error occurred (NoSuchBucket): the bucket ${name} does not exist`)
        return buckets[name]
    }

    const s3 = {
        ls: ([where]) => {
            if (!where) return Object.keys(buckets).sort().join('\n')
            const [name, prefix] = address(where)
            return Object.entries(bucketOf(name)).filter(([key]) => key.startsWith(prefix)).sort().map(([key, size]) => `${String(size).padStart(10)} ${key}`).join('\n')
        },
        mb: ([where]) => {
            const [name] = address(where)
            if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(name)) throw new Error('make_bucket failed: use 3 to 63 small letters, numbers and hyphens')
            if (Object.hasOwn(buckets, name)) throw new Error(`make_bucket failed: ${name} already exists`)
            buckets[name] = {}
            return `make_bucket: ${name}`
        },
        cp: ([from, to], cwd) => {
            if (!from || !to) throw new Error('Give the file, then the address to copy it to')
            const [name, key] = address(to)
            const bucket = bucketOf(name)
            const text = readFile(cwd, from)
            const file = !key || key.endsWith('/') ? key + nameOf(cwd, from) : key
            bucket[file] = new TextEncoder().encode(text).length
            return `upload: ./${nameOf(cwd, from)} to s3://${name}/${file}`
        },
        rm: ([where]) => {
            const [name, key] = address(where)
            const bucket = bucketOf(name)
            if (!key) throw new Error('Name the file to delete, as in s3://BUCKET/FILE')
            delete bucket[key]
            return `delete: s3://${name}/${key}`
        },
    }

    function change(args, from, during, to) {
        const at = args.indexOf('--instance-ids')
        const ids = at < 0 ? [] : args.slice(at + 1).filter((one) => !one.startsWith('--'))
        if (!ids.length) throw new Error('Add --instance-ids and the ID of the server')
        const chosen = ids.map((id) => {
            const server = servers.find((one) => one.id === id)
            if (!server) throw new Error(`An error occurred (InvalidInstanceID.NotFound): the instance ID ${id} does not exist`)
            return server
        })
        return chosen.map((server) => {
            const before = server.state
            const now = before === from ? during : before
            if (before === from) server.state = to
            return { InstanceId: server.id, CurrentState: now, PreviousState: before }
        })
    }

    const ec2 = {
        'describe-instances': () => show({ Instances: servers.map((one) => ({ InstanceId: one.id, Name: one.name, InstanceType: one.type, State: one.state })) }),
        'stop-instances': (args) => show({ StoppingInstances: change(args, 'running', 'stopping', 'stopped') }),
        'start-instances': (args) => show({ StartingInstances: change(args, 'stopped', 'pending', 'running') }),
    }
    const sts = { 'get-caller-identity': () => show({ Account: start.account, Arn: `arn:aws:iam::${start.account}:user/${start.person}` }) }
    const services = { s3, ec2, sts }

    return ([service, action, ...args], state) => {
        if (!service || service === 'help') return HELP
        if (!Object.hasOwn(services, service)) throw new Error(`aws: ${service} is not available here. Type aws help.`)
        if (!action || !Object.hasOwn(services[service], action)) throw new Error(`aws ${service}: ${action ? `${action} is not available here` : 'add what you want to do'}. Type aws help.`)
        return services[service][action](args, state.cwd)
    }
}
