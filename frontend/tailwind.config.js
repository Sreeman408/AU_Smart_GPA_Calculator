/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          maroon: {
            DEFAULT: '#800020',
            light: '#9e1c3a',
            dark: '#540012',
          },
          gold: {
            DEFAULT: '#D4AF37',
            light: '#f5d061',
            dark: '#aa841c',
          }
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'sans-serif'],
      },
      backdropBlur: {
        xs: '2px',
      }
    },
  },
  plugins: [],
}
