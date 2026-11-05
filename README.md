# PasarKita (frontend demo)
Vue 3 + Vite + vue-router + vite-plugin-pwa. Data demo di `src/services/mock.js` (ganti dengan axios ke API Laravel).
    npm install && npm run dev      # pengembangan
    npm run build && npm run preview  # uji PWA (service worker aktif di build)
Struktur: `src/modules/<domain>/` (halaman per domain), `src/components/`, `src/layouts/`, `src/router/nav.js` (menu & hak akses per peran), `src/composables/`, `src/services/`.
Semua rute di `nav.js` sudah punya halaman. State demo bersama ada di `src/services/store.js`.
