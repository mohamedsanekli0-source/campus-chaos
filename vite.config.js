import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: '/campus-chaos/',
  devtools: false,
  plugins: [react()],
})
