<script setup>
import { computed, ref } from 'vue'
import { db, createInvoiceForApplication } from '@/services/store'
import { rupiah, TIPE } from '@/services/mock'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'
import { useAuth } from '@/composables/useAuth'
import { themePreset } from '@/composables/useTheme'

const { user } = useAuth()
const sel = ref(null)
const mode = ref('')
const alasan = ref('')
const harga = ref(0)
const tipeAktif = ref('SEMUA')
const query = ref('')
const pendingView = ref('card')
const paymentView = ref('card')
const showRejected = ref(false)
const decisionSubmitting = ref(false)

const pending = computed(() => db.pengajuan.filter(application => application.status === 'MENUNGGU'))
const awaitingPayment = computed(() => db.pengajuan
  .filter(application => application.status === 'DISETUJUI')
  .map(application => ({ application, invoice: db.retribusiTagihan.find(item => item.pengajuanId === application.id && item.status === 'MENUNGGU') }))
  .filter(item => item.invoice))
const rejectedApplications = computed(() => db.pengajuan.filter(application => application.status === 'DITOLAK').slice().reverse())
const countType = type => pending.value.filter(application => type === 'SEMUA' || application.tipe === type).length
const list = computed(() => pending.value.filter(application => {
  const term = query.value.trim().toLowerCase()
  const matchesType = tipeAktif.value === 'SEMUA' || application.tipe === tipeAktif.value
  const matchesSearch = !term || [application.kode, application.nama, application.pemohon].some(value => String(value || '').toLowerCase().includes(term))
  return matchesType && matchesSearch
}))
const linkedStall = computed(() => sel.value ? db.lapak.find(stall => stall.kode === sel.value.kode) : null)
const selectedInvoice = computed(() => sel.value ? db.retribusiTagihan.find(invoice => invoice.pengajuanId === sel.value.id) : null)
const applicantRegistration = computed(() => {
  if (!sel.value) return null
  const normalize = value => String(value || '').trim().toLocaleLowerCase('id')
  return db.registrasi.find(registration =>
    (sel.value.nik && registration.nik === sel.value.nik) ||
    normalize(registration.nama) === normalize(sel.value.pemohon)
  ) || null
})
const isSelectedStall = stall => Boolean(linkedStall.value && stall.id === linkedStall.value.id)
const personLabelPosition = computed(() => {
  const stall = linkedStall.value
  if (!stall) return { left: '12px', top: '44px' }
  const left = stall.x > 520 ? stall.x - 196 : stall.x + stall.w + 12
  return { left: `${Math.max(8, Math.min(604, left))}px`, top: `${Math.max(40, Math.min(390, stall.y - 8))}px` }
})
const stallFor = application => db.lapak.find(stall => stall.kode === application.kode)
const labels = { baru: 'Pengajuan lapak baru', perpanjang: 'Perpanjangan lapak' }
const formatType = type => labels[type] || 'Pengajuan lapak'
const roleLabel = role => ({ PEDAGANG: 'pedagang', PETUGAS: 'petugas lapangan', UPT: 'UPT Pasar' })[role] || 'pendukung'
const detailTitle = computed(() => ({
  tolak: 'Tolak pengajuan', setuju: 'Persetujuan dan tarif',
  'konfirmasi-tolak': 'Konfirmasi penolakan', 'konfirmasi-setuju': 'Konfirmasi persetujuan',
  pemohon: 'Informasi pengaju', 'pemohon-lokasi': 'Informasi pengaju', lokasi: 'Lokasi lapak'
})[mode.value] || 'Detail pengajuan')

const buka = (application, nextMode = 'detail') => {
  sel.value = application
  mode.value = nextMode
  harga.value = Number(application.harga || linkedStall.value?.harga || 0)
  alasan.value = ''
}
const lanjutkan = nextMode => { mode.value = nextMode; alasan.value = '' }
const siapkanKonfirmasi = () => {
  if (!sel.value || sel.value.status !== 'MENUNGGU') return
  if (mode.value === 'tolak') {
    if (!alasan.value.trim()) return toast('Alasan penolakan wajib diisi.', 'err')
    mode.value = 'konfirmasi-tolak'
    return
  }
  const nominal = Number(harga.value)
  if (!Number.isFinite(nominal) || nominal <= 0) return toast('Harga sewa per enam bulan harus lebih dari Rp0.', 'err')
  mode.value = 'konfirmasi-setuju'
}
const tutupDialog = () => {
  if (!decisionSubmitting.value) sel.value = null
}
const proses = async () => {
  if (decisionSubmitting.value) return
  if (!sel.value || sel.value.status !== 'MENUNGGU') return
  const diprosesPada = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  if (mode.value === 'konfirmasi-tolak') {
    const catatan = alasan.value.trim()
    if (!catatan) return toast('Alasan penolakan wajib diisi.', 'err')
    const application = sel.value
    decisionSubmitting.value = true
    await new Promise(resolve => setTimeout(resolve, 1200))
    if (application.status !== 'MENUNGGU') {
      decisionSubmitting.value = false
      sel.value = null
      return toast('Pengajuan sudah berubah dan tidak dapat ditolak lagi.', 'err')
    }
    Object.assign(application, { status: 'DITOLAK', alasan: catatan, ditinjauPada: diprosesPada, ditolakPada: diprosesPada, ditolakOleh: user.value?.nama || 'Petugas UPT' })
    if (application.tipe === 'baru') {
      const stall = db.lapak.find(item => item.kode === application.kode)
      if (stall) stall.claimed = false
    }
    sel.value = null
    decisionSubmitting.value = false
    toast('Pengajuan ditolak. Alasan tersimpan untuk pemohon.')
    return
  }
  if (mode.value !== 'konfirmasi-setuju') return
  const nominal = Number(harga.value)
  if (!Number.isFinite(nominal) || nominal <= 0) return toast('Harga sewa per enam bulan harus lebih dari Rp0.', 'err')
  const application = sel.value
  decisionSubmitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  if (application.status !== 'MENUNGGU') {
    decisionSubmitting.value = false
    sel.value = null
    return toast('Pengajuan sudah berubah dan tidak dapat disetujui lagi.', 'err')
  }
  Object.assign(application, { status: 'DISETUJUI', harga: nominal, ditinjauPada: diprosesPada })
  createInvoiceForApplication(application)
  sel.value = null
  decisionSubmitting.value = false
  toast('Pengajuan disetujui dan tagihan sewa dibuat.')
}
</script>

