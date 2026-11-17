// Data demo. Ganti isi `api` dengan axios -> API Laravel nanti.
const wait = (v, ms = 250) => new Promise(r => setTimeout(() => r(v), ms))
export const KOMODITAS = {
  'Beras & Sembako': ['Beras Premium', 'Beras Medium', 'Gula Pasir', 'Minyak Goreng', 'Tepung Terigu'],
  'Cabai & Bawang': ['Cabai Merah Keriting', 'Cabai Rawit Merah', 'Bawang Merah', 'Bawang Putih'],
  'Daging & Telur': ['Daging Sapi Murni', 'Daging Ayam Ras', 'Telur Ayam Ras'],
  'Sayur & Mayur': ['Kentang', 'Tomat', 'Wortel', 'Kubis/Kol', 'Kangkung'],
  'Ikan & Hasil Laut': ['Ikan Kembung', 'Ikan Tongkol', 'Ikan Bandeng', 'Udang'],
  'Biji-bijian': ['Kacang Tanah', 'Kedelai', 'Kacang Hijau', 'Jagung'],
  'Buah': ['Pisang', 'Jeruk', 'Apel', 'Semangka', 'Mangga', 'Melon'],
  'Pakaian': ['Pakaian Sekolah', 'Pakaian Anak', 'Pakaian Dewasa']
}
export const TIPE = { KIOS: 'Kios', LOS: 'Los', TOKO5: 'Toko 5 m', TOKO5P: 'Toko > 5 m', PELATARAN: 'Pelataran' }
const merchantProfiles = [
  { pemilik: 'Bu Sri', nama: 'Warung Bu Sri', barang: ['Beras Premium', 'Gula Pasir'] },
  { pemilik: 'Pak Anwar', nama: 'Kios Anwar Jaya', barang: ['Cabai Rawit Merah', 'Bawang Merah'] },
  { pemilik: 'Mak Yati', nama: 'Warung Mak Yati', barang: ['Ikan Kembung', 'Udang'] },
  { pemilik: 'Sumber Rejeki', nama: 'Toko Sumber Rejeki', barang: ['Tomat', 'Wortel', 'Kangkung'] },
  { pemilik: 'Tani Makmur', nama: 'Lapak Tani Makmur', barang: ['Pisang', 'Mangga'] },
  { pemilik: 'Berkah Jaya', nama: 'Kios Berkah Jaya', barang: ['Pakaian Anak'] },
  { pemilik: 'Pak Dedi', nama: 'Kios Dedi Sejahtera', barang: ['Telur Ayam Ras', 'Daging Ayam Ras'] },
  { pemilik: 'Ibu Lilis', nama: 'Warung Lilis', barang: ['Beras Premium', 'Minyak Goreng'] },
  { pemilik: 'Segar Abadi', nama: 'Kios Segar Abadi', barang: ['Jeruk', 'Apel'] },
  { pemilik: 'Kembang Kita', nama: 'Lapak Kembang Kita', barang: ['Pisang', 'Mangga'] }
]
const sells = [['Beras Premium', 'Gula Pasir'], ['Cabai Rawit Merah', 'Bawang Merah'], ['Ikan Kembung', 'Udang'], ['Tomat', 'Wortel', 'Kangkung'], ['Pisang', 'Mangga'], ['Pakaian Anak'], ['Telur Ayam Ras', 'Daging Ayam Ras']]
export const stalls = (() => {
  const out = []; let i = 0
  for (const [b, bx] of [['A', 40], ['B', 300], ['C', 560]])
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const k = (i * 7 + r * 3 + c) % 10
      out.push({ id: i, kode: `${b}-${r * 4 + c + 1}`, x: bx + c * 52, y: 70 + r * 78 + (r > 1 ? 36 : 0), w: 46, h: 62,
        tipe: b === 'A' ? 'KIOS' : b === 'B' ? (c % 2 ? 'LOS' : 'TOKO5') : (r > 2 ? 'PELATARAN' : 'TOKO5P'),
        status: k < 5 ? 'BOOKED' : k < 9 ? 'AVAILABLE' : 'NOT_AVAILABLE', harga: 1800000 + (i % 5) * 450000,
        lokasi: `Blok ${b}, baris ${r + 1}`, nama: k < 5 ? merchantProfiles[i % 10].nama : '', pemilik: k < 5 ? merchantProfiles[i % 10].pemilik : '', barang: k < 5 ? merchantProfiles[i % 10].barang : [], claimed: k === 6 })
      i++
    }
  const seededOwnership = {
    'A-3': merchantProfiles[0],
    'B-6': { ...merchantProfiles[0], nama: 'Sayur Bu Sri', barang: ['Tomat', 'Wortel'] }
  }
  out.forEach(stall => {
    const profile = seededOwnership[stall.kode]
    if (!profile) return
    stall.status = 'BOOKED'
    stall.nama = profile.nama
    stall.pemilik = profile.pemilik
    stall.barang = profile.barang
    stall.claimed = true
  })
  return out
})()
export const harga = Object.values(KOMODITAS).flat().slice(0, 12).map((n, i) => {
  const base = 9000 + ((i * 7919) % 60) * 1000, trend = Array.from({ length: 7 }, (_, d) => Math.round(base * (1 + Math.sin(i + d) * 0.04)))
  return { nama: n, harga: trend[6], delta: trend[6] - trend[5], trend }
})
export const pengumuman = [
  { id: 1, judul: 'Pasar tutup lebih awal Sabtu ini', isi: 'Penyemprotan disinfektan blok B dan C. Kios dimohon dikosongkan pukul 15.00.', tgl: '2 Nov 2026', tag: 'Operasional' },
  { id: 2, judul: 'Jatuh tempo retribusi bulan November', isi: 'Tagihan terbit H-5 dari jatuh tempo. Bayar lewat QR di menu Pembayaran.', tgl: '30 Okt 2026', tag: 'Retribusi' },
  { id: 3, judul: 'Perbaikan atap Blok A selesai', isi: 'Terima kasih atas laporannya. Tiket #A-0412 sudah ditutup.', tgl: '28 Okt 2026', tag: 'Perbaikan' }
]
export const tagihan = [
  { id: 'INV-2611-07', jenis: 'Retribusi layanan', periode: 'November 2026', nominal: 90000, jatuhTempo: '5 Nov 2026', denda: 0, status: 'MENUNGGU' },
  { id: 'INV-2610-07', jenis: 'Retribusi layanan', periode: 'Oktober 2026', nominal: 90000, jatuhTempo: '28 Okt 2026', denda: 9000, status: 'MENUNGGU' },
  { id: 'INV-2606-02', jenis: 'Sewa lapak A-3', periode: '6 bulan', nominal: 2250000, jatuhTempo: '12 Jun 2026', denda: 0, status: 'SELESAI' }
]
export const api = { stalls: () => wait(stalls), harga: () => wait(harga), pengumuman: () => wait(pengumuman), tagihan: () => wait(tagihan) }
export const rupiah = n => 'Rp' + n.toLocaleString('id-ID')
