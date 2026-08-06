import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef7ff',
          100: '#d9edff',
          500: '#0b6bcb',
          600: '#0a5cb0',
          700: '#094d94',
        },
      },
    },
  },
  plugins: [],
};

export default config;
