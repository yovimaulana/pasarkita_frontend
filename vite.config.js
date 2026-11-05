import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [vue(), VitePWA({
    registerType: 'autoUpdate',
    manifest: { name: 'PasarKita', short_name: 'PasarKita', description: 'Pasar yang terhubung: pengunjung, pedagang, pengurus.',
      theme_color: '#14304a', background_color: '#f2f4ee', display: 'standalone', start_url: '/',
      icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }] },
    workbox: { globPatterns: ['**/*.{js,css,html,svg}'], navigateFallback: '/index.html' }
  })]
})
