import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

/**
 * A wrapper component that redirects unauthenticated users to the login page.
 * Use this to protect routes that require authentication. Pass `roles` to
 * limit a page to certain accounts; everyone else goes to the home page.
 */
export default function ProtectedRoute({ children, roles }) {
    const { user, isAuthenticated, loading, authUnavailable, checkAuth } = useAuth()
    const location = useLocation()

    // Show loading while checking auth status
    if (loading) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center">
                <div className="flex items-center gap-3 text-dark-400">
                    <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Loading...</span>
                </div>
            </div>
        )
    }

    if (authUnavailable) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center px-4">
                <div className="editorial-panel max-w-md p-8 text-center">
                    <h1 className="text-2xl font-bold text-dark-50">We could not check your session</h1>
                    <p className="mt-3 text-dark-400">AdultEdu is temporarily unavailable. Your account has not been signed out.</p>
                    <button type="button" onClick={checkAuth} className="btn-primary mt-6">Try again</button>
                </div>
            </div>
        )
    }

    // Redirect to login if not authenticated
    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />
    }

    if (roles && !roles.includes(user?.role)) {
        return <Navigate to="/" replace />
    }

    return children
}
