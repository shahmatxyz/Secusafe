import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  optimizeDeps: {
    entries: ['index.html'],
  },
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    cors: true,
    watch: {
      ignored: ['INPUT/**'],
    },
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
    cors: true,
  },
})
