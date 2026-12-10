/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{vue,js,jsx}'
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Fredoka"', 'sans-serif'],
        sans: ['"Ubuntu"', 'sans-serif']
      },
      colors: {
        ink: '#1E1B18',
        cream: '#FAF8F5',
        alabaster: '#F7F5F0',
        caramel: '#B8860B'
      }
    }
  },
  plugins: []
};
