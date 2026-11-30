/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        game: {
          dark: '#030712',
          navy: '#0a1128',
          deep: '#001f54',
          blue: '#034078',
          cyan: '#1282a2',
          gold: '#ffd700',
          amber: '#f59e0b',
          correct: '#10b981',
          wrong: '#ef4444',
          teama: '#3b82f6',
          teamb: '#ec4899',
        }
      },
      fontFamily: {
        arabic: ['Tajawal', 'Cairo', 'Segoe UI', 'Tahoma', 'sans-serif'],
      },
      animation: {
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
        'shimmer': 'shimmer 2.5s infinite',
        'bounce-soft': 'bounceSoft 1.5s infinite ease-in-out',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 10px rgba(255, 215, 0, 0.4), inset 0 0 10px rgba(255, 215, 0, 0.2)' },
          '100%': { boxShadow: '0 0 25px rgba(255, 215, 0, 0.8), inset 0 0 15px rgba(255, 215, 0, 0.4)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        bounceSoft: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        }
      }
    },
  },
  plugins: [],
}
