import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: { DEFAULT: '1rem', sm: '1.5rem', lg: '2rem' }, screens: { '2xl': '1280px' } },
    extend: {
      colors: {
        brand: {
          50: '#f7f0ff',
          100: '#ecdcff',
          200: '#dcbdff',
          300: '#c38fff',
          400: '#a95cff',
          500: '#9333ff',
          600: '#7f1ff0',
          700: '#6a14cc',
          800: '#5512a3',
          900: '#3f0f78',
          950: '#26064d',
        },
        ink: {
          950: '#07060a',
          900: '#0d0b12',
          850: '#131019',
          800: '#1a1622',
          700: '#26212f',
          600: '#363042',
          500: '#4c4559',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'grid-faint':
          'linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px)',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'none' } },
        'slide-in': { from: { opacity: '0', transform: 'translateX(16px)' }, to: { opacity: '1', transform: 'none' } },
      },
      animation: {
        'fade-up': 'fade-up .6s ease-out both',
        'slide-in': 'slide-in .25s ease-out both',
      },
    },
  },
  plugins: [],
};

export default config;
