/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        oxxoRed: 'var(--color-primary, #E30613)',
        oxxoDark: 'var(--color-dark, #373737)',
        oxxoYellow: 'var(--color-secondary, #FBB017)',
      },
    },
  },
  plugins: [],
};
