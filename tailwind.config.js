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
          black: '#0a0a0d',
          dark: '#131317',
          darker: '#0d0d10',
          card: '#1a1a20',
          orange: '#ff7a00',
          orangeLight: '#ffa540',
          orangeDark: '#cc5e00',
          borders: '#2a2a35',
          text: '#e8e8ed',
          muted: '#888895',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in',
        'slide-up': 'slideUp 0.4s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    }
  },
  plugins: [],
}
