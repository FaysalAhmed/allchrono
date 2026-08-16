import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#042f24',
          600: '#042f24',
          700: '#022018',
          'emerald-deep': '#042f24',
          'emerald-mid': '#0a4234',
          gold: '#c5a059',
          'gold-muted': '#b8934c',
          canvas: '#fdfdfc',
          paper: '#f7f7f4',
          ivory: '#fafaf7',
          ink: '#14171a',
          stone: '#5c646d',
        },
        chrono: {
          green: {
            DEFAULT: '#042f24',
            dark: '#022018',
            light: '#e6ede9',
            hover: '#0a4234',
          },
          gold: {
            DEFAULT: '#c5a059',
            dark: '#9e7c3b',
            light: '#fbf6eb',
            muted: '#b8934c',
          },
          navy: {
            DEFAULT: '#0f172a',
            dark: '#0b0f19',
            light: '#1e293b',
          },
          surface: {
            light: '#fdfdfc',
            paper: '#f7f7f4',
            card: '#ffffff',
            border: '#eaeaea',
          },
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        serif: ['Cormorant Garamond', 'Georgia', 'serif'],
        display: ['Cormorant Garamond', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'Menlo', 'monospace'],
      },
      boxShadow: {
        'chrono-card':
          '0 4px 20px -2px rgba(4, 47, 36, 0.06), 0 2px 6px -1px rgba(4, 47, 36, 0.03)',
        'chrono-elevated':
          '0 12px 32px -4px rgba(4, 47, 36, 0.12), 0 4px 12px -2px rgba(4, 47, 36, 0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