<template>
  <main class="approval-page">
    <header class="approval-heading">
      <div>
        <p class="approval-kicker"><span></span> VERIFIKASI UPT PASAR</p>
        <h1>Approval lapak</h1>
        <p class="approval-intro">Tinjau detail pengajuan, tetapkan tarif, lalu sampaikan keputusan kepada pemohon.</p>
      </div>
      <div class="pending-badge"><span></span>{{ pending.length }} menunggu keputusan</div>
    </header>

    <section class="approval-summary" aria-label="Ringkasan pengajuan menunggu">
      <div class="summary-lead"><span class="summary-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 4.5h12v16H6zM9 8h6m-6 4h6m-6 4h4"></path><path d="m3.5 7 2.5-2.5M20.5 7 18 4.5"></path></svg></span><div><strong>{{ pending.length }}</strong><span>Perlu ditinjau</span></div></div>
      <button class="summary-type" type="button" :class="{ selected: tipeAktif === 'baru' }" @click="tipeAktif = tipeAktif === 'baru' ? 'SEMUA' : 'baru'"><span class="summary-dot new-dot"></span><span>Lapak baru</span><strong>{{ countType('baru') }}</strong><small>pengajuan pertama</small></button>
      <button class="summary-type" type="button" :class="{ selected: tipeAktif === 'perpanjang' }" @click="tipeAktif = tipeAktif === 'perpanjang' ? 'SEMUA' : 'perpanjang'"><span class="summary-dot renewal-dot"></span><span>Perpanjangan</span><strong>{{ countType('perpanjang') }}</strong><small>lanjutan masa sewa</small></button>
      <div class="summary-note"><span aria-hidden="true">i</span><p>Persetujuan menerbitkan tagihan sewa enam bulan. Pastikan nominal sesuai sebelum menyetujui.</p></div>
    </section>

    <section class="requests-section" aria-labelledby="requests-heading">
      <header class="requests-heading">
        <div><p class="section-kicker">ANTREAN VERIFIKASI</p><h2 id="requests-heading">Pengajuan menunggu approval</h2><p>Periksa data usaha dan lapak sebelum mengambil keputusan.</p></div>
        <div class="section-heading-tools"><span class="list-count">{{ list.length }} pengajuan</span><div class="view-toggle" role="group" aria-label="Tampilan pengajuan menunggu"><button type="button" :class="{ active: pendingView === 'card' }" :aria-pressed="pendingView === 'card'" @click="pendingView = 'card'">Card</button><button type="button" :class="{ active: pendingView === 'table' }" :aria-pressed="pendingView === 'table'" @click="pendingView = 'table'">Tabel</button></div></div>
      </header>
      <div class="request-tools">
        <label class="search-box"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="query" type="search" placeholder="Cari kode, nama usaha, atau pemohon…" aria-label="Cari pengajuan"></label>
        <div class="type-filters" role="group" aria-label="Filter tipe pengajuan">
          <button type="button" :class="{ active: tipeAktif === 'SEMUA' }" :aria-pressed="tipeAktif === 'SEMUA'" @click="tipeAktif = 'SEMUA'">Semua <span>{{ countType('SEMUA') }}</span></button>
          <button type="button" :class="{ active: tipeAktif === 'baru' }" :aria-pressed="tipeAktif === 'baru'" @click="tipeAktif = 'baru'">Lapak baru <span>{{ countType('baru') }}</span></button>
          <button type="button" :class="{ active: tipeAktif === 'perpanjang' }" :aria-pressed="tipeAktif === 'perpanjang'" @click="tipeAktif = 'perpanjang'">Perpanjangan <span>{{ countType('perpanjang') }}</span></button>
        </div>
      </div>

      <div v-if="list.length && pendingView === 'card'" class="request-list">
        <article v-for="application in list" :key="application.id" class="request-card" :class="application.tipe === 'perpanjang' ? 'renewal-card' : 'new-card'">
          <div class="card-type-rail"></div>
          <div class="request-main">
            <div class="request-topline"><span class="application-type" :class="application.tipe === 'perpanjang' ? 'renewal-type' : 'new-type'"><i></i>{{ formatType(application.tipe) }}</span><span class="submitted-date">Diajukan {{ application.tgl || '—' }}</span></div>
            <div class="request-identity"><span class="stall-monogram" :class="application.tipe === 'perpanjang' ? 'renewal-monogram' : ''">{{ application.kode?.split('-')[0] || 'L' }}</span><div class="identity-copy"><span class="stall-label">LAPAK {{ application.kode }}</span><h3>{{ application.nama || 'Nama usaha belum diisi' }}</h3><p>{{ application.pemohon || 'Nama pemohon tidak tersedia' }}</p></div><span class="pending-state"><i></i>Menunggu</span></div>
            <div class="request-preview">
              <div><span>JENIS LAPAK</span><strong>{{ TIPE[stallFor(application)?.tipe] || 'Informasi lapak' }}</strong></div>
              <div><span>LOKASI</span><strong>{{ stallFor(application)?.lokasi || (application.tipe === 'perpanjang' ? 'Lapak aktif' : 'Menunggu penempatan') }}</strong></div>
              <div><span>SEWA DIAJUKAN</span><strong>{{ rupiah(application.harga || 0) }} <small>/ 6 bulan</small></strong></div>
            </div>
            <div class="request-bottom"><div class="goods-preview"><span>BARANG DAGANGAN</span><p>{{ application.barang?.length ? application.barang.join(' · ') : 'Belum ada informasi barang dagangan.' }}</p></div><button class="review-button" type="button" @click="buka(application)">Lihat detail <span aria-hidden="true">→</span></button></div>
          </div>
        </article>
      </div>

      <div v-else-if="list.length" class="approval-table-wrap">
        <table class="approval-table">
          <thead><tr><th scope="col">Pengajuan</th><th scope="col">Pemohon</th><th scope="col">Lokasi lapak</th><th scope="col">Diajukan</th><th scope="col" class="table-number">Sewa / 6 bulan</th><th scope="col"><span class="visually-hidden">Aksi</span></th></tr></thead>
          <tbody><tr v-for="application in list" :key="application.id">
            <td><div class="table-request"><span class="table-stall-mark" :class="application.tipe === 'perpanjang' ? 'renewal-table-mark' : ''">{{ application.kode?.split('-')[0] || 'L' }}</span><span><strong>{{ application.nama || 'Nama usaha belum diisi' }}</strong><small>{{ application.kode }} · {{ TIPE[stallFor(application)?.tipe] || formatType(application.tipe) }}</small></span></div></td>
            <td class="table-person">{{ application.pemohon || '—' }}</td><td class="table-location">{{ stallFor(application)?.lokasi || '—' }}</td><td class="table-date">{{ application.tgl || '—' }}</td><td class="table-number table-rent">{{ rupiah(application.harga || 0) }}</td>
            <td class="table-action"><button type="button" @click="buka(application)">Tinjau <span aria-hidden="true">→</span></button></td>
          </tr></tbody>
        </table>
      </div>

      <div v-else class="empty-state">
        <span class="empty-icon" aria-hidden="true"><svg viewBox="0 0 60 60"><path d="M15 12h30v38H15zM22 22h16M22 29h16M22 36h10"></path><path d="m20 7-5 5m30-5 5 5"></path><path class="empty-check" d="m23 43 4 4 10-10"></path></svg></span>
        <p class="empty-kicker">ANTREAN APPROVAL</p>
        <h3>{{ pending.length ? 'Tidak ada hasil yang cocok' : 'Semua pengajuan sudah ditinjau' }}</h3>
        <p>{{ pending.length ? 'Coba ubah kata kunci atau pilih tipe pengajuan lainnya.' : 'Pengajuan lapak baru dan perpanjangan yang masuk akan muncul di sini.' }}</p>
        <button v-if="pending.length" type="button" @click="query = ''; tipeAktif = 'SEMUA'">Hapus pencarian dan filter</button>
      </div>
      <footer class="requests-footer"><span><i></i> Daftar hanya menampilkan pengajuan dengan status menunggu.</span><small>Keputusan tersimpan pada riwayat pengajuan pemohon.</small></footer>
    </section>

    <section class="payment-queue" aria-labelledby="payment-queue-heading">
      <header class="payment-queue-heading">
        <div><p class="section-kicker">TAHAP BERIKUTNYA</p><h2 id="payment-queue-heading">Menunggu pembayaran</h2><p>Pengajuan yang disetujui dan tagihannya perlu diselesaikan oleh pemohon.</p></div>
        <div class="section-heading-tools"><span class="payment-queue-count"><i></i>{{ awaitingPayment.length }} tagihan aktif</span><div class="view-toggle" role="group" aria-label="Tampilan menunggu pembayaran"><button type="button" :class="{ active: paymentView === 'card' }" :aria-pressed="paymentView === 'card'" @click="paymentView = 'card'">Card</button><button type="button" :class="{ active: paymentView === 'table' }" :aria-pressed="paymentView === 'table'" @click="paymentView = 'table'">Tabel</button></div></div>
      </header>
      <div v-if="awaitingPayment.length && paymentView === 'card'" class="payment-queue-list">
        <article v-for="{ application, invoice } in awaitingPayment" :key="application.id" class="payment-queue-card">
          <div class="payment-queue-main">
            <div class="payment-queue-identity"><span class="payment-stall-mark">{{ application.kode?.split('-')[0] || 'L' }}</span><div><span class="payment-type">{{ formatType(application.tipe) }} · {{ application.kode }}</span><h3>{{ application.nama || 'Nama usaha belum diisi' }}</h3><p>{{ application.pemohon || 'Nama pemohon tidak tersedia' }}</p></div></div>
            <span class="waiting-payment-status"><i></i>Menunggu pembayaran</span>
          </div>
          <div class="payment-queue-meta"><div><span>TARIF SEWA</span><strong>{{ rupiah(invoice.nominal) }} <small>/ 6 bulan</small></strong></div><div><span>NOMOR TAGIHAN</span><strong>{{ invoice.id }}</strong></div><div><span>BATAS PEMBAYARAN</span><strong>{{ invoice.jatuhTempo || 'Lihat tagihan' }}</strong></div></div>
          <div class="payment-queue-bottom"><p class="payment-queue-note"><span aria-hidden="true">i</span> Tagihan telah dibuat. Status akan berubah setelah pemohon menyelesaikan pembayaran.</p><button style="margin-top:5px" class="map-action-button" type="button" @click="buka(application, 'lokasi')"><span aria-hidden="true">⌖</span> Lihat denah <span aria-hidden="true">→</span></button></div>
        </article>
      </div>
      <div v-else-if="awaitingPayment.length" class="approval-table-wrap payment-table-wrap">
        <table class="approval-table payment-table">
          <thead><tr><th scope="col">Pengajuan</th><th scope="col">Pemohon</th><th scope="col">Nomor tagihan</th><th scope="col">Batas pembayaran</th><th scope="col" class="table-number">Nominal</th><th scope="col">Status</th><th scope="col"><span class="visually-hidden">Lokasi lapak</span></th></tr></thead>
          <tbody><tr v-for="{ application, invoice } in awaitingPayment" :key="application.id">
            <td><div class="table-request"><span class="table-stall-mark">{{ application.kode?.split('-')[0] || 'L' }}</span><span><strong>{{ application.nama || 'Nama usaha belum diisi' }}</strong><small>{{ application.kode }} · {{ formatType(application.tipe) }}</small></span></div></td>
            <td class="table-person">{{ application.pemohon || '—' }}</td><td class="table-date">{{ invoice.id }}</td><td class="table-date">{{ invoice.jatuhTempo || '—' }}</td><td class="table-number table-rent">{{ rupiah(invoice.nominal) }}</td><td><span class="table-payment-status"><i></i>Menunggu</span></td><td class="table-action"><button type="button" @click="buka(application, 'lokasi')">Denah <span aria-hidden="true">→</span></button></td>
          </tr></tbody>
        </table>
      </div>
      <div v-else class="payment-queue-empty"><span aria-hidden="true">◷</span><div><strong>Belum ada tagihan yang menunggu pembayaran</strong><p>Pengajuan yang disetujui akan muncul di bagian ini sampai pembayaran selesai.</p></div></div>
    </section>

    <section class="rejected-history" aria-labelledby="rejected-heading">
      <header class="rejected-heading">
        <div><p class="section-kicker">ARSIP KEPUTUSAN</p><h2 id="rejected-heading">Pengajuan ditolak</h2><p>Buka daftar untuk melihat alasan dan catatan keputusan penolakan.</p></div>
        <button class="rejected-toggle" type="button" :disabled="!rejectedApplications.length" :aria-expanded="showRejected" aria-controls="rejected-list" @click="showRejected = !showRejected">
          {{ showRejected ? 'Tutup daftar' : 'Lihat daftar' }} <span class="rejected-count">{{ rejectedApplications.length }}</span><span class="toggle-chevron" :class="{ expanded: showRejected }" aria-hidden="true">⌄</span>
        </button>
      </header>
      <div v-if="showRejected" id="rejected-list" class="rejected-table-wrap">
        <table class="rejected-table">
          <thead><tr><th scope="col">Lapak / usaha</th><th scope="col">Pemohon</th><th scope="col">Alasan penolakan</th><th scope="col">Tanggal pengajuan</th><th scope="col">Tanggal ditolak</th><th scope="col">Ditolak oleh</th></tr></thead>
          <tbody><tr v-for="application in rejectedApplications" :key="application.id">
            <td><div class="rejected-stall"><strong>{{ application.nama || 'Nama usaha belum diisi' }}</strong><small>{{ application.kode }} · {{ formatType(application.tipe) }}</small></div></td>
            <td class="rejected-person">{{ application.pemohon || '—' }}</td>
            <td class="rejected-reason">{{ application.alasan || 'Alasan tidak tercatat' }}</td>
            <td class="rejected-date">{{ application.tgl || '—' }}</td>
            <td class="rejected-date">{{ application.ditolakPada || application.ditinjauPada || '—' }}</td>
            <td class="rejected-reviewer">{{ application.ditolakOleh || 'Tidak tercatat' }}</td>
          </tr></tbody>
        </table>
      </div>
    </section>

    <Modal :open="!!sel" :title="detailTitle" @close="tutupDialog">
      <div v-if="sel" class="decision-content">
        <div class="decision-type" :class="sel.tipe === 'perpanjang' ? 'renewal-type' : 'new-type'"><i></i>{{ formatType(sel.tipe) }}<span>·</span> {{ sel.kode }}</div>        
         <section class="decision-context" aria-label="Denah posisi lapak">
          <div class="context-map-heading"><div><span class="context-label">DENAH PASAR · 3 BLOK</span><strong>{{ sel.kode }}<small v-if="linkedStall?.lokasi"> · {{ linkedStall.lokasi }}</small></strong></div><span class="map-pin-label"><i></i>Lapak disorot pada peta</span></div>
          <div class="decision-map"><div class="decision-map-inner"><StallMap :stalls="db.lapak" :selected="linkedStall" :filter="isSelectedStall" :dark-theme="themePreset === 'emerald-dark'" /><button v-if="linkedStall" class="map-person-label" :style="personLabelPosition" type="button" :aria-label="`Tampilkan informasi pengaju ${sel.pemohon}`" @click="mode = mode === 'lokasi' ? 'pemohon-lokasi' : 'pemohon'"><span class="person-label-dot"></span><span>{{ sel.pemohon || 'Lihat pemohon' }}</span><span class="person-label-arrow" aria-hidden="true">↗</span></button></div></div>
          <p class="map-caption">Klik nama pemohon pada peta untuk melihat informasi pengajuan.</p>
        </section>
        <div v-if="mode === 'detail'" class="application-detail">
          <div class="detail-title"><span class="detail-stall-mark">{{ sel.kode?.split('-')[0] || 'L' }}</span><div><span class="detail-business-label">NAMA USAHA</span><h3>{{ sel.nama || 'Nama usaha belum diisi' }}</h3></div></div>
          <div class="detail-grid">
            <div><span>KODE LAPAK</span><strong>{{ sel.kode }}</strong></div><div><span>TANGGAL PENGAJUAN</span><strong>{{ sel.tgl || '—' }}</strong></div>
            <div><span>TIPE LAPAK</span><strong>{{ TIPE[linkedStall?.tipe] || '—' }}</strong></div><div><span>LOKASI</span><strong>{{ linkedStall?.lokasi || '—' }}</strong></div>
            <div><span>SEWA SAAT INI / DIAJUKAN</span><strong>{{ rupiah(sel.harga || 0) }} / 6 bulan</strong></div>
            <div v-if="sel.tipe === 'perpanjang'"><span>TANGGAL PERPANJANGAN</span><strong>{{ sel.tanggalPerpanjangan || 'Menunggu konfirmasi' }}</strong></div>
          </div>
          <div class="detail-goods"><span>BARANG DAGANGAN</span><div v-if="sel.barang?.length" class="goods-tags"><span v-for="item in sel.barang" :key="item">{{ item }}</span></div><p v-else>Belum ada informasi barang dagangan.</p></div>
          <div v-if="sel.tipe === 'perpanjang'" class="renewal-context"><span aria-hidden="true">↻</span><p>Ini adalah permohonan perpanjangan untuk lapak yang sudah digunakan. Masa sewa baru berlaku enam bulan setelah pembayaran berhasil.</p></div>
          <button class="applicant-detail-link" type="button" @click="lanjutkan('pemohon')">Lihat detail pengaju &amp; dokumen <span aria-hidden="true">↗</span></button>
          <div class="detail-actions"><button class="btn ghost" type="button" @click="lanjutkan('tolak')">Tolak pengajuan</button><button class="btn" type="button" @click="lanjutkan('setuju')">Setujui dan tetapkan tarif <span aria-hidden="true">→</span></button></div>
        </div>        

        <section v-else-if="mode === 'lokasi'" class="location-detail">
          <span class="location-status"><i></i>Menunggu pembayaran</span>
          <h3>{{ sel.nama || 'Nama usaha belum diisi' }}</h3>
          <p>Lapak <strong>{{ sel.kode }}</strong><span v-if="linkedStall?.lokasi"> · {{ linkedStall.lokasi }}</span></p>
          <div class="location-rent"><span>TAGIHAN SEWA ENAM BULAN</span><strong>{{ rupiah(selectedInvoice?.nominal || sel.harga || 0) }}</strong></div>
          <button class="btn ghost applicant-back" type="button" @click="sel = null">Tutup denah</button>
        </section>

        <section v-else-if="mode === 'pemohon' || mode === 'pemohon-lokasi'" class="applicant-detail">
          <div class="applicant-detail-heading"><span class="applicant-avatar">{{ (sel.pemohon || 'P').trim().charAt(0).toUpperCase() }}</span><div><span>INFORMASI PENGAJU</span><h3>{{ sel.pemohon || 'Nama pemohon tidak tersedia' }}</h3><small>ID pengajuan #{{ sel.id }}</small></div></div>
          <div class="applicant-info-grid"><div><span>NAMA USAHA</span><strong>{{ sel.nama || '—' }}</strong></div><div><span>JENIS PENGAJUAN</span><strong>{{ formatType(sel.tipe) }}</strong></div><div><span>KODE LAPAK</span><strong>{{ sel.kode }}</strong></div><div><span>TANGGAL DIAJUKAN</span><strong>{{ sel.tgl || '—' }}</strong></div><template v-if="applicantRegistration"><div><span>NIK</span><strong>{{ applicantRegistration.nik || '—' }}</strong></div><div><span>WHATSAPP</span><strong>{{ applicantRegistration.wa || '—' }}</strong></div><div class="applicant-address"><span>ALAMAT</span><strong>{{ applicantRegistration.alamat || 'Belum diisi' }}</strong></div></template><div class="applicant-goods"><span>BARANG DAGANGAN</span><div v-if="sel.barang?.length" class="goods-tags"><span v-for="item in sel.barang" :key="item">{{ item }}</span></div><p v-else>Belum ada informasi barang dagangan.</p></div></div>
          <div class="supporting-documents"><div class="documents-heading"><span>DOKUMEN PENDUKUNG</span><small v-if="applicantRegistration">Data registrasi #{{ applicantRegistration.id }}</small></div><div v-if="applicantRegistration?.fotoKtp" class="document-preview"><img :src="applicantRegistration.fotoKtp" :alt="`Foto KTP ${applicantRegistration.nama}`"></div><div v-if="applicantRegistration?.fotoDokumenPendukung" class="document-preview"><img :src="applicantRegistration.fotoDokumenPendukung" :alt="`Dokumen pendukung ${applicantRegistration.nama}`"></div><div class="document-list"><div><span class="document-mark" aria-hidden="true">▤</span><span><strong>Foto KTP / identitas</strong><small>{{ applicantRegistration?.fotoKtp ? 'Preview tersedia' : 'Belum dilampirkan' }}</small></span></div><div><span class="document-mark" aria-hidden="true">▤</span><span><strong>Dokumen {{ applicantRegistration?.role ? roleLabel(applicantRegistration.role) : 'pendukung' }}</strong><small>{{ applicantRegistration?.dokumenPendukung || 'Belum dilampirkan' }}</small></span></div></div><p v-if="!applicantRegistration">Data registrasi pendaftar belum ditemukan. Verifikasi dokumen melalui berkas pengajuan yang tersedia.</p></div>
          <button class="btn ghost applicant-back" type="button" @click="mode = mode === 'pemohon-lokasi' ? 'lokasi' : 'detail'">{{ mode === 'pemohon-lokasi' ? 'Kembali ke lokasi lapak' : 'Kembali ke detail pengajuan' }}</button>
        </section>
        

        <form v-else-if="mode === 'tolak'" class="decision-form" @submit.prevent="siapkanKonfirmasi">
          <div class="decision-callout reject-callout"><span aria-hidden="true">!</span><p>Alasan ini akan disampaikan kepada <strong>{{ sel.pemohon }}</strong> agar pemohon memahami keputusan UPT Pasar.</p></div>
          <div class="field"><label for="reject-reason">Alasan penolakan <span>*</span></label><textarea id="reject-reason" v-model="alasan" rows="4" maxlength="500" placeholder="Jelaskan alasan penolakan secara spesifik dan sopan…" required></textarea><small>{{ alasan.length }}/500 karakter</small></div>
          <div class="decision-form-actions"><button class="btn ghost" type="button" @click="mode = 'detail'">Kembali ke detail</button><button class="reject-submit" type="submit">Tinjau penolakan <span aria-hidden="true">→</span></button></div>
        </form>        

        <form v-else-if="mode === 'setuju'" class="decision-form" @submit.prevent="siapkanKonfirmasi">
          <div class="decision-callout approve-callout"><span aria-hidden="true">✓</span><p>Setelah disetujui, sistem akan membuat tagihan sewa enam bulan yang dapat dilanjutkan pemohon melalui menu pembayaran.</p></div>
          <div class="approval-detail-strip"><div><span>JENIS PENGAJUAN</span><strong>{{ formatType(sel.tipe) }}</strong></div><div><span>LAPAK</span><strong>{{ sel.kode }}</strong></div></div>
          <div v-if="sel.tipe === 'perpanjang'" class="renewal-context price-renewal-context"><span aria-hidden="true">↻</span><p>Tarif ini berlaku untuk masa sewa enam bulan berikutnya. Pemohon perlu mengajukan perpanjangan kembali sebelum masa sewa baru berakhir.</p></div>
          <div class="field price-field"><label for="approval-price">Harga sewa per enam bulan <span>*</span></label><div class="currency-input"><span>Rp</span><input id="approval-price" v-model.number="harga" type="number" min="1" step="1" inputmode="numeric" required></div><small>Nominal yang ditetapkan akan menjadi tagihan kepada pemohon.</small><strong class="price-preview">{{ rupiah(Number(harga) || 0) }} <small>/ 6 bulan</small></strong></div>
          <div class="decision-form-actions"><button class="btn ghost" type="button" @click="mode = 'detail'">Kembali ke detail</button><button class="btn approve-submit" type="submit">Lanjutkan ke konfirmasi <span aria-hidden="true">→</span></button></div>
        </form>

        <section v-else-if="mode === 'konfirmasi-tolak'" class="decision-confirmation reject-confirmation">
          <div class="confirmation-heading"><span class="confirmation-icon" aria-hidden="true">!</span><div><span>KEPUTUSAN PENOLAKAN</span><h3>Yakin ingin menolak pengajuan ini?</h3><p>Alasan penolakan akan disimpan dan dapat dilihat oleh pemohon.</p></div></div>
          <div class="confirmation-facts"><div><span>PEMOHON</span><strong>{{ sel.pemohon || '—' }}</strong></div><div><span>JENIS PENGAJUAN</span><strong>{{ formatType(sel.tipe) }}</strong></div><div><span>LAPAK</span><strong>{{ sel.kode }}</strong></div><div class="confirmation-reason"><span>ALASAN PENOLAKAN</span><p>{{ alasan.trim() }}</p></div></div>
          <div v-if="decisionSubmitting" class="approval-progress-wrap reject-progress-wrap"><div class="approval-progress" role="status" aria-label="Sedang memproses penolakan"><span></span></div><p>Memproses penolakan pengajuan…</p></div>
          <div class="decision-form-actions"><button class="btn ghost" type="button" :disabled="decisionSubmitting" @click="mode = 'tolak'">Kembali, ubah alasan</button><button class="reject-submit" type="button" :disabled="decisionSubmitting" :aria-busy="decisionSubmitting" @click="proses"><span>{{ decisionSubmitting ? 'Memproses…' : 'Ya, tolak pengajuan' }}</span><span v-if="decisionSubmitting" class="approval-spinner" aria-hidden="true"></span></button></div>
        </section>

        <section v-else-if="mode === 'konfirmasi-setuju'" class="decision-confirmation approve-confirmation">
          <div class="confirmation-heading"><span class="confirmation-icon" aria-hidden="true">✓</span><div><span>KEPUTUSAN PERSETUJUAN</span><h3>Konfirmasi persetujuan lapak</h3><p>Setelah dikonfirmasi, sistem akan menerbitkan tagihan untuk pemohon.</p></div></div>
          <div class="confirmation-facts"><div><span>PEMOHON</span><strong>{{ sel.pemohon || '—' }}</strong></div><div><span>JENIS PENGAJUAN</span><strong>{{ formatType(sel.tipe) }}</strong></div><div><span>KODE LAPAK</span><strong>{{ sel.kode }}</strong></div><div class="confirmation-price"><span>TAGIHAN SEWA / 6 BULAN</span><strong>{{ rupiah(Number(harga) || 0) }}</strong></div></div>
          <p class="confirmation-note"><span aria-hidden="true">i</span>Pastikan tarif dan lapak sudah benar. Tagihan akan masuk ke bagian “Menunggu pembayaran”.</p>
          <div v-if="decisionSubmitting" class="approval-progress-wrap"><div class="approval-progress" role="status" aria-label="Sedang menyetujui pengajuan dan membuat tagihan"><span></span></div><p>Memproses persetujuan dan membuat tagihan…</p></div>
          <div class="decision-form-actions"><button class="btn ghost" type="button" :disabled="decisionSubmitting" @click="mode = 'setuju'">Kembali, ubah tarif</button><button class="btn approve-submit" type="button" :disabled="decisionSubmitting" :aria-busy="decisionSubmitting" @click="proses"><span>{{ decisionSubmitting ? 'Memproses…' : 'Ya, setujui dan buat tagihan' }}</span><span v-if="decisionSubmitting" class="approval-spinner" aria-hidden="true"></span></button></div>
        </section>
      </div>
    </Modal>
  </main>
