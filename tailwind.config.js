/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '"Geist"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      colors: {
        canvas: 'rgb(var(--bg-base) / <alpha-value>)',
        surface: 'rgb(var(--bg-surface) / <alpha-value>)',
        subtle: 'rgb(var(--bg-subtle) / <alpha-value>)',
        border: 'rgb(var(--border) / <alpha-value>)',
        'border-strong': 'rgb(var(--border-strong) / <alpha-value>)',
        primary: 'rgb(var(--text-primary) / <alpha-value>)',
        secondary: 'rgb(var(--text-secondary) / <alpha-value>)',
        muted: 'rgb(var(--text-muted) / <alpha-value>)',
        brand: 'rgb(var(--brand) / <alpha-value>)',
        'brand-on': 'rgb(var(--brand-on) / <alpha-value>)',
        profit: 'rgb(var(--profit) / <alpha-value>)',
        'action-primary': 'rgb(var(--action-primary) / <alpha-value>)',
        'action-primary-text': 'rgb(var(--action-primary-text) / <alpha-value>)',
        cost: 'rgb(var(--cost) / <alpha-value>)',
        loss: 'rgb(var(--loss) / <alpha-value>)',
        info: 'rgb(var(--info) / <alpha-value>)',
      },
    },
  },
  plugins: [],
};
