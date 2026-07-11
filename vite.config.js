import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/Mic_lobby/', // <--- ADD THIS LINE (Must match your repo name exactly)
})git add vite.config.js