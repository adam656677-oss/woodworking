/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{tsx,ts,html}'],
  theme: { extend: {} },
  // A regular expression in the code looks like a class to Tailwind and makes CSS that won't minify.
  blocklist: ['[-:.]'],
  plugins: []
}