</template>

<style scoped>
.approval-page { --approval-ink: #263b2d; --approval-muted: #788479; --approval-line: #e5eae3; --approval-green: #496c4d; width: 100%; max-width: 1160px; margin: 0 auto; }
.approval-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 25px; }
.approval-kicker, .section-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; color: #718171; font-size: .68rem; font-weight: 750; letter-spacing: .13em; }
.approval-kicker > span { width: 7px; height: 7px; border-radius: 50%; background: #628d63; }
.approval-heading h1 { margin: 0; color: var(--approval-ink); font-size: clamp(1.9rem, 3.2vw, 2.55rem); }
.approval-intro { margin-top: 8px; color: var(--approval-muted); font-size: .91rem; }
.pending-badge { display: inline-flex; align-items: center; gap: 8px; margin-bottom: 3px; padding: 8px 11px; border: 1px solid #e8e6da; border-radius: 8px; background: #fbfaf5; color: #84774f; font-size: .73rem; font-weight: 650; white-space: nowrap; }
.pending-badge span { width: 7px; height: 7px; border-radius: 50%; background: #c4a152; box-shadow: 0 0 0 3px #f4eddb; }
.approval-summary { display: grid; grid-template-columns: .85fr 1fr 1fr 1.55fr; align-items: stretch; margin-bottom: 23px; border: 1px solid var(--approval-line); border-radius: 15px; background: #fff; overflow: hidden; }
.summary-lead, .summary-type { display: flex; min-width: 0; align-items: center; gap: 11px; padding: 17px 18px; border-right: 1px solid var(--approval-line); }
.summary-lead { background: #f8faf7; }
.summary-mark { display: grid; width: 36px; height: 36px; flex: none; place-items: center; border: 1px solid #dce6d9; border-radius: 10px; color: #638566; }
.summary-mark svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.summary-lead > div { display: grid; gap: 2px; }
.summary-lead strong { color: var(--approval-ink); font-size: 1.25rem; line-height: 1; }
.summary-lead > div span { color: #849085; font-size: .68rem; }
.summary-type { position: relative; flex-wrap: wrap; gap: 0 7px; border-top: 0; border-bottom: 0; border-left: 0; background: #fff; text-align: left; cursor: pointer; transition: background .16s ease; }
.summary-type:hover, .summary-type.selected { background: #fafbf9; }
.summary-type > span:nth-child(2) { color: #718071; font-size: .74rem; font-weight: 600; }
.summary-type strong { margin-left: auto; color: var(--approval-ink); font-size: 1rem; }
.summary-type small { width: 100%; margin: 3px 0 0 14px; color: #9aa39a; font-size: .65rem; }
.summary-dot { width: 7px; height: 7px; border-radius: 50%; background: #739775; }
.renewal-dot { background: #ba9651; }
.summary-note { display: flex; align-items: center; gap: 10px; padding: 13px 17px; background: #f8faf7; }
.summary-note > span { display: grid; width: 23px; height: 23px; flex: none; place-items: center; border: 1px solid #dce6d9; border-radius: 50%; color: #638566; font: 700 .75rem Georgia, serif; }
.summary-note p { color: #687568; font-size: .74rem; line-height: 1.5; }
.requests-section { padding: 24px 25px 12px; border: 1px solid var(--approval-line); border-radius: 15px; background: #fff; }
.requests-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.section-kicker { margin-bottom: 6px; font-size: .61rem; }
.requests-heading h2 { color: var(--approval-ink); font-size: 1.25rem; letter-spacing: -.02em; }
.requests-heading > div > p:last-child { margin-top: 5px; color: #879187; font-size: .77rem; }
.list-count { padding: 5px 9px; border-radius: 7px; background: #f2f5f0; color: #627663; font-size: .7rem; font-weight: 650; white-space: nowrap; }
.section-heading-tools { display: flex; align-items: center; gap: 9px; }
.view-toggle { display: inline-flex; gap: 2px; padding: 3px; border: 1px solid #e5e9e3; border-radius: 8px; background: #fff; }
.view-toggle button { min-height: 28px; padding: 4px 9px; border: 0; border-radius: 6px; background: transparent; color: #7d887e; font-size: .67rem; font-weight: 650; transition: background .16s ease, color .16s ease, box-shadow .16s ease; }
.view-toggle button.active { background: #edf3eb; color: #3f6844; box-shadow: inset 0 0 0 1px #e1eadd; }
.request-tools { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin: 18px 0 11px; }
.search-box { display: flex; width: min(100%, 345px); height: 39px; align-items: center; gap: 9px; padding: 0 11px; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.search-box:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.search-box svg { width: 17px; height: 17px; flex: none; fill: none; stroke: #879187; stroke-width: 1.6; stroke-linecap: round; }
.search-box input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--approval-ink); font-size: .78rem; }
.search-box input::placeholder { color: #a0a89f; }
.type-filters { display: flex; gap: 3px; padding: 3px; border-radius: 9px; background: #f4f6f2; }
.type-filters button { min-height: 31px; padding: 5px 10px; border: 0; border-radius: 7px; background: transparent; color: #7b867c; font-size: .71rem; font-weight: 600; white-space: nowrap; transition: background .16s ease, color .16s ease, box-shadow .16s ease; }
.type-filters button.active { background: #fff; color: #365b3c; box-shadow: 0 1px 3px #20302012; }
.type-filters button span { margin-left: 3px; color: #95a095; font-size: .67rem; }
.request-list { display: grid; gap: 11px; }
.request-card { display: grid; grid-template-columns: 3px minmax(0, 1fr); overflow: hidden; border: 1px solid #e8ece6; border-radius: 12px; background: #fff; transition: border-color .16s ease, background .16s ease; }
.request-card:hover { border-color: #d5dfd2; background: #fdfefd; }
.card-type-rail { background: #759775; }
.renewal-card .card-type-rail { background: #c3a15c; }
.request-main { min-width: 0; padding: 15px 17px 13px; }
.request-topline { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.application-type { display: inline-flex; align-items: center; gap: 6px; color: #557657; font-size: .67rem; font-weight: 700; }
.application-type i, .decision-type i { width: 7px; height: 7px; border-radius: 50%; background: #739775; }
.renewal-type { color: #92773f; }
.renewal-type i { background: #bd9950; }
.submitted-date { color: #9aa39a; font-size: .68rem; }
.request-identity { display: flex; align-items: center; gap: 11px; }
.stall-monogram, .detail-stall-mark { display: grid; width: 39px; height: 39px; flex: none; place-items: center; border: 1px solid #dbe8d9; border-radius: 10px; background: #f1f6ef; color: #557a58; font-size: .85rem; font-weight: 750; }
.renewal-monogram { border-color: #eee3cd; background: #faf5e9; color: #9b7b3e; }
.identity-copy { min-width: 0; }
.stall-label { color: #879287; font-size: .59rem; font-weight: 700; letter-spacing: .08em; }
.identity-copy h3 { overflow: hidden; margin-top: 2px; color: #304335; font-size: .99rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.identity-copy p { margin-top: 2px; color: #788479; font-size: .74rem; }
.pending-state { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; padding: 5px 8px; border-radius: 6px; background: #faf5e8; color: #987b43; font-size: .65rem; font-weight: 650; white-space: nowrap; }
.pending-state i { width: 6px; height: 6px; border-radius: 50%; background: #c4a152; }
.request-preview { display: grid; grid-template-columns: 1fr 1.35fr 1fr; gap: 14px; margin: 14px 0 12px; padding: 11px 0; border-top: 1px solid #edf0eb; border-bottom: 1px solid #edf0eb; }
.request-preview > div { display: grid; min-width: 0; gap: 4px; }
.request-preview span, .goods-preview > span { color: #9aa39a; font-size: .57rem; font-weight: 750; letter-spacing: .07em; }
.request-preview strong { overflow: hidden; color: #516053; font-size: .73rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.request-preview strong small { color: #929c92; font-size: .63rem; font-weight: 400; }
.request-bottom { display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; }
.goods-preview { min-width: 0; }
.goods-preview p { overflow: hidden; max-width: 65ch; margin-top: 4px; color: #69766a; font-size: .73rem; text-overflow: ellipsis; white-space: nowrap; }
.review-button { flex: none; padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; color: #527557; font-size: .74rem; font-weight: 700; transition: background .16s ease; }
.review-button:hover { background: #f1f5ef; }
.review-button span { margin-left: 4px; }
.approval-table-wrap { overflow: auto; border: 1px solid #e8ece6; border-radius: 10px; background: #fff; }
.approval-table { width: 100%; min-width: 820px; border-collapse: collapse; text-align: left; }
.approval-table th { padding: 11px 12px; border-bottom: 1px solid #e8ece6; background: #fafbf9; color: #899389; font-size: .59rem; font-weight: 750; letter-spacing: .075em; text-transform: uppercase; white-space: nowrap; }
.approval-table td { padding: 11px 12px; border-bottom: 1px solid #edf0eb; color: #657166; font-size: .73rem; white-space: nowrap; }
.approval-table tbody tr:last-child td { border-bottom: 0; }
.approval-table tbody tr { transition: background .14s ease; }
.approval-table tbody tr:hover { background: #fafcf9; }
.approval-table th:first-child, .approval-table td:first-child { padding-left: 14px; }
.approval-table .table-number { text-align: right; font-variant-numeric: tabular-nums; }
.table-request { display: flex; min-width: 205px; align-items: center; gap: 9px; }
.table-stall-mark { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border: 1px solid #dbe8d9; border-radius: 8px; background: #f1f6ef; color: #557a58; font-size: .74rem; font-weight: 750; }
.renewal-table-mark { border-color: #eee3cd; background: #faf5e9; color: #9b7b3e; }
.table-request > span:last-child { display: grid; min-width: 0; gap: 2px; }
.table-request strong { overflow: hidden; max-width: 220px; color: #344839; font-size: .74rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.table-request small { color: #8b958b; font-size: .63rem; }
.table-person { color: #4e6051 !important; font-weight: 600; }
.table-location, .table-date { color: #7d887e !important; font-size: .69rem !important; }
.table-rent { color: #405c43 !important; font-weight: 700; }
.table-action { text-align: right; }
.table-action button { padding: 6px 8px; border: 0; border-radius: 6px; background: #edf4eb; color: #456c49; font-size: .68rem; font-weight: 700; transition: background .14s ease; }
.table-action button:hover { background: #e2eddf; }
.table-action button span { margin-left: 3px; }
.payment-table { min-width: 970px; }
.table-payment-status { display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px; border-radius: 6px; background: #faf5e8; color: #92773f; font-size: .64rem; font-weight: 650; }
.table-payment-status i { width: 6px; height: 6px; border-radius: 50%; background: #c4a152; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
.empty-state { display: grid; justify-items: center; padding: 42px 20px 45px; text-align: center; }
.empty-icon { display: grid; width: 56px; height: 56px; place-items: center; margin-bottom: 14px; border: 1px solid #e4ebe2; border-radius: 16px; background: #f8faf7; }
.empty-icon svg { width: 35px; fill: none; stroke: #79917a; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.empty-icon .empty-check { stroke: #608364; stroke-width: 2; }
.empty-kicker { color: #89968a; font-size: .6rem; font-weight: 750; letter-spacing: .12em; }
.empty-state h3 { margin-top: 6px; color: var(--approval-ink); font-size: 1.02rem; }
.empty-state > p:not(.empty-kicker) { max-width: 390px; margin-top: 6px; color: #849085; font-size: .77rem; }
.empty-state > button { margin-top: 10px; padding: 6px 9px; border: 0; border-radius: 6px; background: #f1f5ef; color: #527557; font-size: .75rem; font-weight: 650; }
.requests-footer { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 40px; margin-top: 9px; padding-top: 9px; border-top: 1px solid #eef0ec; color: #8b958b; font-size: .67rem; }
.requests-footer > span { display: inline-flex; align-items: center; gap: 7px; }
.requests-footer i { width: 6px; height: 6px; border-radius: 50%; background: #c4a152; }
.requests-footer small { color: #a0a89f; font-size: .65rem; }
.payment-queue { margin-top: 18px; padding: 23px 25px 17px; border: 1px solid #e5eae3; border-radius: 15px; background: #fbfcfa; }
.payment-queue-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 15px; }
.payment-queue-heading h2 { color: var(--approval-ink); font-size: 1.22rem; letter-spacing: -.02em; }
.payment-queue-heading > div > p:last-child { margin-top: 5px; color: #879187; font-size: .75rem; }
.payment-queue-count { display: inline-flex; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid #eee5d3; border-radius: 7px; background: #fcf9f2; color: #907946; font-size: .68rem; font-weight: 650; white-space: nowrap; }
.payment-queue-count i { width: 6px; height: 6px; border-radius: 50%; background: #c39a4b; }
.payment-queue-list { display: grid; gap: 10px; }
.payment-queue-card { padding: 14px 16px 11px; border: 1px solid #e8ece6; border-radius: 11px; background: #fff; }
.payment-queue-main { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.payment-queue-identity { display: flex; min-width: 0; align-items: center; gap: 10px; }
.payment-stall-mark { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 1px solid #dbe8d9; border-radius: 10px; background: #f1f6ef; color: #557a58; font-size: .83rem; font-weight: 750; }
.payment-queue-identity > div { min-width: 0; }
.payment-type { color: #718171; font-size: .62rem; font-weight: 700; }
.payment-queue-identity h3 { overflow: hidden; margin-top: 2px; color: #304335; font-size: .9rem; text-overflow: ellipsis; white-space: nowrap; }
.payment-queue-identity p { margin-top: 2px; color: #849085; font-size: .7rem; }
.waiting-payment-status { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 6px; background: #faf5e8; color: #92773f; font-size: .65rem; font-weight: 650; white-space: nowrap; }
.waiting-payment-status i { width: 6px; height: 6px; border-radius: 50%; background: #c4a152; }
.payment-queue-meta { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; margin-top: 12px; padding: 11px 0; border-top: 1px solid #edf0eb; border-bottom: 1px solid #edf0eb; }
.payment-queue-meta > div { display: grid; min-width: 0; gap: 4px; }
.payment-queue-meta span { color: #9aa39a; font-size: .56rem; font-weight: 750; letter-spacing: .07em; }
.payment-queue-meta strong { overflow: hidden; color: #4d5f50; font-size: .74rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.payment-queue-meta small { color: #929b92; font-size: .63rem; font-weight: 400; }
.payment-queue-note { display: flex; align-items: center; gap: 6px; margin-top: 9px; color: #879187; font-size: .67rem; }
.payment-queue-note span { color: #789078; }
.payment-queue-bottom { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.payment-queue-bottom .payment-queue-note { min-width: 0; }
.map-action-button { display: inline-flex; min-height: 32px; flex: none; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid #dce8da; border-radius: 7px; background: #f8fbf7; color: #456c49; font-size: .68rem; font-weight: 700; transition: background .14s ease, border-color .14s ease; }
.map-action-button:hover { border-color: #c7d9c4; background: #edf4eb; }
.map-action-button > span:first-child { font-size: .9rem; }
.map-action-button > span:last-child { color: #789078; }
.payment-queue-empty { display: flex; align-items: center; gap: 12px; min-height: 74px; padding: 13px 15px; border: 1px dashed #dfe6dc; border-radius: 10px; background: #fff; }
.payment-queue-empty > span { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border: 1px solid #e5ebe3; border-radius: 9px; color: #718b72; font-size: 1.1rem; }
.payment-queue-empty strong { color: #516153; font-size: .77rem; }
.payment-queue-empty p { margin-top: 3px; color: #929b92; font-size: .68rem; }
.rejected-history { margin-top: 18px; padding: 20px 22px 17px; border: 1px solid #e5eae3; border-radius: 15px; background: #fff; }
.rejected-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.rejected-heading h2 { color: var(--approval-ink); font-size: 1.08rem; letter-spacing: -.02em; }
.rejected-heading > div > p:last-child { margin-top: 4px; color: #879187; font-size: .72rem; }
.rejected-toggle { display: inline-flex; min-height: 37px; flex: none; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid #e2e7e0; border-radius: 8px; background: #fff; color: #526653; font-size: .72rem; font-weight: 650; transition: background .14s ease, border-color .14s ease; }
.rejected-toggle:hover:not(:disabled) { border-color: #d4dfd1; background: #f8faf7; }
.rejected-toggle:disabled { cursor: not-allowed; opacity: .52; }
.rejected-count { display: grid; min-width: 20px; height: 20px; place-items: center; padding-inline: 4px; border-radius: 6px; background: #f3f4f1; color: #788479; font-size: .65rem; }
.toggle-chevron { color: #829083; font-size: .85rem; transition: transform .16s ease; }
.toggle-chevron.expanded { transform: rotate(180deg); }
.rejected-table-wrap { overflow: auto; margin-top: 15px; border: 1px solid #e9ede7; border-radius: 9px; }
.rejected-table { width: 100%; min-width: 930px; border-collapse: collapse; text-align: left; }
.rejected-table th { padding: 10px 11px; border-bottom: 1px solid #e8ece6; background: #fafbf9; color: #899389; font-size: .57rem; font-weight: 750; letter-spacing: .07em; text-transform: uppercase; white-space: nowrap; }
.rejected-table td { padding: 11px; border-bottom: 1px solid #edf0eb; color: #687469; font-size: .69rem; vertical-align: top; }
.rejected-table tbody tr:last-child td { border-bottom: 0; }
.rejected-table tbody tr:hover { background: #fcfdfb; }
.rejected-stall { display: grid; min-width: 145px; gap: 3px; }
.rejected-stall strong { color: #405243; font-size: .72rem; font-weight: 650; }
.rejected-stall small { color: #8d978d; font-size: .62rem; }
.rejected-person, .rejected-reviewer { color: #536455 !important; font-weight: 600; white-space: nowrap; }
.rejected-reason { min-width: 190px; max-width: 300px; color: #80665f !important; line-height: 1.45; }
.rejected-date { color: #7e897f !important; white-space: nowrap; }
.decision-content { padding-top: 1px; }
.approval-page :deep(.modal .box) { width: min(860px, 100%); }
.decision-type { display: flex; align-items: center; gap: 7px; margin-bottom: 14px; font-size: .7rem; font-weight: 700; }
.decision-type > span { color: #a3aaa2; }
.decision-context { margin-bottom: 15px; padding: 12px; border: 1px solid #e6ebe4; border-radius: 10px; background: #fafbf9; }
.context-label { color: #929c92; font-size: .57rem; font-weight: 750; letter-spacing: .08em; }
.context-map-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 0 8px; }
.context-map-heading > div { display: grid; gap: 3px; }
.context-map-heading strong { color: #4d5f50; font-size: .73rem; }
.context-map-heading strong small { color: #839084; font-size: .68rem; font-weight: 450; }
.map-pin-label { display: inline-flex; align-items: center; gap: 5px; color: #678468; font-size: .63rem; white-space: nowrap; }
.map-pin-label i { width: 6px; height: 6px; border-radius: 50%; background: #5d8a5c; }
.decision-map { overflow: auto; border: 1px solid #e5ebe3; border-radius: 8px; background: #fff; }
.decision-map-inner { position: relative; width: 800px; max-width: none; }
.decision-map :deep(.market-map-card) { width: 800px; border: 0; border-radius: 8px; }
.decision-map :deep(.map-canvas svg) { width: 800px; min-width: 800px; }
.decision-map :deep(.map-legend) { min-height: 34px; gap: 9px; padding: 5px 9px; }
.decision-map :deep(.legend-title) { font-size: .53rem; }
.decision-map :deep(.legend-item) { gap: 4px; font-size: .59rem; }
.decision-map :deep(.legend-tip) { display: none; }
.map-person-label { position: absolute; z-index: 2; display: inline-flex; width: 184px; height: 34px; align-items: center; gap: 7px; padding: 0 9px; overflow: hidden; border: 1px solid #cbdcc8; border-radius: 8px; background: #fff; color: #35583a; box-shadow: 0 3px 10px #253b2b1c; cursor: pointer; text-align: left; transform: translateY(-50%); }
.map-person-label:hover, .map-person-label:focus-visible { border-color: #6f946c; background: #f5f9f3; }
.map-person-label > span:nth-child(2) { overflow: hidden; flex: 1; font-size: .68rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.person-label-dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #5d8a5c; box-shadow: 0 0 0 3px #e8f1e5; }
.person-label-arrow { flex: none; color: #789378; font-size: .75rem; }
.map-caption { margin: 7px 1px 0; color: #89948a; font-size: .65rem; }
.detail-business-label { color: #929c92; font-size: .57rem; font-weight: 750; letter-spacing: .08em; }
.detail-title { display: flex; align-items: center; gap: 11px; padding-bottom: 15px; border-bottom: 1px solid #edf0eb; }
.detail-stall-mark { width: 43px; height: 43px; font-size: .9rem; }
.detail-title h3 { color: #304335; font-size: 1rem; }
.detail-title h3 { margin-top: 3px; }
.applicant-detail { padding: 14px; border: 1px solid #e7ece5; border-radius: 10px; background: #fcfdfb; }
.applicant-detail-heading { display: flex; align-items: center; gap: 11px; padding-bottom: 13px; border-bottom: 1px solid #e9ede7; }
.applicant-avatar { display: grid; width: 42px; height: 42px; flex: none; place-items: center; border: 1px solid #dbe7d8; border-radius: 50%; background: #edf4eb; color: #527557; font-size: .9rem; font-weight: 750; }
.applicant-detail-heading > div { display: grid; gap: 2px; }
.applicant-detail-heading > div > span, .applicant-info-grid > div > span { color: #929c92; font-size: .58rem; font-weight: 750; letter-spacing: .08em; }
.applicant-detail-heading h3 { color: #344839; font-size: .98rem; }
.applicant-detail-heading small { color: #89948a; font-size: .67rem; }
.applicant-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; padding: 14px 0; }
.applicant-info-grid > div { display: grid; min-width: 0; gap: 4px; }
.applicant-info-grid > div > strong { overflow-wrap: anywhere; color: #4e5e50; font-size: .77rem; }
.applicant-info-grid .applicant-goods { grid-column: 1 / -1; }
.applicant-info-grid .applicant-address { grid-column: 1 / -1; }
.applicant-detail-link { display: inline-flex; align-items: center; gap: 7px; border: 0; padding: 0; color: #496c4d; background: transparent; font-size: .76rem; font-weight: 750; cursor: pointer; }
.applicant-detail-link:hover { color: #2f5135; text-decoration: underline; }
.supporting-documents { display: grid; gap: 11px; padding: 14px; border-radius: 9px; background: #f1f5ef; }
.documents-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.documents-heading > span { color: #536653; font-size: .64rem; font-weight: 800; letter-spacing: .08em; }
.documents-heading small { color: #879287; font-size: .68rem; }
.supporting-documents .document-preview { overflow: hidden; max-height: 180px; border-radius: 7px; background: #dfe8de; }
.supporting-documents .document-preview img { display: block; width: 100%; max-height: 180px; object-fit: contain; }
.document-list { display: grid; gap: 8px; }
.document-list > div { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 9px; border-radius: 7px; background: #fff; }
.document-mark { display: grid; place-items: center; flex: 0 0 28px; width: 28px; height: 28px; border-radius: 6px; color: #496c4d; background: #e2eee1; }
.document-list > div > span:last-child { display: grid; gap: 2px; min-width: 0; }
.document-list strong { overflow-wrap: anywhere; color: #4e5e50; font-size: .74rem; }
.document-list small { overflow-wrap: anywhere; color: #879287; font-size: .68rem; }
.supporting-documents > p { margin: 0; color: #7a857a; font-size: .72rem; line-height: 1.5; }
.applicant-goods > p { color: #818c82; font-size: .74rem; }
.applicant-back { width: 100%; min-height: 39px; border-color: #e2e7e0; font-size: .76rem; }
.location-detail { padding: 13px; border: 1px solid #e7ece5; border-radius: 10px; background: #fcfdfb; }
.location-status { display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; border-radius: 6px; background: #faf5e8; color: #92773f; font-size: .65rem; font-weight: 650; }
.location-status i { width: 6px; height: 6px; border-radius: 50%; background: #c4a152; }
.location-detail h3 { margin-top: 10px; color: #344839; font-size: .96rem; }
.location-detail > p { margin-top: 3px; color: #7e897f; font-size: .73rem; }
.location-detail > p strong { color: #536a55; }
.location-rent { display: grid; gap: 4px; margin: 13px 0; padding: 10px; border: 1px solid #e5ebe3; border-radius: 8px; background: #f8faf7; }
.location-rent span { color: #929c92; font-size: .57rem; font-weight: 750; letter-spacing: .07em; }
.location-rent strong { color: #456c49; font-size: .95rem; }
.detail-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 18px; padding: 17px 0; border-bottom: 1px solid #edf0eb; }
.detail-grid > div, .approval-detail-strip > div { display: grid; min-width: 0; gap: 4px; }
.detail-grid span, .approval-detail-strip span { color: #96a096; font-size: .59rem; font-weight: 750; letter-spacing: .07em; }
.detail-grid strong, .approval-detail-strip strong { overflow-wrap: anywhere; color: #4e5e50; font-size: .78rem; font-weight: 650; }
.detail-goods { padding: 14px 0 16px; }
.detail-goods > span { color: #96a096; font-size: .59rem; font-weight: 750; letter-spacing: .07em; }
.detail-goods > p { margin-top: 6px; color: #818c82; font-size: .76rem; }
.goods-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.goods-tags span { padding: 5px 8px; border: 1px solid #e8ede6; border-radius: 6px; background: #f8faf7; color: #596a5b; font-size: .7rem; }
.renewal-context { display: flex; align-items: flex-start; gap: 9px; padding: 10px 11px; border: 1px solid #eee5d3; border-radius: 8px; background: #fcf9f2; }
.renewal-context > span { color: #a0844d; font-size: 1rem; }
.renewal-context p { color: #776b52; font-size: .71rem; line-height: 1.5; }
.detail-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 17px; }
.detail-actions .btn { min-height: 40px; padding: 8px 12px; font-size: .77rem; }
.detail-actions .btn.ghost { border-color: #e4e8e2; }
.detail-actions .btn:not(.ghost) { background: #496c4d; }
.decision-callout { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 17px; padding: 11px 12px; border: 1px solid #e4ebe2; border-radius: 8px; background: #f7faf6; }
.decision-callout > span { display: grid; width: 20px; height: 20px; flex: none; place-items: center; border-radius: 50%; background: #e7f0e5; color: #577b59; font-size: .73rem; font-weight: 750; }
.decision-callout p { color: #667367; font-size: .74rem; line-height: 1.5; }
.decision-callout strong { color: #405443; }
.reject-callout { border-color: #f0e3df; background: #fcf8f6; }
.reject-callout > span { background: #f5e9e5; color: #9b6558; }
.decision-form .field { display: grid; gap: 7px; margin: 0 0 16px; }
.decision-form .field label { color: #405044; font-size: .79rem; font-weight: 650; }
.decision-form .field label span { color: #a66457; }
.decision-form .field textarea { width: 100%; min-height: 100px; padding: 10px 12px; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; color: #304335; font-size: .82rem; resize: vertical; }
.decision-form .field textarea:focus { border-color: #8da98b; outline: 3px solid #edf4eb; }
.decision-form .field textarea::placeholder { color: #a0a89f; }
.decision-form .field > small { justify-self: end; color: #98a198; font-size: .66rem; }
.decision-form-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 17px; }
.decision-form-actions .btn, .decision-form-actions > button { min-height: 40px; padding: 8px 12px; border-radius: 9px; font-size: .76rem; }
.decision-form-actions button:disabled { opacity: .7; cursor: wait; }
.decision-form-actions .btn.ghost { border-color: #e2e7e0; }
.reject-submit { border: 1px solid #a4675a; background: #a4675a; color: #fff; font-weight: 650; }
.reject-submit:disabled { opacity: .7; cursor: wait; }
.approve-submit { background: #496c4d; }
.approval-progress-wrap { display: grid; gap: 7px; margin-top: 14px; }
.approval-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6eee4; }
.approval-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #496c4d, #8aaa75); transform: scaleX(0); transform-origin: left; animation: approval-submit-progress 1.2s ease-out forwards; }
.approval-progress-wrap p { color: #527657; font-size: .69rem; font-weight: 650; }
.reject-progress-wrap .approval-progress { background: #f2e7e4; }
.reject-progress-wrap .approval-progress > span { background: linear-gradient(90deg, #a4675a, #d18a77); }
.reject-progress-wrap p { color: #936457; }
.approval-spinner { display: inline-block; width: 14px; height: 14px; margin-left: 7px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: approval-submit-spin .65s linear infinite; }
@keyframes approval-submit-progress { to { transform: scaleX(1); } }
@keyframes approval-submit-spin { to { transform: rotate(360deg); } }
.decision-confirmation { padding: 14px; border: 1px solid #e7ece5; border-radius: 11px; background: #fcfdfb; }
.confirmation-heading { display: flex; align-items: flex-start; gap: 11px; padding-bottom: 14px; border-bottom: 1px solid #e9ede7; }
.confirmation-icon { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border: 1px solid #dce8da; border-radius: 10px; background: #edf4eb; color: #527557; font-size: .88rem; font-weight: 750; }
.reject-confirmation .confirmation-icon { border-color: #efdfda; background: #faf0ed; color: #9b6558; }
.confirmation-heading > div > span { color: #929c92; font-size: .57rem; font-weight: 750; letter-spacing: .08em; }
.confirmation-heading h3 { margin-top: 3px; color: #344839; font-size: .93rem; }
.confirmation-heading p { margin-top: 4px; color: #818c82; font-size: .71rem; line-height: 1.45; }
.confirmation-facts { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; padding: 14px 0; }
.confirmation-facts > div { display: grid; min-width: 0; align-content: start; gap: 4px; }
.confirmation-facts > div > span { color: #929c92; font-size: .56rem; font-weight: 750; letter-spacing: .07em; }
.confirmation-facts > div > strong { overflow-wrap: anywhere; color: #4e5e50; font-size: .75rem; font-weight: 650; }
.confirmation-facts .confirmation-reason, .confirmation-facts .confirmation-price { grid-column: 1 / -1; padding: 10px; border: 1px solid #e9ede7; border-radius: 8px; background: #fff; }
.confirmation-reason p { color: #80665f; font-size: .76rem; line-height: 1.5; }
.confirmation-facts .confirmation-price { border-color: #dfe9dc; background: #f7faf6; }
.confirmation-price strong { color: #426348 !important; font-size: 1rem !important; }
.confirmation-note { display: flex; align-items: flex-start; gap: 7px; padding: 9px 10px; border-radius: 7px; background: #f5f8f3; color: #728073; font-size: .68rem; line-height: 1.45; }
.confirmation-note span { color: #638566; font-weight: 750; }
.approval-detail-strip { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px; padding: 11px 12px; border: 1px solid #e9ede7; border-radius: 8px; background: #fafbf9; }
.approval-detail-strip strong { font-size: .7rem; }
.price-renewal-context { margin-bottom: 15px; }
.price-field { padding: 13px; border: 1px solid #e6ebe4; border-radius: 10px; background: #fcfdfb; }
.currency-input { display: flex; height: 44px; align-items: center; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.currency-input:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.currency-input > span { padding: 0 12px; border-right: 1px solid #edf0eb; color: #718071; font-size: .82rem; font-weight: 650; }
.currency-input input { width: 100%; min-width: 0; height: 100%; padding: 0 11px; border: 0; outline: 0; background: transparent; color: #304335; font-size: .87rem; }
.price-field > small { color: #929b92; font-size: .68rem; }
.price-preview { display: block; margin-top: 11px; color: #426348; font-size: 1rem; }
.price-preview small { color: #879287; font-size: .7rem; font-weight: 450; }
@media (max-width: 1000px) {
  .approval-summary { grid-template-columns: .9fr 1fr 1fr; }
  .summary-note { grid-column: 1 / -1; min-height: 48px; border-top: 1px solid var(--approval-line); }
  .summary-type:nth-child(3) { border-right: 0; }
}
@media (max-width: 700px) {
  .approval-heading { align-items: flex-start; flex-direction: column; gap: 13px; margin-bottom: 19px; }
  .approval-intro { max-width: 43ch; font-size: .84rem; }
  .pending-badge { margin: 0; }
  .approval-summary { grid-template-columns: 1fr 1fr; margin-bottom: 17px; }
  .summary-lead, .summary-type { min-height: 70px; padding: 12px; border-bottom: 1px solid var(--approval-line); }
  .summary-lead { border-right: 1px solid var(--approval-line); }
  .summary-type:nth-child(2) { border-right: 0; }
  .summary-type:nth-child(3) { border-right: 0; }
  .summary-note { grid-column: 1 / -1; border-top: 0; }
  .requests-section { padding: 19px 14px 11px; border-radius: 13px; }
  .payment-queue { padding: 19px 14px 13px; border-radius: 13px; }
  .rejected-history { padding: 17px 14px 13px; border-radius: 13px; }
  .rejected-heading { align-items: flex-start; }
  .rejected-heading h2 { font-size: 1rem; }
  .rejected-heading > div > p:last-child { max-width: 33ch; font-size: .68rem; }
  .rejected-toggle { min-height: 34px; padding-inline: 8px; font-size: .67rem; }
  .payment-queue-heading { align-items: flex-start; flex-direction: column; gap: 9px; }
  .payment-queue-heading > .section-heading-tools { width: 100%; justify-content: space-between; }
  .payment-queue-heading h2 { font-size: 1.15rem; }
  .payment-queue-heading > div > p:last-child { font-size: .71rem; }
  .payment-queue-meta { grid-template-columns: 1fr 1fr; }
  .payment-queue-meta > div:last-child { grid-column: 1 / -1; }
  .requests-heading { align-items: flex-start; flex-wrap: wrap; }
  .requests-heading > .section-heading-tools { width: 100%; justify-content: space-between; }
  .requests-heading h2 { font-size: 1.15rem; }
  .requests-heading > div > p:last-child { max-width: 37ch; font-size: .72rem; }
  .request-tools { align-items: stretch; flex-direction: column; gap: 9px; margin-top: 14px; }
  .search-box { width: 100%; }
  .type-filters { align-self: flex-start; max-width: 100%; overflow-x: auto; }
  .type-filters button { padding-inline: 8px; }
  .request-main { padding: 13px 12px 11px; }
  .request-preview { grid-template-columns: 1fr 1fr; gap: 10px; }
  .request-preview > div:last-child { grid-column: 1 / -1; }
  .requests-footer { align-items: flex-start; flex-direction: column; gap: 5px; padding-bottom: 2px; }
  .detail-actions, .decision-form-actions { flex-direction: column-reverse; }
  .detail-actions .btn, .decision-form-actions .btn, .decision-form-actions > button { width: 100%; }
}
@media (max-width: 430px) {
  .requests-heading { flex-direction: row; gap: 9px; }
  .payment-queue-main { align-items: flex-start; flex-direction: column; }
  .payment-queue-bottom { align-items: flex-start; flex-direction: column; }
  .map-action-button { align-self: flex-end; }
  .request-topline { align-items: flex-start; flex-direction: column; gap: 4px; }
  .pending-state { align-self: flex-start; }
  .identity-copy h3 { max-width: 185px; }
  .request-bottom { align-items: flex-start; flex-direction: column; gap: 5px; }
  .goods-preview p { max-width: 250px; }
  .review-button { align-self: flex-end; }
  .detail-grid { grid-template-columns: 1fr; gap: 11px; }
  .approval-detail-strip { grid-template-columns: 1fr 1fr; }
  .applicant-info-grid { grid-template-columns: 1fr; }
  .applicant-info-grid .applicant-goods { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) { .summary-type, .type-filters button, .request-card, .review-button { transition: none; } }
</style>
