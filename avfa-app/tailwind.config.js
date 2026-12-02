/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bosque: {
          950: '#021a0f',
          900: '#03261a',
          800: '#063a24',
        },
        lima: {
          300: '#d9f99d',
          400: '#bef264',
        },
      },
      fontFamily: {
        display: ['system-ui', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
