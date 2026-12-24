import { useEffect, useState } from 'react'
import { Eye, Headphones, Type, X } from 'lucide-react'
import {
    disableKokoro,
    enableKokoro,
    getKokoroState,
    probeKokoroAvailable,
    subscribeKokoro,
} from '../lib/speech/kokoroClient'
import { cloudLearnerProgressStore, localLearnerProgressStore } from '../lib/learnerProgress'
import { useAuth } from '../context/AuthContext'

const TEXT_SIZE_KEY = 'adultedu:text-size'
const CONTRAST_KEY = 'adultedu:contrast'

function applyDisplayPreferences(textSize, contrast) {
    document.documentElement.dataset.textSize = textSize
    document.documentElement.dataset.contrast = contrast
}

function getStoredPreference(key, fallback) {
    try {
        return typeof window.localStorage?.getItem === 'function'
            ? window.localStorage.getItem(key) || fallback
            : fallback
    } catch {
        return fallback
    }
}

function setStoredPreference(key, value) {
    try {
        if (typeof window.localStorage?.setItem === 'function') {
            window.localStorage.setItem(key, value)
        }
    } catch {
        // Browsers can deny storage access; the visual preference still applies for the current page.
    }
}

// Controlled panel — trigger and positioning are owned by the parent (Header).
// Pass isOpen + onClose from outside.
export default function DisplayPreferences({ isOpen, onClose }) {
    const { isAuthenticated } = useAuth()
    const [textSize, setTextSize] = useState('default')
    const [contrast, setContrast] = useState('default')
    const [preferencesLoaded, setPreferencesLoaded] = useState(false)
    const [naturalVoice, setNaturalVoice] = useState(getKokoroState())

    useEffect(() => subscribeKokoro(setNaturalVoice), [])
    useEffect(() => {
        if (isOpen) probeKokoroAvailable().catch(() => {})
    }, [isOpen])

    useEffect(() => {
        let cancelled = false
        async function restorePreferences() {
            const saved = await localLearnerProgressStore.getPreferences()
            const savedTextSize = saved.textSize || getStoredPreference(TEXT_SIZE_KEY, 'default')
            const savedContrast = saved.contrast || getStoredPreference(CONTRAST_KEY, 'default')
            if (cancelled) return
            setTextSize(savedTextSize)
            setContrast(savedContrast)
            applyDisplayPreferences(savedTextSize, savedContrast)
            setPreferencesLoaded(true)
        }
        restorePreferences().catch(() => {})
        return () => { cancelled = true }
    }, [])

    useEffect(() => {
        if (!preferencesLoaded) return
        applyDisplayPreferences(textSize, contrast)
        setStoredPreference(TEXT_SIZE_KEY, textSize)
        setStoredPreference(CONTRAST_KEY, contrast)
        localLearnerProgressStore.savePreferences({ textSize, contrast }).catch(() => {})
        if (isAuthenticated) cloudLearnerProgressStore.savePreferences({ textSize, contrast }).catch(() => {})
    }, [contrast, isAuthenticated, preferencesLoaded, textSize])

    useEffect(() => {
        if (!isOpen) return undefined
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.preventDefault()
                onClose()
            }
        }
        document.addEventListener('keydown', handleKeyDown)
        return () => document.removeEventListener('keydown', handleKeyDown)
    }, [isOpen, onClose])

    if (!isOpen) return null

    return (
        <div
            id="display-preferences-panel"
            className="absolute right-0 top-full mt-2 z-50 editorial-panel !bg-dark-950 !bg-none w-72 max-w-[calc(100vw-5rem)] p-5 shadow-2xl"
            role="region"
            aria-labelledby="display-preferences-title"
        >
            <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-accent-300">Accessibility</p>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close display settings"
                    className="text-dark-500 hover:text-dark-200 transition-colors"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>
            <h2 id="display-preferences-title" className="mt-2 text-sm font-semibold text-dark-50">Adjust reading comfort</h2>
            <p className="mt-1 text-xs leading-5 text-dark-400">Settings are saved on this device.</p>

            <div className="mt-4 space-y-4">
                <div>
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium text-dark-200">
                        <Type className="h-3.5 w-3.5 text-accent-300" />
                        Text size
                    </div>
                    <div className="flex gap-2">
                        {[
                            { key: 'default', label: 'Standard' },
                            { key: 'large', label: 'Larger' },
                        ].map((option) => (
                            <button
                                key={option.key}
                                type="button"
                                onClick={() => setTextSize(option.key)}
                                aria-pressed={textSize === option.key}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${textSize === option.key
                                    ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20'
                                    : 'border border-dark-700 bg-dark-900/70 text-dark-300 hover:border-dark-500 hover:text-dark-100'
                                    }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div>
                    <div className="mb-2 flex items-center gap-2 text-xs font-medium text-dark-200">
                        <Eye className="h-3.5 w-3.5 text-accent-300" />
                        Contrast
                    </div>
                    <div className="flex gap-2">
                        {[
                            { key: 'default', label: 'Standard' },
                            { key: 'high', label: 'High contrast' },
                        ].map((option) => (
                            <button
                                key={option.key}
                                type="button"
                                onClick={() => setContrast(option.key)}
                                aria-pressed={contrast === option.key}
                                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${contrast === option.key
                                    ? 'bg-accent-500 text-dark-950 shadow-lg shadow-accent-500/20'
                                    : 'border border-dark-700 bg-dark-900/70 text-dark-300 hover:border-dark-500 hover:text-dark-100'
                                    }`}
                            >
                                {option.label}
                            </button>
                        ))}
                    </div>
                </div>

                {naturalVoice.available && (
                    <div>
                        <div className="mb-2 flex items-center gap-2 text-xs font-medium text-dark-200">
                            <Headphones className="h-3.5 w-3.5 text-accent-300" />
                            Natural voice
                        </div>
                        <button
                            type="button"
                            onClick={() => (naturalVoice.status === 'off' ? enableKokoro() : disableKokoro())}
                            aria-pressed={naturalVoice.status !== 'off'}
                            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all ${naturalVoice.status !== 'off'
                                ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20'
                                : 'border border-dark-700 bg-dark-900/70 text-dark-300 hover:border-dark-500 hover:text-dark-100'
                                }`}
                        >
                            {naturalVoice.status === 'off' ? 'Turn on' : 'On'}
                        </button>
                        <p className="mt-2 text-xs leading-5 text-dark-400" role="status" aria-live="polite">
                            {naturalVoice.status === 'loading' && `Downloading voice… ${Math.round(naturalVoice.progress * 100)}%`}
                            {naturalVoice.status === 'ready' && 'Ready. Works offline and nothing you read leaves this device.'}
                            {naturalVoice.status === 'error' && (naturalVoice.error || 'The natural voice could not start. The standard voice is used instead.')}
                            {(naturalVoice.status === 'off' || naturalVoice.status === 'idle') && 'A more natural English voice for "Listen". One-off download of about 90MB, best on Wi-Fi.'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
}
