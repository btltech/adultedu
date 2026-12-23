import { useEffect, useRef } from 'react'
import { useAuth } from '../context/AuthContext'
import { isNewVisit, recordUse, setCounting } from '../lib/usage'

const STAFF = ['admin', 'org_admin', 'reviewer']

/** Counts one visit when the site opens, leaving out admins and teachers. */
export default function UsageCounter() {
    const { user, loading } = useAuth()
    const visitChecked = useRef(false)
    const role = user?.role

    useEffect(() => {
        if (loading) return
        setCounting(!STAFF.includes(role))
        if (visitChecked.current) return
        visitChecked.current = true
        if (isNewVisit()) recordUse('visit')
    }, [loading, role])

    return null
}
