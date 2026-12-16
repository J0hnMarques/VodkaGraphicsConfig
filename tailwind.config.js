const token = (name) => `rgb(var(${name}) / <alpha-value>)`;

/** Maps every shade of a Tailwind palette onto a single theme token. */
const scale = (name) => ({
  DEFAULT: token(name),
  50: token(name),
  100: token(name),
  200: token(name),
  300: token(name),
  400: token(name),
  500: token(name),
  600: token(name),
  700: token(name),
  800: token(name),
  900: token(name),
  950: token(name),
});

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: [
    './src/**/*.{ts,tsx}',
    './src/**/*.pug',
  ],
  theme: {
    extend: {
      colors: {
        vodka: {
          black: token('--vk-black'),
          dark: token('--vk-dark'),
          darker: token('--vk-darker'),
          card: token('--vk-card'),
          orange: token('--vk-orange'),
          orangeLight: token('--vk-orange-light'),
          orangeDark: token('--vk-orange-dark'),
          borders: token('--vk-borders'),
          text: token('--vk-text'),
          muted: token('--vk-muted'),
          'accent-fg': token('--vk-accent-fg'),
        },
        ok: token('--vk-ok'),
        warn: token('--vk-warn'),
        danger: token('--vk-danger'),
        green: scale('--vk-ok'),
        red: scale('--vk-danger'),
        amber: scale('--vk-warn'),
        yellow: scale('--vk-warn'),
        orange: scale('--vk-orange'),
        purple: scale('--vk-orange'),
        blue: scale('--vk-muted'),
        gray: scale('--vk-muted'),
      },
      fontFamily: {
        sans: ['Archivo', 'Segoe UI Variable Text', 'Segoe UI', 'system-ui', 'sans-serif'],
        display: ['Archivo', 'Segoe UI Variable Display', 'Segoe UI', 'system-ui', 'sans-serif'],
        mono: ['Cascadia Mono', 'JetBrains Mono', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '8px',
        xl: '10px',
        '2xl': '12px',
      },
      animation: {
        'fade-in': 'fadeIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-up': 'slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-slow': 'pulse 2.4s cubic-bezier(0.16, 1, 0.3, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(12px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulse: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.45' },
        },
      },
    },
  },
  plugins: [],
};
