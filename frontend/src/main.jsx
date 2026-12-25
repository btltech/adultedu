import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import './index.css'

if (import.meta.env.PROD) {
    const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
            updateSW(true)
        },
    })
}

// The voice used to be a 90MB download. Lessons are now recorded, so give the space back.
try {
    if (window.localStorage.getItem('adultedu:natural-voice')) {
        window.localStorage.removeItem('adultedu:natural-voice')
        for (const name of ['transformers-cache', 'kokoro-voices']) window.caches?.delete(name).catch(() => {})
    }
} catch {
    // Storage is blocked, so there is nothing to clear.
}

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>,
)
