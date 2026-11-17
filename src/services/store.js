// State demo bersama. Setiap koleksi = satu resource API Laravel nanti.
import { reactive } from 'vue'
import { stalls, harga, pengumuman, KOMODITAS } from './mock'
const clone = o => JSON.parse(JSON.stringify(o))
export const TODAY = '2026-11-02'
const addDays = (date, days) => new Date(date.getTime() + days * 864e5)
const invoiceId = () => `INV-${Date.now().toString().slice(-8)}`
const expiredQrSimulation = {
  id: 'INV-DEMO-QR-EXPIRED', pengajuanId: null, tipe: 'perpanjang',
  kode: 'B-6', nama: 'Simulasi QR kedaluwarsa', pemohon: 'Bu Sri',
  jenis: 'Perpanjangan sewa lapak', periode: '6 bulan', nominal: 2250000,
  status: 'MENUNGGU', denda: 0,
  dibuatPada: new Date(Date.now() - 2 * 36e5).toISOString(),
  batasPembayaran: addDays(new Date(), 2).toISOString(),
  jatuhTempo: 'Simulasi', tanggalPerpanjangan: null,
  barang: ['Tomat', 'Wortel'],
  qrDibuatPada: new Date(Date.now() - 2 * 36e5).toISOString(),
  qrExpiresAt: new Date(Date.now() - 36e5).toISOString(),
  simulasi: true
}
export const createInvoiceForApplication = application => {
  const existing = db.retribusiTagihan.find(invoice => invoice.pengajuanId === application.id)
  if (existing) return existing
  const approvedAt = new Date()
  const expiresAt = addDays(approvedAt, 3)
  const invoice = {
    id: invoiceId(), pengajuanId: application.id, tipe: application.tipe,
    kode: application.kode, nama: application.nama, pemohon: application.pemohon,
    jenis: application.tipe === 'perpanjang' ? 'Perpanjangan sewa lapak' : 'Sewa lapak baru',
    periode: '6 bulan', nominal: application.harga, status: 'MENUNGGU', denda: 0,
    dibuatPada: approvedAt.toISOString(), batasPembayaran: expiresAt.toISOString(),
    jatuhTempo: expiresAt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    tanggalPerpanjangan: application.tanggalPerpanjangan || null,
    barang: [...(application.barang || [])]
  }
  db.retribusiTagihan.push(invoice)
  application.disetujuiPada = approvedAt.toISOString()
  if (application.tipe === 'baru') {
    const stall = db.lapak.find(item => item.kode === application.kode)
    if (stall) {
      stall.claimed = true
      stall.reservedByApplicationId = application.id
    }
  }
  return invoice
}
const serviceInvoice = (id, kode, nama, pemohon, nominal, year, month, status = 'MENUNGGU', paidDay = null) => {
  const dibuatPada = new Date(year, month - 1, 1, 8)
  const batas = new Date(year, month - 1, 5, 23, 59, 59, 999)
  const awalPeriode = new Date(year, month - 1, 1)
  const paidAt = paidDay ? new Date(year, month - 1, paidDay, 12) : null
  return {
    id, pengajuanId: null, tipe: 'layanan', kode, nama, pemohon,
    jenis: 'Retribusi layanan', periode: dibuatPada.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }), nominal,
    status, denda: 0, dendaHarianPersen: 0.1, dibuatPada: dibuatPada.toISOString(),
    rentangPembayaran: { mulai: awalPeriode.toISOString(), akhir: batas.toISOString() },
    batasPembayaran: batas.toISOString(), jatuhTempo: batas.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
    ...(paidAt ? { dibayarPada: paidAt.toISOString() } : {})
  }
}
export const db = reactive({
  registrasi: [
    { id: 1, nama: 'Rahmat Hidayat', role: 'PEDAGANG', nik: '3273010101900001', alamat: 'Jl. Pasar Baru No. 12, Kelurahan Sukamaju, Kota Bandung', wa: '081234567890', status: 'PENDING', alasan: '', oleh: '', diajukanPada: '2026-11-01T09:30:00.000Z', fotoKtp: '' },
    { id: 2, nama: 'Sari Wulandari', role: 'PETUGAS', nik: '3273010101900002', alamat: 'Jl. Melati No. 8, Kecamatan Coblong, Kota Bandung', wa: '081298765432', status: 'KOREKSI', alasan: 'Foto KTP buram', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-29T04:15:00.000Z', ditolakPada: '2026-10-30T06:20:00.000Z', fotoKtp: '' },
    { id: 3, nama: 'Bu Sri', role: 'PEDAGANG', nik: '3273010101900003', alamat: 'Jl. Cibaduyut No. 4, Kota Bandung', wa: '081355566778', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-27T02:00:00.000Z', disetujuiPada: '2026-10-28T07:45:00.000Z', fotoKtp: '' },
    { id: 4, nama: 'Pak Anwar', role: 'PEDAGANG', nik: '3273010101900004', alamat: 'Jl. Terusan Pasirkoja No. 18, Kota Bandung', wa: '081234567891', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-25T02:00:00.000Z', disetujuiPada: '2026-10-26T07:45:00.000Z', fotoKtp: '' },
    { id: 5, nama: 'Mak Yati', role: 'PEDAGANG', nik: '3273010101900005', alamat: 'Jl. Babakan Ciparay No. 7, Kota Bandung', wa: '081234567892', status: 'PENDING', alasan: '', oleh: '', diajukanPada: '2026-11-03T02:00:00.000Z', fotoKtp: '' },
    { id: 6, nama: 'Sumber Rejeki', role: 'PEDAGANG', nik: '3273010101900006', alamat: 'Jl. Kopo No. 22, Kota Bandung', wa: '081234567893', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-23T02:00:00.000Z', disetujuiPada: '2026-10-24T07:45:00.000Z', fotoKtp: '' },
    { id: 7, nama: 'Tani Makmur', role: 'PEDAGANG', nik: '3273010101900007', alamat: 'Jl. Leuwigajah No. 11, Kota Bandung', wa: '081234567894', status: 'PENDING', alasan: '', oleh: '', diajukanPada: '2026-11-04T02:00:00.000Z', fotoKtp: '' },
    { id: 8, nama: 'Berkah Jaya', role: 'PEDAGANG', nik: '3273010101900008', alamat: 'Jl. Cibaduyut No. 31, Kota Bandung', wa: '081234567895', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-21T02:00:00.000Z', disetujuiPada: '2026-10-22T07:45:00.000Z', fotoKtp: '' },
    { id: 9, nama: 'Pak Dedi', role: 'PEDAGANG', nik: '3273010101900009', alamat: 'Jl. Astanaanyar No. 5, Kota Bandung', wa: '081234567896', status: 'PENDING', alasan: '', oleh: '', diajukanPada: '2026-11-05T02:00:00.000Z', fotoKtp: '' },
    { id: 10, nama: 'Ibu Lilis', role: 'PEDAGANG', nik: '3273010101900010', alamat: 'Jl. Sukajadi No. 14, Kota Bandung', wa: '081234567897', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-19T02:00:00.000Z', disetujuiPada: '2026-10-20T07:45:00.000Z', fotoKtp: '' },
    { id: 11, nama: 'Segar Abadi', role: 'PEDAGANG', nik: '3273010101900011', alamat: 'Jl. Pasteur No. 9, Kota Bandung', wa: '081234567898', status: 'PENDING', alasan: '', oleh: '', diajukanPada: '2026-11-06T02:00:00.000Z', fotoKtp: '' },
    { id: 12, nama: 'Kembang Kita', role: 'PEDAGANG', nik: '3273010101900012', alamat: 'Jl. Antapani No. 27, Kota Bandung', wa: '081234567899', status: 'APPROVED', alasan: '', oleh: 'Pak Hendra (UPT)', diajukanPada: '2026-10-17T02:00:00.000Z', disetujuiPada: '2026-10-18T07:45:00.000Z', fotoKtp: '' }],
  retribusi: [
    { id: 1, komponen: 'Kios', jenis: 'Layanan', harga: 3000, edit: '12 Okt 2026 · Pak Hendra' },
    { id: 2, komponen: 'Los', jenis: 'Layanan', harga: 3000, edit: '12 Okt 2026 · Pak Hendra' },
    { id: 3, komponen: 'Toko 5 m', jenis: 'Layanan', harga: 7000, edit: '1 Okt 2026 · Pak Hendra' },
    { id: 4, komponen: 'Toko > 5 m', jenis: 'Layanan', harga: 10000, edit: '1 Okt 2026 · Pak Hendra' },
    { id: 5, komponen: 'Pelataran pasar', jenis: 'Layanan', harga: 3000, edit: '1 Okt 2026 · Pak Hendra' }],
  lapak: clone(stalls),
  milik: [{ id: 1, kode: 'A-3', nama: 'Warung Bu Sri', pemilik: 'Bu Sri', barang: ['Beras Premium', 'Gula Pasir'], mulai: '2026-01-01', akhir: '2026-11-20' },
          { id: 2, kode: 'B-6', nama: 'Sayur Bu Sri', pemilik: 'Bu Sri', barang: ['Tomat', 'Wortel'], mulai: '2026-06-01', akhir: '2026-12-01' }],
  pengajuan: [{ id: 1, tipe: 'baru', kode: 'C-2', nama: 'Kios Baru Rahmat', pemohon: 'Rahmat Hidayat', barang: ['Pisang'], status: 'MENUNGGU', alasan: '', tgl: '1 Nov 2026', harga: 2250000 },
              { id: 2, tipe: 'baru', kode: 'A-9', nama: 'Toko Sari', pemohon: 'Bu Sri', barang: ['Pakaian Anak'], status: 'DITOLAK', alasan: 'Dokumen izin belum lengkap', tgl: '20 Okt 2026', ditolakPada: '21 Okt 2026', ditolakOleh: 'Pak Hendra (UPT)', harga: 2700000 }],
  retribusiTagihan: [
    serviceInvoice('INV-2611-07', 'A-3', 'Warung Bu Sri', 'Bu Sri', 90000, 2026, 11),
    serviceInvoice('INV-2610-07', 'B-6', 'Sayur Bu Sri', 'Bu Sri', 90000, 2026, 10),
    serviceInvoice('INV-2606-02', 'A-3', 'Warung Bu Sri', 'Bu Sri', 90000, 2026, 6, 'SELESAI', 4),
    expiredQrSimulation
  ],
  riwayatPembayaran: [],
  tiket: [
    { id: 't1', judul: 'Atap bocor Blok A', kat: 'Atap & Bangunan', urgSistem: 'Tinggi', urgUser: 'Sedang', status: 'PROSES', lok: 'Blok A', desk: 'Air menetes ke lapak saat hujan.', pelapor: 'Bu Sri', progres: [{ t: '30 Okt 2026', oleh: 'Dina (Petugas)', txt: 'Survei lokasi, material dipesan.' }], komentar: [] },
    { id: 't2', judul: 'Kran air mati Blok B', kat: 'Saluran Air', urgSistem: 'Sedang', urgUser: 'Sedang', status: 'BARU', lok: 'Blok B', desk: 'Kran utama tidak mengalir sejak pagi.', pelapor: 'Pak Dedi', progres: [], komentar: [] },
    { id: 't3', nomorTiket: 'T003', judul: 'Atap bocor dekat A-5', kat: 'Atap & Bangunan', urgSistem: 'Tinggi', urgUser: 'Rendah', status: 'PROSES', lok: 'Blok A, dekat lapak A-5', desk: 'Ada tetesan air dari plafon dekat lapak A-5.', pelapor: 'Bu Sri', progres: [{ t: '2 Nov 2026', oleh: 'Dina (Petugas)', txt: 'Pemeriksaan menemukan kebocoran pada sambungan atap. Area sudah diamankan sementara sambil menunggu material penutup.' }], komentar: [] },
    { id: 't5', judul: 'Rembesan air di atap Blok A', kat: 'Atap & Bangunan', urgSistem: 'Tinggi', urgUser: 'Sedang', status: 'KLASTER', lok: 'Blok A, dekat lapak A-5', desk: 'Air merembes dari sambungan atap dan menetes ke area lapak saat hujan.', pelapor: 'Pak Dedi', progres: [], komentar: [] },
    { id: 't4', judul: 'Lampu lorong C padam', kat: 'Kelistrikan', urgSistem: 'Rendah', urgUser: 'Rendah', status: 'SELESAI', lok: 'Blok C', desk: 'Lorong gelap sore hari.', pelapor: 'Bu Sri', progres: [{ t: '25 Okt 2026', oleh: 'Dina (Petugas)', txt: 'Lampu diganti.' }], komentar: [] }],
  cluster: [{ id: 1, baru: 't5', lama: 't3', skor: 87 }],
  kategoriKomoditas: Object.keys(KOMODITAS),
  komoditas: Object.entries(KOMODITAS).flatMap(([kat, l]) => l.map(nama => ({ nama, kat, satuan: 'kg' }))),
  pengumuman: clone(pengumuman).map(p => ({ ...p, aktif: true })),
  hargaInput: {}, riwayat: harga
})

export const expirePendingInvoices = (now = Date.now()) => {
  for (const invoice of db.retribusiTagihan) {
    if (invoice.tipe === 'layanan' || invoice.status !== 'MENUNGGU' || !invoice.batasPembayaran || new Date(invoice.batasPembayaran).getTime() > now) continue
    invoice.status = 'EXPIRED'
    invoice.kedaluwarsaPada = new Date(now).toISOString()
    const application = db.pengajuan.find(item => item.id === invoice.pengajuanId)
    if (application) {
      application.status = 'GAGAL_DIBAYAR'
      application.gagalDibayarPada = invoice.kedaluwarsaPada
    }
    if (invoice.tipe === 'baru') {
      const stall = db.lapak.find(item => item.kode === invoice.kode)
      if (stall?.reservedByApplicationId === invoice.pengajuanId) {
        stall.claimed = false
        delete stall.reservedByApplicationId
        stall.status = 'AVAILABLE'
        stall.nama = ''
        stall.barang = []
      }
    }
    const record = db.riwayatPembayaran.find(item => item.invoiceId === invoice.id)
    const transaction = {
      id: record?.id || `TX-${invoice.id}`, invoiceId: invoice.id,
      pengajuanId: invoice.pengajuanId, kode: invoice.kode, nama: invoice.nama,
      pemohon: invoice.pemohon, tipe: invoice.tipe, jenis: invoice.jenis,
      nominal: invoice.nominal, barang: [...(invoice.barang || [])], status: 'EXPIRED',
      dibuatPada: invoice.dibuatPada, tanggal: invoice.kedaluwarsaPada
    }
    if (record) Object.assign(record, transaction)
    else db.riwayatPembayaran.unshift(transaction)
  }
}
