import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// No GitHub Pages o workflow define VITE_BASE=/nome-do-repositorio/ sozinho.
// Local (npm run dev) o site roda na raiz.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
})
