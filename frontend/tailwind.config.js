/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{vue,ts}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#eef4ff', 100: '#dde8ff', 200: '#c3d6ff', 500: '#2b6ef5', 600: '#1662f0', 700: '#0f52d1' },
        ink: { 900: '#14213d', 700: '#33415c', 500: '#64748b', 400: '#94a3b8' },
        line: '#e6ebf3',
        folder: '#f8b628',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', '"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,.04), 0 4px 16px rgba(16,24,40,.06)',
        modal: '0 20px 50px rgba(15,23,42,.18), 0 2px 6px rgba(15,23,42,.06)',
      },
    },
  },
  plugins: [],
}
