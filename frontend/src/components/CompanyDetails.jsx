import { OPERATOR } from '../lib/operator'

export default function CompanyDetails({ email }) {
    const rows = [
        ['Company', OPERATOR.name],
        ['Company number', <a key="number" href={OPERATOR.register} target="_blank" rel="noopener noreferrer" className="text-primary-400 underline underline-offset-4 hover:text-primary-300">{OPERATOR.number}</a>],
        ['Registered in', 'England and Wales'],
        ['Registered office', OPERATOR.office],
        ['Email', <a key="email" href={`mailto:${email}`} className="text-primary-400 underline underline-offset-4 hover:text-primary-300">{email}</a>],
    ]
    return (
        <dl className="grid gap-x-6 gap-y-1 text-sm leading-7 text-dark-300 sm:grid-cols-[max-content_1fr]">
            {rows.map(([label, value]) => (
                <div key={label} className="mb-2 sm:mb-0 sm:contents">
                    <dt className="font-medium text-dark-200">{label}</dt>
                    <dd>{value}</dd>
                </div>
            ))}
        </dl>
    )
}
