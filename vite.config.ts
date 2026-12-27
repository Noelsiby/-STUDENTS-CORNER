/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'STUDENTS CORNER', short_name: 'STUDENTS CORNER', start_url: '/', display: 'standalone',
        theme_color: '#3338a0', background_color: '#f4f6fb',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: { globIgnores: ['**/pglite*', '**/initdb*'] },
    }),
  ],
  optimizeDeps: { exclude: ['@electric-sql/pglite'] },
  // The server function imports Deno's way; tests read it from node_modules.
  resolve: { alias: { 'npm:@supabase/supabase-js@2': '@supabase/supabase-js' } },
  test: { environment: 'node', setupFiles: ['tests/setup.ts'], testTimeout: 30000, hookTimeout: 30000 },
})
