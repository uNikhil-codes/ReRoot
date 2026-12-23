/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Schibsted Grotesk"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"Azeret Mono"', 'monospace'],
      },
      colors: {
        canopy: {
          950: '#070E0A',
          900: '#0B1510',
          800: '#122119',
          700: '#1D3629',
          600: '#2A4D3A',
          500: '#3D6E52',
          400: '#639E6B',
          300: '#8ACA7A',
          200: '#BCE4AE',
          100: '#E2F3DA',
        },
        escrow: {
          500: '#D9A752',
          400: '#E5BD72',
          300: '#F1D49A',
          200: '#F8E6BF',
        },
      },
    },
  },
  plugins: [],
};
