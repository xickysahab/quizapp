import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    // A hall of phones includes some that stopped updating years ago.
    target: ['chrome99', 'edge99', 'firefox97', 'safari15.4'],
  }
})
