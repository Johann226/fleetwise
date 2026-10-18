import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5221 },
  // build:apercu : un seul fichier JS (pas de découpage) pour produire une page autonome
  build: process.env.VITE_APERCU === '1' ? { outDir: 'dist-apercu', assetsInlineLimit: 100_000_000, rolldownOptions: { output: { codeSplitting: false } } } : undefined,
})
