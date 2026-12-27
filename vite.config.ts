/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  test: { environment: 'node', setupFiles: ['tests/setup.ts'], testTimeout: 30000, hookTimeout: 30000 },
})
