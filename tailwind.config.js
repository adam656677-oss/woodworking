/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{tsx,ts,html}'],
  theme: {
    extend: {
      // The look: walnut and brass for grown-ups, bright and round for kids (docs/design/look.md).
      fontFamily: {
        shop: ['Rokkitt', 'Georgia', 'serif'],
        kids: ['"Baloo 2"', 'system-ui', 'sans-serif']
      },
      colors: {
        walnut: { DEFAULT: '#5b331f', deep: '#3a1e10', ink: '#2b160b', muted: '#6b5444', cream: '#fff1dc', paper: '#f4f1ee' },
        brass: { light: '#f8e2a0', DEFAULT: '#c8963a', dark: '#74500f' },
        verdigris: '#1f6b5c'
      }
    }
  },
  // A regular expression in the code looks like a class to Tailwind and makes CSS that won't minify.
  blocklist: ['[-:.]'],
  plugins: []
}
