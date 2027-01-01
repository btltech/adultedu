/** The full logo. Drawn here, not loaded as a picture, so its words suit the dark and the light look. */
export default function Logo({ className = 'h-8 w-auto' }) {
    return (
        <svg viewBox="0 0 166 48" role="img" aria-label="AdultEdu" className={`overflow-visible ${className}`} xmlns="http://www.w3.org/2000/svg">
            <defs>
                <linearGradient id="logo-book" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#818cf8" />
                    <stop offset="1" stopColor="#4338ca" />
                </linearGradient>
                <linearGradient id="logo-growth" x1="0" y1="32" x2="32" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0" stopColor="#2dd4bf" />
                    <stop offset="1" stopColor="#0f766e" />
                </linearGradient>
            </defs>
            <g transform="translate(6, 6)">
                <path d="M18 4L4 12V24L18 32L32 24V12L18 4Z" fill="url(#logo-book)" opacity="0.15" />
                <path d="M18 4L4 12V20L18 28L32 20V12L18 4Z" fill="url(#logo-book)" />
                <path d="M18 16L4 24V28L18 36L32 28V24L18 16Z" fill="url(#logo-growth)" />
                <path d="M4 12L18 20L32 12V16L18 24L4 16V12Z" fill="#fafafa" opacity="0.3" />
            </g>
            <text x="52" y="32" className="fill-dark-50" fontWeight="800" fontSize="26" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" letterSpacing="-0.03em">
                Adult<tspan className="fill-dark-400" fontWeight="300">Edu</tspan>
            </text>
        </svg>
    )
}
