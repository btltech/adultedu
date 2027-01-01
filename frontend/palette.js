// The site's colours, once for the dark look and once for the light one. Each shade becomes a CSS
// variable, so a class such as text-dark-300 is right in both: in the light look the "dark" shades
// run the other way, from near-black text (50) to a pale page (950).
import colors from 'tailwindcss/colors'

const pick = (family, shades) => Object.fromEntries(shades.map((shade) => [shade, family[shade]]))
const ALL = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

const dark = {
    primary: {
        50: '#eef2ff', 100: '#e0e7ff', 200: '#c7d2fe', 300: '#a5b4fc', 400: '#818cf8', 500: '#6366f1',
        600: '#5B5BD6', 700: '#4338ca', 800: '#3730a3', 900: '#312e81', 950: '#1e1b4b',
    },
    accent: {
        50: '#f0fdfa', 100: '#ccfbf1', 200: '#99f6e4', 300: '#5eead4', 400: '#2dd4bf', 500: '#14b8a6',
        600: '#0d9488', 700: '#0f766e', 800: '#115e59', 900: '#134e4a',
    },
    // Muted text (400 and 500) is read by people who find small grey type hard, so it sits well
    // above the WCAG AA minimum. 600 is for borders and decoration.
    dark: {
        50: '#fafafa', 100: '#f4f4f5', 200: '#e4e4e7', 300: '#d4d4d8', 400: '#bcbcc4', 500: '#bcbcc4',
        600: '#71717a', 700: '#3f3f46', 800: '#27272a', 900: '#18181b', 950: '#09090b',
    },
    line: { 500: '#bcbcc4', 600: '#71717a', 700: '#3f3f46', 800: '#27272a', 900: '#18181b' },
    ...Object.fromEntries(['amber', 'red', 'emerald', 'green', 'blue', 'violet', 'purple', 'orange', 'yellow'].map((name) => [name, pick(colors[name], ALL)])),
}

// Only the shades used for words (100 to 400) need to be darker on a white page.
const words = (family) => ({ 100: family[950], 200: family[900], 300: family[800], 400: family[800] })

const light = {
    primary: { 100: '#1e1b4b', 200: '#312e81', 300: '#4338ca', 400: '#4f46e5' },
    accent: { 100: '#134e4a', 200: '#115e59', 300: '#0f766e', 400: '#0f766e' },
    dark: {
        50: '#16181d', 100: '#23262e', 200: '#343842', 300: '#424753', 400: '#565c69', 500: '#565c69',
        600: '#6b7180', 700: '#d3d7e0', 800: '#e9ecf2', 900: '#ffffff', 950: '#f4f5f9',
    },
    line: { 500: '#6b7180', 600: '#8b91a0', 700: '#c5cad7', 800: '#d5d9e4', 900: '#e9ecf2' },
    ...Object.fromEntries(['amber', 'red', 'emerald', 'green', 'blue', 'violet', 'purple', 'orange', 'yellow'].map((name) => [name, words(colors[name])])),
}

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)).join(' ')
const variables = (look) => Object.fromEntries(Object.entries(look).flatMap(([family, shades]) => (
    Object.entries(shades).map(([shade, hex]) => [`--${family}-${shade}`, channels(hex)])
)))

export const themeVariables = { ':root': variables(dark), 'html[data-theme="light"]': variables(light) }

const tokens = (family) => Object.fromEntries(Object.keys(dark[family]).map((shade) => [shade, `rgb(var(--${family}-${shade}) / <alpha-value>)`]))
export const themeColors = Object.fromEntries(Object.keys(dark).filter((name) => name !== 'line').map((name) => [name, tokens(name)]))
// Borders need more contrast than the surface they surround, which matters most on white.
export const lineColors = { ...themeColors.dark, ...tokens('line') }
