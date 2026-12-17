# PasarKita

> **Satu ruang digital untuk aktivitas pasar.** PasarKita adalah aplikasi web untuk membantu pengunjung menemukan informasi pasar, pedagang mengelola aktivitas usahanya, dan pengelola pasar menjalankan operasional harian.

<p align="center">
  <strong>Vue 3</strong> · <strong>Vite</strong> · <strong>Vue Router</strong> · <strong>PWA</strong>
</p>

## Tentang aplikasi

PasarKita merangkum layanan pasar dalam satu antarmuka yang dapat digunakan di desktop maupun perangkat mobile. Pengalaman dan menu menyesuaikan peran pengguna: **Pedagang**, **Petugas**, dan **UPT**. Pengunjung juga dapat melihat informasi publik tanpa masuk.

> **Status:** prototipe frontend interaktif. Data utama menggunakan data contoh di browser; aplikasi belum terhubung ke API atau backend produksi. Login demo tersedia melalui pilihan **Akses demo** pada halaman masuk.

## Fitur

### Informasi publik

- Beranda dengan informasi dan pengumuman pasar.
- Peta lapak interaktif, pencarian, status ketersediaan, dan detail pedagang.
- Informasi komoditas, harga harian, serta riwayat harga.

### Layanan pedagang

- Registrasi akun dan halaman status verifikasi.
- Pengajuan lapak, riwayat pengajuan, dan perpanjangan sewa.
- Pembayaran dan riwayat tagihan.
- Profil usaha, laporan kerusakan fasilitas, dan daftar tiket yang dilaporkan.

### Operasional pengelola pasar

- Verifikasi registrasi pengguna.
- Pengelolaan data lapak, pedagang, dan pengajuan lapak.
- Pengaturan komponen retribusi serta pemantauan pembayaran.
- Pengelolaan komoditas, harga, dan pengumuman.
- Dashboard kerusakan fasilitas dan pengelompokan tiket serupa.

### Preferensi tampilan

- Buka **Preferensi tampilan** untuk mengatur font, ukuran teks, dan tema seluruh halaman.
- Pilihan tersedia: default (**Instrument Sans** + **Bricolage Grotesque**), **Open Sans** + **Montserrat**, **Inter** + **Plus Jakarta Sans**, dan **Nunito Sans** + **Poppins**.
- Atur ukuran teks ke **Kecil (90%)**, **Standar (100%)**, atau **Besar (110%)**; perubahan langsung diterapkan ke seluruh halaman.
- Pilih tema **Default terang** atau **Deep Charcoal + Emerald**. Tema gelap memakai latar `#121212`, surface `#1E1E22`, border `#2E2E34`, aksen `#10B981`, dan teks `#F4F4F5`/`#A1A1AA`.
- Pilihan disimpan di browser dan berlaku pada halaman publik maupun halaman setelah masuk.

## Peran pengguna

| Peran | Akses utama |
| --- | --- |
| **Pengunjung** | Beranda, peta dan pencarian lapak, informasi komoditas, harga, dan riwayat harga |
| **Pedagang** | Pengajuan dan perpanjangan lapak, pembayaran, profil usaha, laporan kerusakan, dan tiket |
| **Petugas** | Pembayaran, data pedagang dan lapak, persetujuan pengajuan, pemeliharaan, serta informasi pasar |
| **UPT** | Administrasi pasar, verifikasi, master lapak dan retribusi, data pedagang, pengumuman, dan pemeliharaan |

Untuk mencoba aplikasi sebagai pengguna terverifikasi atau melihat alur calon pedagang, buka **Masuk → Akses demo**, lalu pilih profil yang tersedia. Prototipe ini tidak menggunakan akun atau kredensial produksi.

## Menjalankan secara lokal

**Prasyarat:** Node.js dan npm.

```bash
git clone <URL_REPOSITORY>
cd pasarkita_frontend
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite di terminal (biasanya `http://localhost:5173`).

### Build produksi

```bash
npm run build
npm run preview
```

Build menggunakan `vite-plugin-pwa`. Preview build dapat digunakan untuk memeriksa perilaku service worker dan PWA.

## Teknologi

- [Vue 3](https://vuejs.org/) dengan Composition API
- [Vite](https://vite.dev/) untuk server pengembangan dan build
- [Vue Router](https://router.vuejs.org/) untuk navigasi dan akses berdasarkan peran
- [vite-plugin-pwa](https://vite-pwa-org.netlify.app/) untuk dukungan Progressive Web App

## Struktur proyek

```text
src/
├── components/     # Komponen antarmuka yang digunakan ulang
├── composables/    # Logika bersama, termasuk autentikasi dan notifikasi
├── layouts/        # Kerangka halaman aplikasi
├── modules/        # Halaman berdasarkan domain fitur
├── router/         # Rute dan konfigurasi navigasi per peran
├── services/       # Data demo, state bersama, dan aturan bisnis
└── styles/         # Gaya global
```

Halaman berada di `src/modules/`, sementara daftar menu dan peran didefinisikan di `src/router/nav.js`. Data awal demo berada di `src/services/mock.js`; state aplikasi bersama dikelola di `src/services/store.js`.

## Catatan demo

- Perubahan data selama penggunaan disimpan di state frontend dan tidak dikirim ke server.
- Status login disimpan di `localStorage` browser. Gunakan tombol keluar atau hapus data situs untuk mengakhiri sesi demo.
- Beberapa alur seperti pembayaran disimulasikan untuk keperluan demonstrasi.
- Sebelum digunakan secara nyata, sambungkan layanan ke backend, tambahkan autentikasi dan otorisasi server, serta sesuaikan konfigurasi deployment.

## Perintah yang tersedia

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan |
| `npm run build` | Membuat build aplikasi untuk produksi |
| `npm run preview` | Menyajikan hasil build secara lokal |
