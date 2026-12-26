/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        extend: {
            fontFamily: {
                display: ['Syne', 'system-ui', '-apple-system', 'sans-serif'],
                sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
                mono: ['JetBrains Mono', 'monospace'],
            },
            colors: {
                calm: {
                    bg: '#F3F9FF',
                    dark: '#F3F9FF',
                    surface: '#FFFFFF',
                    card: '#FFFFFF',
                    hover: '#F3F9FF',
                    border: 'rgba(37, 125, 224, 0.14)',
                    emerald: '#1B64BE',
                    'emerald-light': '#1B64BE',
                    'emerald-dark': '#1B64BE',
                    'emerald-subtle': 'rgba(37, 125, 224, 0.12)',
                    ocean: '#0EA5E9',
                    'ocean-light': '#38BDF8',
                    amber: '#F59E0B',
                    'amber-light': '#FBBF24',
                    slate: '#1E293B',
                    muted: '#64748B',
                },
                ink: {
                    DEFAULT: '#0F2A47',
                    light: '#334155',
                    muted: '#586C86',
                    subtle: '#64748B',
                },
                accent: {
                    DEFAULT: '#1B64BE',
                    light: '#1B64BE',
                    glow: '#1B64BE',
                    soft: 'rgba(37, 125, 224, 0.12)',
                    border: 'rgba(37, 125, 224, 0.25)',
                },
                navy: {
                    950: '#F3F9FF',
                    900: '#F3F9FF',
                    850: '#FFFFFF',
                    800: '#F3F9FF',
                    700: '#1E293B',
                },
                surface: {
                    DEFAULT: '#FFFFFF',
                    light: '#F3F9FF',
                    subtle: '#F3F9FF',
                    border: 'rgba(37, 125, 224, 0.14)',
                    'border-dark': 'rgba(37, 125, 224, 0.25)',
                }
            },
            boxShadow: {
                'card': '0 1px 3px rgba(27, 100, 190, 0.06), 0 1px 2px rgba(27, 100, 190, 0.06)',
                'card-hover': '0 8px 24px rgba(37, 125, 224, 0.14), 0 2px 6px rgba(27, 100, 190, 0.06)',
                'accent': '0 4px 14px rgba(37, 125, 224, 0.35)',
                'glow': '0 0 20px rgba(37, 125, 224, 0.35)',
                'emerald-glow': '0 0 25px rgba(37, 125, 224, 0.40)',
                'ocean-glow': '0 0 25px rgba(14, 165, 233, 0.35)',
                'calm-focal': '0 0 40px rgba(37, 125, 224, 0.25)',
            }
        },
    },
    plugins: [],
}
