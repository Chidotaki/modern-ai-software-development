/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter"', '"Segoe UI"', 'system-ui', '-apple-system', '"Noto Sans"', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"Cascadia Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        brand: {
          50: '#e6f4f1',
          100: '#cce9e2',
          200: '#99d4c8',
          300: '#5cb8a7',
          400: '#2d9989',
          500: '#148577',
          600: '#0f766e',
          700: '#115e59',
          800: '#134e4a',
          900: '#163f3d',
          950: '#0b2524',
        },
        ledger: {
          canvas: '#f6f5f1',
          surface: '#ffffff',
          subtle: '#eeece6',
          row: '#faf9f6',
          rail: '#162328',
          'rail-hover': '#1f3138',
          'rail-border': '#24363d',
          ink: '#141c1f',
          muted: '#526066',
          hairline: '#dddad2',
        },
      },
    },
  },
  plugins: [],
}
