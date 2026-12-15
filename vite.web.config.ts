// The web version: the same renderer as the desktop app, built as a website that installs to a phone's or
// tablet's home screen. `npm run build:web` writes it to out/web.
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: resolve(import.meta.dirname, 'src/web'),
  base: './',
  publicDir: resolve(import.meta.dirname, 'src/ui/public'),
  plugins: [react()],
  build: { outDir: resolve(import.meta.dirname, 'out/web'), emptyOutDir: true, chunkSizeWarningLimit: 8000 }
})
