/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './index.tsx',
    './App.tsx',
    './components/**/*.{js,ts,jsx,tsx}',
    './utils/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        serif: [
          '"Crimson Text"',
          '"Noto Serif SC"',
          '"Songti SC"',
          '"STSong"',
          '"Noto Serif"',
          'Georgia',
          'serif',
        ],
        handwriting: [
          '"Ma Shan Zheng"',
          '"STKaiti"',
          '"Kaiti SC"',
          '"KaiTi"',
          '"Dancing Script"',
          'cursive',
          'serif',
        ],
      },
    },
  },
  plugins: [],
};
