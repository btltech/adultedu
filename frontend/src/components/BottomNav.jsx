import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { authReturnState } from '../lib/navigation'

const HomeIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
    </svg>
)

const BookIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
    </svg>
)

const TimerIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v5l3 2M9 2h6M12 21a8 8 0 100-16 8 8 0 000 16z" />
    </svg>
)

const ChartIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
)

const UserIcon = () => (
    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
)

export default function BottomNav() {
    const location = useLocation()
    const { isAuthenticated } = useAuth()

    const isActive = (path) => {
        if (path === '/') return location.pathname === '/'
        if (path === '/tracks') return location.pathname === '/tracks'
            || location.pathname.startsWith('/track/')
            || location.pathname.startsWith('/topic/')
            || location.pathname.startsWith('/lesson/')
            || location.pathname.startsWith('/practice/')
        if (path === '/mock-exams') return location.pathname.startsWith('/mock-exams')
            || location.pathname === '/life-in-the-uk-test'
        return location.pathname.startsWith(path)
    }

    const navItems = [
        { to: '/', icon: HomeIcon, label: 'Home' },
        { to: '/tracks#pathway-finder', activePath: '/tracks', icon: BookIcon, label: 'Courses' },
        { to: '/mock-exams', icon: TimerIcon, label: 'Mocks' },
        { to: '/progress', icon: ChartIcon, label: 'Progress' },
        {
            to: isAuthenticated ? '/dashboard' : '/login',
            state: isAuthenticated ? undefined : authReturnState(location),
            icon: UserIcon,
            label: isAuthenticated ? 'Dashboard' : 'Login',
        },
    ]

    return (
        <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-dark-900/95 backdrop-blur-md border-t border-dark-700 safe-area-bottom">
            <div className="flex items-center justify-around h-16">
                {navItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.activePath || item.to)

                    return (
                        <Link
                            key={item.to}
                            to={item.to}
                            state={item.state}
                            aria-current={active ? 'page' : undefined}
                            className={`flex flex-col items-center justify-center flex-1 h-full transition-colors ${active
                                    ? 'text-primary-400'
                                    : 'text-dark-400 hover:text-dark-200'
                                }`}
                        >
                            <Icon />
                            <span className="text-xs mt-1 font-medium">{item.label}</span>
                            {active && (
                                <span className="absolute top-0 w-8 h-0.5 bg-primary-400 rounded-full" />
                            )}
                        </Link>
                    )
                })}
            </div>
        </nav>
    )
}
