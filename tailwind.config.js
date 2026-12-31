/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],

  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: '#030407',
          dark: '#030407',
          card: '#090e18',
          elevated: '#0f1726',
        },
        primary: {
          50: '#eef4ff',
          100: '#d9e6fe',
          200: '#bbd2fe',
          300: '#8eb6fc',
          400: '#5a90f8',
          500: '#1558C9', // Primary Blue
          600: '#1146a4',
          700: '#0e3782',
          800: '#0b2b67',
          900: '#092353',
          950: '#041029',
        },
        accent: {
          DEFAULT: '#D4FF24', // Accent Lime
          lime: '#D4FF24',
          50: '#fbffe5',
          100: '#f6ffcc',
          200: '#edff99',
          300: '#e2ff66',
          400: '#D4FF24',
          500: '#b5e00f',
          600: '#8eb206',
          700: '#6a8508',
          800: '#48590c',
          900: '#262f0a',
          950: '#121703',
        },
        slate: {
          950: '#030407', // Match Project Background
          900: '#090e18',
          850: '#0f1726',
          800: '#142034',
          700: '#20304c',
          600: '#334568',
        }
      }
    },
  },
  plugins: [],
}
