<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import { db, expirePendingInvoices } from '@/services/store'
import { rupiah } from '@/services/mock'
import { DAILY_FINE_PERCENT, paymentFine, paymentLateDays, paymentTotal, paymentWindow } from '@/services/paymentRules'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'

const route = useRoute()
const { user } = useAuth()
const dailyFinePercent = DAILY_FINE_PERCENT
const activeTab = ref('MENUNGGU')
const activeInvoiceId = ref(null)
const confirmationOpen = ref(false)
const historyView = ref('cards')
const historyMonth = ref('')
const historyYear = ref('')
const historyType = ref('SEMUA')
const historyPage = ref(1)
const historyPageSize = 8
const clock = ref(Date.now())
const qrPanel = ref(null)
let clockTimer, expiryTimer

const normalizeName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const invoices = computed(() => db.retribusiTagihan
  .filter(invoice => invoice.simulasi || !user.value?.nama || normalizeName(invoice.pemohon) === normalizeName(user.value.nama))
  .slice()
  .sort((a, b) => new Date(b.dibuatPada || 0) - new Date(a.dibuatPada || 0)))
const pendingInvoices = computed(() => invoices.value.filter(invoice => invoice.status === 'MENUNGGU'))
const historyDate = invoice => invoice.dibayarPada || invoice.tanggal || invoice.kedaluwarsaPada || invoice.batasPembayaran || invoice.dibuatPada
const completedInvoices = computed(() => invoices.value
  .filter(invoice => ['SELESAI', 'EXPIRED'].includes(invoice.status))
  .slice()
  .sort((a, b) => new Date(historyDate(b) || 0) - new Date(historyDate(a) || 0)))
const historyYears = computed(() => [...new Set(completedInvoices.value.map(invoice => new Date(historyDate(invoice)).getFullYear()).filter(Number.isFinite))].sort((a, b) => b - a))
const historyMonths = computed(() => [...new Set(completedInvoices.value
  .map(invoice => {
    const date = new Date(historyDate(invoice))
    return Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  })
  .filter(Boolean))].sort((a, b) => b.localeCompare(a)))
const filteredHistory = computed(() => completedInvoices.value.filter(invoice => {
  const date = new Date(historyDate(invoice))
  const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  const matchesType = historyType.value === 'SEMUA'
    || (historyType.value === 'LAYANAN' ? invoice.tipe === 'layanan' : ['baru', 'perpanjang'].includes(invoice.tipe))
  return matchesType
    && (!historyMonth.value || monthKey === historyMonth.value)
    && (!historyYear.value || String(date.getFullYear()) === historyYear.value)
}))
const historyPageCount = computed(() => Math.max(1, Math.ceil(filteredHistory.value.length / historyPageSize)))
const pagedHistory = computed(() => filteredHistory.value.slice((historyPage.value - 1) * historyPageSize, historyPage.value * historyPageSize))
const historyRangeStart = computed(() => filteredHistory.value.length ? (historyPage.value - 1) * historyPageSize + 1 : 0)
const historyRangeEnd = computed(() => Math.min(historyPage.value * historyPageSize, filteredHistory.value.length))
watch([historyMonth, historyYear, historyType], () => { historyPage.value = 1 })
watch(historyPageCount, count => { if (historyPage.value > count) historyPage.value = count })
const activeInvoice = computed(() => invoices.value.find(invoice => invoice.id === activeInvoiceId.value) || null)
const qrSecondsLeft = computed(() => activeInvoice.value?.qrExpiresAt ? Math.max(0, Math.ceil((new Date(activeInvoice.value.qrExpiresAt).getTime() - clock.value) / 1000)) : 0)
const qrTimeLabel = computed(() => `${String(Math.floor(qrSecondsLeft.value / 60)).padStart(2, '0')}:${String(qrSecondsLeft.value % 60).padStart(2, '0')}`)
watch(qrSecondsLeft, (seconds, previousSeconds) => {
  if (previousSeconds > 0 && seconds === 0 && activeInvoice.value?.status === 'MENUNGGU') {
    toast('QR pembayaran sudah kadaluarsa. Buat QR baru untuk melanjutkan.', 'err')
  }
})
const lateDays = invoice => paymentLateDays(invoice, clock.value)
const fineAmount = invoice => paymentFine(invoice, clock.value)
const invoiceTotal = invoice => paymentTotal(invoice, clock.value)
const pendingTotal = computed(() => pendingInvoices.value.reduce((sum, invoice) => sum + invoiceTotal(invoice), 0))
const paidTotal = computed(() => completedInvoices.value.filter(invoice => invoice.status === 'SELESAI').reduce((sum, invoice) => sum + invoiceTotal(invoice), 0))
const daysLeft = invoice => invoice.batasPembayaran ? Math.max(0, Math.ceil((new Date(invoice.batasPembayaran).getTime() - clock.value) / 864e5)) : 3
const dueLabel = invoice => {
  if (invoice.tipe === 'layanan') {
    if (lateDays(invoice)) return `Terlambat ${lateDays(invoice)} hari`
    return `Batas bayar ${formatDate(invoice.rentangPembayaran?.akhir || invoice.batasPembayaran)}`
  }
  const ms = new Date(invoice.batasPembayaran || 0).getTime() - clock.value
  if (ms <= 0) return 'Batas bayar terlewati'
  const hours = Math.ceil(ms / 36e5)
  if (hours <= 24) return `Sisa ${hours} jam untuk membayar`
  return `Bayar dalam ${daysLeft(invoice)} hari`
}
const invoiceKind = invoice => ({ perpanjang: 'Perpanjangan sewa lapak', baru: 'Sewa lapak baru', layanan: 'Retribusi layanan' })[invoice.tipe] || 'Retribusi pasar'
const transactionLabel = invoice => invoice.status === 'SELESAI' ? 'Pembayaran berhasil' : 'Tagihan kedaluwarsa'
const invoiceRef = invoice => invoice.id
const paymentRangeLabel = paymentWindow
const qrExpiredMessage = invoice => invoice.tipe === 'layanan'
  ? 'Tagihan layanan tetap dapat dibayar setelah masa QR habis. Denda keterlambatan dihitung otomatis.'
  : `Tagihan masih aktif hingga ${formatDate(invoice.batasPembayaran)}. Buat QR baru untuk melanjutkan pembayaran.`

const recordTransaction = (invoice, status) => {
  const existing = db.riwayatPembayaran.find(item => item.invoiceId === invoice.id)
  const record = {
    id: existing?.id || `TX-${Date.now()}`, invoiceId: invoice.id,
    pengajuanId: invoice.pengajuanId, kode: invoice.kode, nama: invoice.nama,
    pemohon: invoice.pemohon, tipe: invoice.tipe, jenis: invoice.jenis,
    nominal: invoice.nominal, denda: invoice.denda || 0, total: invoiceTotal(invoice), barang: [...(invoice.barang || [])], status,
    dibuatPada: invoice.dibuatPada, tanggal: new Date().toISOString()
  }
  if (existing) Object.assign(existing, record)
  else db.riwayatPembayaran.unshift(record)
}

const syncExpiredInvoices = () => {
  expirePendingInvoices()
  clock.value = Date.now()
}

const makeQr = invoice => {
  if (!invoice || invoice.status !== 'MENUNGGU') return
  syncExpiredInvoices()
  if (invoice.status !== 'MENUNGGU') {
    activeInvoiceId.value = null
    toast('Batas waktu pembayaran telah berakhir. Hold lapak dilepas.', 'err')
    return
  }
  invoice.qrDibuatPada = new Date().toISOString()
  invoice.qrExpiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString()
  clock.value = Date.now()
  activeInvoiceId.value = invoice.id
  nextTick(() => {
    if (window.matchMedia('(max-width: 760px)').matches) {
      qrPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })
}

const showExpiredQr = invoice => {
  if (!invoice?.simulasi || invoice.status !== 'MENUNGGU') return
  invoice.qrExpiresAt = new Date(Date.now() - 1000).toISOString()
  activeInvoiceId.value = invoice.id
  clock.value = Date.now()
  nextTick(() => {
    if (window.matchMedia('(max-width: 760px)').matches) {
      qrPanel.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  })
}

const addMonths = (dateKey, months) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  const result = new Date(year, month - 1 + months, 1)
  const lastDay = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()
  result.setDate(Math.min(day, lastDay))
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, '0')}-${String(result.getDate()).padStart(2, '0')}`
}
const dateKey = date => {
  const value = new Date(date)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
const formatDate = date => date ? new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'

const completePayment = () => {
  const invoice = activeInvoice.value
  if (!invoice || invoice.status !== 'MENUNGGU') return
  if (!qrSecondsLeft.value) {
    toast('QR pembayaran sudah kedaluwarsa. Buat QR baru untuk melanjutkan.', 'err')
    return
  }
  if (invoice.tipe !== 'layanan' && invoice.batasPembayaran && new Date(invoice.batasPembayaran).getTime() <= Date.now()) {
    syncExpiredInvoices()
    activeInvoiceId.value = null
    confirmationOpen.value = false
    toast('Batas waktu pembayaran sudah terlewati.', 'err')
    return
  }
  if (invoice.tipe === 'layanan') invoice.denda = fineAmount(invoice)
  invoice.status = 'SELESAI'
  invoice.dibayarPada = new Date().toISOString()
  const application = db.pengajuan.find(item => item.id === invoice.pengajuanId)
  if (application) {
    application.status = 'SELESAI'
    application.dibayarPada = invoice.dibayarPada
  }

  const todayKey = dateKey(invoice.dibayarPada)
  if (invoice.tipe === 'baru') {
    const stall = db.lapak.find(item => item.kode === invoice.kode)
    if (stall) {
      stall.status = 'BOOKED'
      stall.claimed = false
      delete stall.reservedByApplicationId
      stall.nama = invoice.nama
      stall.barang = [...(invoice.barang || [])]
      const alreadyOwned = db.milik.some(item => item.kode === invoice.kode)
      if (!alreadyOwned) db.milik.push({
        id: Date.now(), kode: invoice.kode, nama: invoice.nama,
        barang: [...(invoice.barang || [])], mulai: todayKey,
        akhir: addMonths(todayKey, 6), harga: invoice.nominal,
        pemilik: invoice.pemohon
      })
    }
  } else if (invoice.tipe === 'perpanjang') {
    const ownedStall = db.milik.find(item => item.kode === invoice.kode)
    if (ownedStall) {
      const base = invoice.tanggalPerpanjangan || (ownedStall.akhir > todayKey ? ownedStall.akhir : todayKey)
      ownedStall.akhir = addMonths(base, 6)
      ownedStall.barang = [...(invoice.barang || ownedStall.barang)]
    }
  }
  recordTransaction(invoice, 'SELESAI')
  confirmationOpen.value = false
  activeTab.value = 'RIWAYAT'
  activeInvoiceId.value = null
  toast(invoice.tipe === 'layanan' ? 'Pembayaran berhasil dicatat.' : 'Pembayaran berhasil. Data lapak dan riwayat Anda telah diperbarui.')
}

const qrCells = computed(() => {
  const seed = [...(activeInvoice.value?.id || '')].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7)
  let state = seed
  return Array.from({ length: 441 }, (_, index) => {
    const x = index % 21, y = Math.floor(index / 21)
    const finder = (left, top) => x >= left && x < left + 7 && y >= top && y < top + 7 && (x === left || x === left + 6 || y === top || y === top + 6 || (x >= left + 2 && x <= left + 4 && y >= top + 2 && y <= top + 4))
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state % 3 === 0
  })
})

onMounted(() => {
  syncExpiredInvoices()
  clockTimer = setInterval(() => { clock.value = Date.now() }, 1000)
  expiryTimer = setInterval(syncExpiredInvoices, 60_000)
  if (route.query.tab === 'RIWAYAT') activeTab.value = 'RIWAYAT'
  const targetApplication = route.query.pengajuan
  if (targetApplication) {
    const match = pendingInvoices.value.find(invoice => String(invoice.pengajuanId) === String(targetApplication))
    if (match) makeQr(match)
  }
  if (route.query.qr === 'expired') {
    const simulation = invoices.value.find(invoice => invoice.simulasi && invoice.status === 'MENUNGGU' && invoice.qrExpiresAt)
    if (simulation) activeInvoiceId.value = simulation.id
  }
})
onUnmounted(() => { clearInterval(clockTimer); clearInterval(expiryTimer) })
</script>

<template>
  <div class="payment-page">
    <header class="payment-heading">
      <div><p class="payment-eyebrow"><span></span> KEUANGAN USAHA ANDA</p><h1>Pembayaran retribusi</h1><p>Bayar sewa lapak dan pantau status transaksi Anda dengan aman.</p></div>
      <span class="secure-note"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8" width="12" height="9" rx="2"></rect><path d="M7 8V6a3 3 0 0 1 6 0v2"></path></svg>Pembayaran aman</span>
    </header>

    <section class="payment-overview" aria-label="Ringkasan pembayaran">
      <div class="overview-cell"><span class="overview-label">Menunggu pembayaran</span><strong>{{ pendingInvoices.length }}</strong><small>Tagihan perlu tindakan</small></div>
      <div class="overview-cell"><span class="overview-label">Total perlu dibayar</span><strong>{{ rupiah(pendingTotal) }}</strong><small>Termasuk tagihan yang masih berlaku</small></div>
      <div class="overview-cell"><span class="overview-label">Pembayaran berhasil</span><strong>{{ rupiah(paidTotal) }}</strong><small>{{ completedInvoices.filter(invoice => invoice.status === 'SELESAI').length }} transaksi selesai</small></div>
      <div class="overview-deadline"><span class="deadline-pulse"></span><span>Invoice sewa berlaku <strong>3 hari</strong> setelah disetujui.</span></div>
    </section>
    <div class="service-policy"><span class="policy-mark" aria-hidden="true">i</span><p><strong>Retribusi layanan:</strong> pembayaran dilakukan tanggal 1–5 setiap bulan. Setelah tanggal 5, denda simulasi dihitung <b>0,1% per hari</b> dari nilai retribusi.</p><code>Denda = retribusi × 0,1% × hari telat</code></div>

    <div class="payment-layout">
      <section class="invoice-workspace" aria-label="Daftar pembayaran">
        <header class="workspace-heading"><div><h2>Tagihan Anda</h2><p>Tagihan sewa lapak, perpanjangan, dan layanan pasar.</p></div><span class="invoice-total-count">{{ invoices.length }} tagihan</span></header>
        <nav class="payment-tabs" aria-label="Jenis transaksi">
          <button type="button" :class="{ active: activeTab === 'MENUNGGU' }" :aria-pressed="activeTab === 'MENUNGGU'" @click="activeTab = 'MENUNGGU'">Perlu dibayar <span v-if="pendingInvoices.length">{{ pendingInvoices.length }}</span></button>
          <button type="button" :class="{ active: activeTab === 'RIWAYAT' }" :aria-pressed="activeTab === 'RIWAYAT'" @click="activeTab = 'RIWAYAT'">Riwayat transaksi <span v-if="completedInvoices.length">{{ completedInvoices.length }}</span></button>
        </nav>

        <div v-if="activeTab === 'MENUNGGU'" class="invoice-list">
          <article v-for="invoice in pendingInvoices" :key="invoice.id" class="invoice-card" :class="{ selected: activeInvoiceId === invoice.id, urgent: daysLeft(invoice) <= 1 }">
            <header class="invoice-card-top"><div class="invoice-identity"><span class="invoice-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20V9l2-5h12l2 5v11M3 9h18M8 20v-6h8v6"></path></svg></span><div><span class="invoice-kind">{{ invoiceKind(invoice) }}</span><h3>{{ invoice.nama || invoice.jenis }}</h3></div></div><span class="invoice-status waiting"><i></i>Menunggu pembayaran</span></header>
            <div class="invoice-details"><span><b>Lapak</b>{{ invoice.kode || 'Retribusi pasar' }}</span><span><b>Nomor tagihan</b>{{ invoiceRef(invoice) }}</span><span><b>{{ invoice.tipe === 'layanan' ? 'Diterbitkan' : 'Disetujui' }}</b>{{ formatDate(invoice.dibuatPada) }}</span><span v-if="invoice.tipe === 'layanan'"><b>Periode pembayaran</b>{{ paymentRangeLabel(invoice) }}</span></div>
            <div v-if="invoice.tipe === 'layanan'" class="late-info" :class="{ overdue: lateDays(invoice) > 0 }">
              <template v-if="lateDays(invoice) > 0"><div><strong>Terlambat {{ lateDays(invoice) }} hari</strong><span>{{ rupiah(invoice.nominal) }} × {{ invoice.dendaHarianPersen ?? dailyFinePercent }}% × {{ lateDays(invoice) }} hari</span></div><b class="late-amount">+ {{ rupiah(fineAmount(invoice)) }}</b></template>
              <template v-else><span>Bayar sebelum <strong>{{ formatDate(invoice.rentangPembayaran?.akhir || invoice.batasPembayaran) }}</strong> agar tidak terkena denda.</span></template>
            </div>
            <div v-if="invoice.tipe !== 'layanan' && invoice.barang?.length" class="invoice-goods"><span v-for="good in invoice.barang.slice(0, 3)" :key="good">{{ good }}</span><span v-if="invoice.barang.length > 3" class="goods-overflow">+{{ invoice.barang.length - 3 }}</span></div>
            <footer class="invoice-card-footer"><div class="amount-block"><span>{{ invoice.tipe === 'layanan' ? 'Total retribusi' : 'Tagihan sewa' }} · {{ invoice.periode || '6 bulan' }}</span><strong>{{ rupiah(invoiceTotal(invoice)) }}</strong><small v-if="invoice.tipe === 'layanan' && lateDays(invoice)">{{ rupiah(invoice.nominal) }} retribusi + {{ rupiah(fineAmount(invoice)) }} denda</small></div><div class="invoice-actions"><span class="invoice-deadline" :class="{ urgent: daysLeft(invoice) <= 1 || lateDays(invoice) > 0 }"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"></circle><path d="M10 6v4l2.5 1.5"></path></svg>{{ dueLabel(invoice) }}</span><button v-if="invoice.simulasi" class="btn alt pay-button expired-demo-button" type="button" @click.stop="showExpiredQr(invoice)">Lihat QR kedaluwarsa <span aria-hidden="true">→</span></button><button v-else class="btn alt pay-button" type="button" @click="makeQr(invoice)">{{ activeInvoiceId === invoice.id && qrSecondsLeft > 0 ? 'Tampilkan QR' : 'Buat QR bayar' }} <span aria-hidden="true">→</span></button></div></footer>
          </article>
          <div v-if="!pendingInvoices.length" class="empty-payment-state"><div class="payment-empty-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 5h14v14H5zM8 9h8m-8 4h8m-8 3h4"></path><path d="m8 3 2 2 4-3"></path></svg></div><h3>Tidak ada tagihan yang perlu dibayar</h3><p>Tagihan sewa lapak yang disetujui akan muncul di sini. Seluruh pembayaran Anda juga tersedia pada riwayat transaksi.</p><button class="text-action" type="button" @click="activeTab = 'RIWAYAT'">Lihat riwayat transaksi <span aria-hidden="true">→</span></button></div>
        </div>

        <div v-else class="history-workspace">
          <div class="history-controls">
            <label class="history-filter"><span>Bulan</span><select v-model="historyMonth"><option value="">Semua bulan</option><option v-for="month in historyMonths" :key="month" :value="month">{{ new Date(`${month}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) }}</option></select></label>
            <label class="history-filter"><span>Tahun</span><select v-model="historyYear"><option value="">Semua tahun</option><option v-for="year in historyYears" :key="year" :value="String(year)">{{ year }}</option></select></label>
            <label class="history-filter type-filter"><span>Jenis pembayaran</span><select v-model="historyType"><option value="SEMUA">Semua jenis</option><option value="LAYANAN">Retribusi layanan</option><option value="SEWA">Sewa lapak</option></select></label>
            <div class="history-view-toggle" role="group" aria-label="Format riwayat transaksi"><button type="button" :class="{ active: historyView === 'cards' }" :aria-pressed="historyView === 'cards'" @click="historyView = 'cards'">Kartu</button><button type="button" :class="{ active: historyView === 'table' }" :aria-pressed="historyView === 'table'" @click="historyView = 'table'">Tabel</button></div>
          </div>
          <div v-if="filteredHistory.length" class="history-results-label"><span>{{ filteredHistory.length }} transaksi</span><small>Diurutkan dari pembayaran terbaru</small></div>

          <div v-if="historyView === 'cards' && pagedHistory.length" class="history-record-list">
            <article v-for="invoice in pagedHistory" :key="invoice.id" class="history-record" :class="invoice.status === 'SELESAI' ? 'paid' : 'expired'">
              <div class="history-record-top">
                <span class="history-state-icon" aria-hidden="true"><svg v-if="invoice.status === 'SELESAI'" viewBox="0 0 20 20"><path d="m4 10 4 4 8-8"></path></svg><svg v-else viewBox="0 0 20 20"><path d="M10 5v5m0 4h.01"></path><circle cx="10" cy="10" r="7"></circle></svg></span>
                <div class="history-invoice-info"><div class="history-title-row"><strong>{{ invoice.nama || invoice.jenis }}</strong><span :class="['history-status', invoice.status === 'SELESAI' ? 'success' : 'failure']">{{ transactionLabel(invoice) }}</span></div><p>{{ invoiceKind(invoice) }} · Lapak {{ invoice.kode || '—' }}</p><small>{{ invoiceRef(invoice) }} · {{ invoice.status === 'SELESAI' ? 'Dibayar' : 'Kedaluwarsa' }} {{ formatDate(historyDate(invoice)) }}</small></div>
                <strong class="history-amount">{{ rupiah(invoiceTotal(invoice)) }}</strong>
              </div>
              <div class="history-breakdown">
                <span><small>Periode</small><b>{{ invoice.periode || (invoice.tipe === 'layanan' ? paymentRangeLabel(invoice) : 'Sewa lapak') }}</b></span>
                <span><small>Nilai retribusi</small><b>{{ rupiah(invoice.nominal) }}</b></span>
                <span><small>Denda</small><b :class="{ 'has-fine': invoice.denda > 0 }">{{ invoice.denda ? rupiah(invoice.denda) : 'Tidak ada' }}</b></span>
                <span class="breakdown-total"><small>Total dibayar</small><b>{{ rupiah(invoiceTotal(invoice)) }}</b></span>
              </div>
            </article>
          </div>

          <div v-else-if="historyView === 'table' && pagedHistory.length" class="history-table-scroll" tabindex="0" aria-label="Tabel riwayat transaksi, geser untuk melihat kolom lainnya">
            <table class="history-table">
              <thead><tr><th>Tanggal transaksi</th><th>Detail pembayaran</th><th>Periode</th><th>Retribusi</th><th>Denda</th><th>Total</th><th>Status</th></tr></thead>
              <tbody>
                <tr v-for="invoice in pagedHistory" :key="invoice.id">
                  <td class="history-date-cell"><strong>{{ formatDate(historyDate(invoice)) }}</strong><small>{{ invoice.status === 'SELESAI' ? 'Tanggal bayar' : 'Tanggal kedaluwarsa' }}</small></td>
                  <td class="history-detail-cell"><strong>{{ invoiceKind(invoice) }}</strong><small>{{ invoice.nama || invoice.jenis }} · {{ invoice.kode || '—' }}</small><small>{{ invoiceRef(invoice) }}</small></td>
                  <td>{{ invoice.periode || (invoice.tipe === 'layanan' ? paymentRangeLabel(invoice) : 'Sewa lapak') }}</td>
                  <td class="numeric-cell">{{ rupiah(invoice.nominal) }}</td>
                  <td class="numeric-cell" :class="{ 'has-fine': invoice.denda > 0 }">{{ invoice.denda ? rupiah(invoice.denda) : '—' }}</td>
                  <td class="numeric-cell total-cell">{{ rupiah(invoiceTotal(invoice)) }}</td>
                  <td><span :class="['history-status', invoice.status === 'SELESAI' ? 'success' : 'failure']">{{ transactionLabel(invoice) }}</span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div v-else-if="completedInvoices.length" class="empty-payment-state compact-empty"><h3>Tidak ada transaksi yang cocok</h3><p>Ubah filter bulan, tahun, atau jenis pembayaran untuk melihat transaksi lain.</p><button class="text-action" type="button" @click="historyMonth = ''; historyYear = ''; historyType = 'SEMUA'">Hapus filter <span aria-hidden="true">↗</span></button></div>
          <div v-else class="empty-payment-state compact-empty"><h3>Belum ada riwayat pembayaran</h3><p>Transaksi yang berhasil atau tagihan yang kedaluwarsa akan dicatat di sini.</p><button class="text-action" type="button" @click="activeTab = 'MENUNGGU'">Lihat tagihan aktif <span aria-hidden="true">→</span></button></div>

          <footer v-if="filteredHistory.length" class="history-pagination">
            <span>Menampilkan <b>{{ historyRangeStart }}–{{ historyRangeEnd }}</b> dari <b>{{ filteredHistory.length }}</b> transaksi</span>
            <div><button type="button" :disabled="historyPage <= 1" @click="historyPage--">← Sebelumnya</button><span>Halaman <b>{{ historyPage }}</b> / {{ historyPageCount }}</span><button type="button" :disabled="historyPage >= historyPageCount" @click="historyPage++">Berikutnya →</button></div>
          </footer>
        </div>
      </section>

      <aside ref="qrPanel" :class="['qr-panel', { 'qr-panel-expired': activeInvoice && activeInvoice.status === 'MENUNGGU' && !qrSecondsLeft }]" aria-live="polite" aria-label="Pembayaran QR">
        <template v-if="activeInvoice && activeInvoice.status === 'MENUNGGU' && qrSecondsLeft > 0">
          <div class="qr-panel-heading"><span class="qr-overline">PEMBAYARAN LAPAK</span><span class="qr-live"><i></i>QR aktif</span></div>
          <h2>Scan untuk membayar</h2><p class="qr-subtitle">Arahkan aplikasi mobile banking atau e-wallet ke QR di bawah.</p>
          <div class="qr-code-frame"><svg viewBox="0 0 21 21" shape-rendering="crispEdges" role="img" :aria-label="`Kode QR simulasi tagihan ${activeInvoice.id}`"><rect width="21" height="21" fill="#fff"/><rect v-for="(dark, index) in qrCells" v-show="dark" :key="index" :x="index % 21" :y="Math.floor(index / 21)" width="1" height="1" fill="#26372d"/></svg><span class="qr-center-mark" aria-hidden="true">P</span></div>
          <div class="qr-amount"><span>Total pembayaran</span><strong>{{ rupiah(invoiceTotal(activeInvoice)) }}</strong></div>
          <div class="qr-countdown"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7"></circle><path d="M10 6v4l2.5 1.5"></path></svg><span>QR berlaku selama</span><strong>{{ qrTimeLabel }}</strong></div>
          <div class="qr-notice"><span aria-hidden="true">i</span>QR pada aplikasi demo ini tidak terhubung ke payment gateway. Jangan gunakan sebagai bukti pembayaran nyata.</div>
          <button class="btn alt simulate-pay-button" type="button" @click="confirmationOpen = true">Simulasikan pembayaran berhasil <span aria-hidden="true">→</span></button>
          <button class="regenerate-button" type="button" @click="makeQr(activeInvoice)">Buat QR baru</button>
        </template>
        <template v-else-if="activeInvoice && activeInvoice.status === 'MENUNGGU' && !qrSecondsLeft">
          <div class="qr-expired-badge"><span aria-hidden="true">!</span> QR TIDAK AKTIF</div><div class="qr-empty-symbol expired-symbol" aria-hidden="true">↻</div><span class="qr-overline expired-overline">MASA BERLAKU SELESAI</span><h2>QR kedaluwarsa</h2><p class="qr-subtitle">QR sebelumnya sudah kadaluarsa. {{ qrExpiredMessage(activeInvoice) }}</p><button class="btn alt regenerate-main" type="button" @click="makeQr(activeInvoice)">Buat QR baru <span aria-hidden="true">→</span></button>
        </template>
        <template v-else>
          <div class="qr-empty-state">
            <div class="qr-empty-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zm4 0h2v2h-2zm-4 4h2v2h-2zm4 0h2v2h-2z"></path></svg></div>
            <span class="qr-overline">PUSAT PEMBAYARAN QR</span>
            <h2>Pilih tagihan untuk mulai membayar</h2>
            <p>Pilih salah satu tagihan pada daftar di sebelah kiri, lalu tekan <strong>Buat QR bayar</strong>. Kode QR akan muncul di panel ini dan dapat dipindai melalui mobile banking atau e-wallet.</p>
            <div class="qr-steps">
              <span><i>01</i><b>Pilih tagihan aktif</b><small>Pastikan tagihan masih menunggu pembayaran.</small></span>
              <span><i>02</i><b>Buat kode QR</b><small>QR berlaku selama 1 jam dan dapat dibuat ulang.</small></span>
              <span><i>03</i><b>Bayar sebelum jatuh tempo</b><small>Periksa total pembayaran sebelum menyelesaikan transaksi.</small></span>
            </div>
            <div class="qr-deadline-note"><span class="deadline-pulse"></span><div><strong>Perhatikan batas pembayaran</strong><p>Tagihan sewa lapak kedaluwarsa 3 hari setelah persetujuan UPT dan lapak akan dilepas kembali jika tidak dibayar. Retribusi layanan yang terlambat akan dikenai denda sesuai ketentuan.</p></div></div>
          </div>
        </template>
      </aside>
    </div>
    <p class="payment-footnote"><span aria-hidden="true">i</span>Setelah pembayaran sewa berhasil, lapak akan tercatat di Profil Usaha dan pengajuan berpindah ke riwayat selesai.</p>
  </div>

  <Modal :open="confirmationOpen" title="Konfirmasi pembayaran" @close="confirmationOpen = false">
    <div v-if="activeInvoice" class="payment-confirmation"><div class="confirm-check" aria-hidden="true">✓</div><h3>Simulasikan pembayaran?</h3><p>Mode demo akan menandai pembayaran <strong>{{ rupiah(activeInvoice.nominal) }}</strong>{{ activeInvoice.kode ? ` untuk lapak ${activeInvoice.kode}` : '' }} sebagai berhasil{{ activeInvoice.tipe === 'layanan' ? '.' : ', lalu memperbarui status pengajuan dan Profil Usaha.' }}</p><div class="confirmation-buttons"><button class="btn ghost" type="button" @click="confirmationOpen = false">Belum</button><button class="btn alt" type="button" @click="completePayment">Ya, tandai berhasil</button></div></div>
  </Modal>
</template>

<style scoped>
.payment-page { --payment-line: #e3e9e1; display: grid; gap: 20px; }
.payment-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.payment-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; color: var(--daun-dark); font-size: .65rem; font-weight: 700; letter-spacing: .12em; }
.payment-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.payment-heading h1 { font-size: clamp(2rem, 3vw, 2.6rem); letter-spacing: -.04em; }
.payment-heading > div > p:last-child { margin-top: 7px; color: var(--ink2); font-size: .86rem; }
.secure-note { display: flex; flex: none; align-items: center; gap: 7px; color: #607560; font-size: .73rem; }
.secure-note svg { width: 18px; fill: none; stroke: #668368; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.payment-overview { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(215px, 1.2fr); align-items: center; padding: 14px 17px; border: 1px solid var(--payment-line); border-radius: 14px; background: #fff; }
.service-policy { display: flex; align-items: center; gap: 10px; padding: 11px 14px; border: 1px solid #e6e8d7; border-radius: 10px; background: #fbfaf2; color: #706846; }
.service-policy p { flex: 1; font-size: .7rem; line-height: 1.5; }
.service-policy p strong { color: #565133; }
.service-policy code { flex: none; border-radius: 5px; padding: 5px 7px; background: #f2f0df; color: #6a633c; font: 600 .62rem var(--f-b); }
.policy-mark { display: grid; width: 20px; height: 20px; flex: none; place-items: center; border: 1px solid #dcd7b7; border-radius: 50%; color: #81784b; font-size: .65rem; font-weight: 700; }
.overview-cell { display: grid; gap: 2px; min-height: 48px; align-content: center; padding-inline: 16px; border-right: 1px solid var(--payment-line); }
.overview-cell:first-child { padding-left: 2px; }
.overview-label { color: var(--ink2); font-size: .69rem; }
.overview-cell strong { color: var(--ink-strong); font: 700 1.14rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.overview-cell small { color: #8a958a; font-size: .63rem; }
.overview-deadline { display: flex; align-items: flex-start; gap: 8px; padding-left: 16px; color: #6f7666; font-size: .69rem; line-height: 1.45; }
.overview-deadline strong { color: #765a19; }
.deadline-pulse { width: 7px; height: 7px; flex: none; margin-top: 4px; border-radius: 50%; background: #c49336; }
.payment-layout { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(320px, .75fr); align-items: start; gap: 17px; }
.invoice-workspace, .qr-panel { min-width: 0; border: 1px solid var(--payment-line); border-radius: 15px; background: #fff; }
.invoice-workspace { overflow: hidden; }
.workspace-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 18px 19px 13px; }
.workspace-heading h2 { font-size: 1.11rem; }
.workspace-heading p { margin-top: 3px; color: var(--ink2); font-size: .72rem; }
.invoice-total-count { flex: none; padding: 5px 8px; border: 1px solid var(--payment-line); border-radius: 999px; background: var(--paper); color: var(--ink2); font-size: .66rem; }
.payment-tabs { display: flex; gap: 20px; overflow-x: auto; padding: 0 19px; border-bottom: 1px solid var(--payment-line); scrollbar-width: none; }
.payment-tabs::-webkit-scrollbar { display: none; }
.payment-tabs button { position: relative; display: inline-flex; min-height: 42px; flex: none; align-items: center; gap: 6px; padding: 0 1px; border: 0; background: none; color: #778277; font-size: .75rem; font-weight: 550; white-space: nowrap; }
.payment-tabs button.active { color: var(--daun-dark); font-weight: 700; }
.payment-tabs button.active::after { position: absolute; right: 0; bottom: -1px; left: 0; height: 2px; background: var(--daun); content: ''; }
.payment-tabs button > span { display: grid; min-width: 18px; height: 18px; place-items: center; border-radius: 999px; background: #fff1d2; color: #745a1b; font-size: .62rem; font-weight: 700; }
.invoice-list { display: grid; gap: 0; }
.invoice-card { padding: 17px 19px 15px; border-bottom: 1px solid var(--payment-line); transition: background-color 150ms ease; }
.invoice-card:last-child { border-bottom: 0; }
.invoice-card.selected { background: #fbfdfb; }
.invoice-card.urgent { box-shadow: inset 3px 0 #c49336; }
.invoice-card-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.invoice-identity { display: flex; min-width: 0; align-items: center; gap: 10px; }
.invoice-icon { display: grid; width: 37px; height: 37px; flex: none; place-items: center; border: 1px solid #e1e9df; border-radius: 10px; background: #f3f8f2; }
.invoice-icon svg { width: 20px; fill: none; stroke: #668068; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.invoice-kind { color: #879287; font-size: .6rem; font-weight: 650; letter-spacing: .045em; }
.invoice-identity h3 { margin-top: 2px; overflow-wrap: anywhere; font-size: .87rem; letter-spacing: -.01em; }
.invoice-status, .history-status { display: inline-flex; flex: none; align-items: center; gap: 5px; padding: 5px 7px; border: 1px solid transparent; border-radius: 999px; font-size: .62rem; font-weight: 650; white-space: nowrap; }
.invoice-status i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.invoice-status.waiting { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.invoice-details { display: flex; flex-wrap: wrap; gap: 6px 17px; margin: 13px 0 0 47px; }
.invoice-details span { display: grid; gap: 2px; color: var(--ink-strong); font-size: .7rem; font-weight: 550; }
.invoice-details b { color: #89948a; font-size: .59rem; font-weight: 500; }
.late-info { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 0 0 47px; border: 1px solid #e8ecdf; border-radius: 8px; padding: 8px 10px; background: #f8faf5; color: #718071; font-size: .65rem; }
.late-info > div { display: grid; gap: 2px; }
.late-info > div strong { color: #587259; font-size: .68rem; }
.late-info > div span { color: #879187; font-size: .6rem; }
.late-info.overdue { border-color: #f0ddd2; background: #fff8f4; }
.late-info.overdue > div strong,.late-amount { color: #a14d38; }
.invoice-goods { display: flex; flex-wrap: wrap; gap: 5px; margin: 9px 0 0 47px; }
.invoice-goods > span { padding: 3px 7px; border: 1px solid #e3e9e1; border-radius: 999px; background: #fafbf9; color: #627063; font-size: .61rem; }
.invoice-goods .goods-overflow { background: #f0f3ee; }
.invoice-card-footer { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; margin: 14px 0 0 47px; padding-top: 11px; border-top: 1px solid #edf0eb; }
.amount-block { display: grid; gap: 2px; }
.amount-block > span { color: var(--ink2); font-size: .64rem; }
.amount-block > strong { color: var(--ink-strong); font: 700 1.15rem/1.15 var(--f-d); font-variant-numeric: tabular-nums; }
.amount-block > small { color: #a0523d; font-size: .58rem; }
.invoice-actions { display: grid; justify-items: end; gap: 7px; }
.invoice-deadline { display: inline-flex; align-items: center; gap: 4px; color: #7d7865; font-size: .61rem; white-space: nowrap; }
.invoice-deadline.urgent { color: #9c4938; }
.invoice-deadline svg { width: 13px; height: 13px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-width: 1.3; }
.pay-button { min-height: 34px; padding: 6px 10px; border-radius: 8px; font-size: .68rem; }
.pay-button span { margin-left: 3px; }
.empty-payment-state { display: grid; justify-items: center; padding: 40px 24px 43px; text-align: center; }
.payment-empty-icon { display: grid; width: 55px; height: 55px; place-items: center; margin-bottom: 13px; border: 1px solid #e1ebdf; border-radius: 17px; background: #f4f8f2; }
.payment-empty-icon svg { width: 25px; fill: none; stroke: #658067; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.empty-payment-state h3 { font-size: .95rem; }
.empty-payment-state p { max-width: 43ch; margin-top: 5px; color: var(--ink2); font-size: .74rem; line-height: 1.5; }
.text-action { margin-top: 13px; padding: 5px; border: 0; background: transparent; color: var(--daun-dark); font-size: .72rem; font-weight: 650; }
.history-list { min-height: 190px; }
.history-workspace { padding-bottom: 10px; }
.history-controls { display: flex; align-items: flex-end; gap: 9px; flex-wrap: wrap; padding: 13px 16px; border-bottom: 1px solid var(--payment-line); background: #fbfcfa; }
.history-filter { display: grid; min-width: 118px; gap: 4px; color: #7e897e; font-size: .59rem; font-weight: 600; }
.history-filter select { min-width: 120px; height: 34px; border: 1px solid #dfe6dc; border-radius: 7px; padding: 0 8px; background: #fff; color: #435347; font-size: .65rem; }
.history-filter.type-filter select { min-width: 155px; }
.history-view-toggle { display: flex; gap: 2px; margin-left: auto; border: 1px solid #e0e7df; border-radius: 7px; padding: 2px; background: #f1f4f0; }
.history-view-toggle button { min-height: 28px; border: 0; border-radius: 5px; padding: 0 9px; background: transparent; color: #788479; font-size: .63rem; font-weight: 650; }
.history-view-toggle button.active { background: #fff; color: #355d3b; box-shadow: 0 1px 3px #26372d14; }
.history-results-label { display: flex; justify-content: space-between; padding: 11px 17px 5px; color: #657366; font-size: .64rem; font-weight: 650; }
.history-results-label small { color: #929b92; font-size: .59rem; font-weight: 500; }
.history-record-list { display: grid; }
.history-record { margin: 9px 14px 0; border: 1px solid #e5eae3; border-radius: 10px; background: #fff; }
.history-record.paid { border-left: 3px solid #74a079; }
.history-record.expired { border-left: 3px solid #c38b7c; }
.history-record-top { display: flex; align-items: center; gap: 10px; padding: 12px 12px 10px; }
.history-record-top .history-invoice-info { gap: 3px; }
.history-record-top .history-amount { font-size: .91rem; }
.history-breakdown { display: grid; grid-template-columns: 1.1fr 1fr 1fr 1fr; gap: 8px; margin: 0 12px; border-top: 1px solid #edf0eb; padding: 9px 0 10px; }
.history-breakdown > span { display: grid; align-content: start; gap: 3px; min-width: 0; }
.history-breakdown small { color: #909a90; font-size: .56rem; }
.history-breakdown b { overflow: hidden; color: #4d5e50; font-size: .63rem; font-variant-numeric: tabular-nums; text-overflow: ellipsis; white-space: nowrap; }
.history-breakdown .has-fine,.has-fine { color: #a14d38 !important; }
.history-breakdown .breakdown-total b { color: #273b2d; font-weight: 750; }
.history-table-scroll { overflow-x: auto; margin-top: 8px; scrollbar-color: #d5ded3 transparent; }
.history-table { width: 100%; min-width: 790px; border-collapse: collapse; text-align: left; }
.history-table th { padding: 10px 12px; border-bottom: 1px solid #e6ebe4; color: #859085; background: #fbfcfa; font-size: .58rem; font-weight: 650; white-space: nowrap; }
.history-table td { padding: 11px 12px; border-bottom: 1px solid #edf0eb; color: #59685b; font-size: .63rem; vertical-align: middle; }
.history-table tbody tr:last-child td { border-bottom: 0; }
.history-table tbody tr:hover { background: #fbfcfa; }
.history-date-cell,.history-detail-cell { display: grid; gap: 3px; }
.history-date-cell strong,.history-detail-cell strong { color: #35483a; font-size: .64rem; font-weight: 650; white-space: nowrap; }
.history-date-cell small,.history-detail-cell small { color: #8a958b; font-size: .55rem; }
.history-detail-cell small:last-child { color: #a0a8a0; }
.numeric-cell { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.total-cell { color: #2d4433 !important; font-weight: 750; }
.history-pagination { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; border-top: 1px solid #edf0eb; padding: 12px 15px 1px; color: #849085; font-size: .61rem; }
.history-pagination > span b,.history-pagination > div > span b { color: #455848; }
.history-pagination > div { display: flex; align-items: center; gap: 9px; }
.history-pagination button { min-height: 30px; border: 1px solid #e0e7df; border-radius: 6px; padding: 0 8px; background: #fff; color: #526453; font-size: .6rem; font-weight: 600; }
.history-pagination button:disabled { cursor: default; opacity: .45; }
.history-invoice { display: flex; align-items: center; gap: 10px; padding: 15px 19px; border-bottom: 1px solid var(--payment-line); }
.history-invoice:last-of-type { border-bottom: 0; }
.history-state-icon { display: grid; width: 33px; height: 33px; flex: none; place-items: center; border-radius: 10px; }
.history-state-icon svg { width: 17px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.history-invoice.paid .history-state-icon { background: #eaf4e9; color: #356a43; }
.history-invoice.expired .history-state-icon { background: #fff1ed; color: #923d30; }
.history-invoice-info { display: grid; min-width: 0; flex: 1; gap: 3px; }
.history-title-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.history-title-row strong { color: var(--ink-strong); font-size: .77rem; }
.history-status { padding: 3px 6px; font-size: .57rem; }
.history-status.success { border-color: #d7e8d6; background: #eaf4e9; color: #356a43; }
.history-status.failure { border-color: #efd7d1; background: #fff1ed; color: #923d30; }
.history-invoice-info p { overflow: hidden; color: var(--ink2); font-size: .65rem; text-overflow: ellipsis; white-space: nowrap; }
.history-invoice-info small { color: #89948a; font-size: .6rem; }
.history-amount { flex: none; color: var(--ink-strong); font: 650 .8rem var(--f-d); font-variant-numeric: tabular-nums; }
.compact-empty { padding-block: 34px; }
.qr-panel { position: sticky; top: 16px; min-height: 435px; padding: 20px; }
.qr-panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.qr-overline { color: #869186; font-size: .61rem; font-weight: 700; letter-spacing: .11em; }
.qr-live { display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px; border: 1px solid #dce8da; border-radius: 999px; background: #f3f8f2; color: #426d47; font-size: .61rem; font-weight: 650; }
.qr-live i { width: 5px; height: 5px; border-radius: 50%; background: #5d8a5c; }
.qr-panel > h2 { margin-top: 14px; font-size: 1.19rem; }
.qr-subtitle { margin-top: 4px; color: var(--ink2); font-size: .72rem; line-height: 1.5; }
.qr-code-frame { position: relative; display: grid; width: 186px; height: 186px; place-items: center; margin: 18px auto 15px; padding: 11px; border: 1px solid var(--payment-line); border-radius: 13px; background: #fff; }
.qr-code-frame svg { width: 100%; height: 100%; }
.qr-center-mark { position: absolute; display: grid; width: 30px; height: 30px; place-items: center; border: 4px solid #fff; border-radius: 9px; background: var(--daun); color: #fff; font: 800 .85rem var(--f-d); }
.qr-amount { display: grid; justify-items: center; gap: 3px; }
.qr-amount span { color: var(--ink2); font-size: .66rem; }
.qr-amount strong { color: var(--ink-strong); font: 700 1.35rem var(--f-d); font-variant-numeric: tabular-nums; }
.qr-countdown { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 10px; color: #6e786d; font-size: .68rem; }
.qr-countdown svg { width: 15px; fill: none; stroke: #798779; stroke-linecap: round; stroke-width: 1.35; }
.qr-countdown strong { color: #755c21; font-variant-numeric: tabular-nums; }
.qr-notice { display: flex; align-items: flex-start; gap: 6px; margin-top: 13px; padding: 9px; border: 1px solid #eee5c9; border-radius: 8px; background: #fffaf0; color: #756b50; font-size: .62rem; line-height: 1.45; }
.qr-notice > span { display: grid; width: 14px; height: 14px; flex: none; place-items: center; border: 1px solid #ddd2ac; border-radius: 50%; font-size: .55rem; font-weight: 700; }
.simulate-pay-button { width: 100%; min-height: 38px; justify-content: center; margin-top: 12px; font-size: .7rem; }
.simulate-pay-button span, .regenerate-main span { margin-left: 3px; }
.regenerate-button { display: block; margin: 7px auto 0; padding: 5px; border: 0; background: transparent; color: var(--ink2); font-size: .67rem; }
.qr-empty-state { display: flex; min-height: 390px; flex-direction: column; align-items: flex-start; justify-content: center; }
.qr-empty-symbol { display: grid; width: 59px; height: 59px; place-items: center; margin-bottom: 18px; border: 1px solid #e0e9de; border-radius: 18px; background: #f4f8f2; color: var(--daun-dark); }
.qr-empty-symbol svg { width: 27px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.qr-empty-state h2, .qr-panel > h2 { color: var(--ink-strong); }
.qr-empty-state h2 { margin-top: 5px; font-size: 1.15rem; }
.qr-empty-state > p { max-width: 34ch; margin-top: 6px; color: var(--ink2); font-size: .74rem; line-height: 1.55; }
.qr-steps { display: grid; gap: 9px; margin-top: 19px; }
.qr-steps > span { display: grid; grid-template-columns: 21px 1fr; align-items: center; gap: 2px 9px; color: #627063; font-size: .7rem; }
.qr-steps i { display: grid; width: 21px; height: 21px; place-items: center; border: 1px solid #e0e8de; border-radius: 7px; background: #f5f8f3; color: #708170; font-size: .57rem; font-style: normal; font-weight: 700; }
.qr-steps b { color: var(--ink-strong); font-size: .7rem; font-weight: 650; }
.qr-steps small { grid-column: 2; color: var(--ink2); font-size: .62rem; line-height: 1.35; }
.qr-deadline-note { display: flex; align-items: center; gap: 7px; margin-top: 19px; padding-top: 12px; border-top: 1px solid var(--payment-line); color: #726d5d; font-size: .66rem; }
.qr-deadline-note .deadline-pulse { margin: 0; }
.qr-deadline-note > div { display: grid; gap: 2px; }
.qr-deadline-note strong { color: #625a48; font-size: .68rem; }
.qr-deadline-note p { color: #726d5d; font-size: .64rem; line-height: 1.45; }
.expired-symbol { color: #9b6043; background: #fff6f1; border-color: #f0ddd3; font-size: 1.8rem; }
.qr-panel-expired { border-color: #ead9cf; background: #fffdfb; }
.qr-panel-expired::before { background: #c47b5d; }
.qr-expired-badge { display: inline-flex; align-items: center; gap: 6px; margin-bottom: 14px; padding: 5px 8px; border: 1px solid #efd8ce; border-radius: 999px; background: #fff4ef; color: #99563f; font-size: .59rem; font-weight: 750; letter-spacing: .06em; }
.qr-expired-badge > span { display: grid; width: 15px; height: 15px; place-items: center; border-radius: 50%; background: #c47b5d; color: #fff; font-size: .62rem; }
.expired-overline { color: #a15f48; }
.regenerate-main { min-height: 38px; margin-top: 17px; font-size: .7rem; }
.expired-demo-button { background: #9c5a43 !important; color: #fff !important; }
.payment-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .67rem; }
.payment-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .58rem; font-weight: 700; }
.payment-confirmation { display: grid; justify-items: center; padding: 5px 2px 1px; text-align: center; }
.confirm-check { display: grid; width: 43px; height: 43px; place-items: center; margin-bottom: 12px; border: 1px solid #d3e6d1; border-radius: 14px; background: #e9f4e8; color: #356a43; font-size: 1.15rem; font-weight: 700; }
.payment-confirmation h3 { font-size: 1rem; }
.payment-confirmation > p { max-width: 44ch; margin-top: 6px; color: var(--ink2); font-size: .77rem; line-height: 1.55; }
.payment-confirmation > p strong { color: var(--ink-strong); }
.confirmation-buttons { display: flex; width: 100%; justify-content: center; gap: 8px; margin-top: 19px; }
.confirmation-buttons .btn { min-height: 38px; padding: 7px 11px; font-size: .72rem; }
@media (hover: hover) and (pointer: fine) {
  .payment-tabs button:hover { color: var(--daun-dark); }
  .invoice-card:hover { background: #fcfdfb; }
  .regenerate-button:hover, .text-action:hover { color: var(--daun-dark); text-decoration: underline; text-underline-offset: 3px; }
}
@media (max-width: 1050px) {
  .payment-overview { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 11px; }
  .overview-deadline { grid-column: 1 / -1; padding: 9px 2px 0; border-top: 1px solid var(--payment-line); }
  .payment-layout { grid-template-columns: minmax(0, 1.15fr) minmax(290px, .85fr); gap: 13px; }
}
@media (max-width: 760px) {
  .payment-layout { grid-template-columns: minmax(0, 1fr); }
  .qr-panel { position: static; min-height: 0; }
  .qr-empty-state { min-height: 300px; }
}
@media (max-width: 540px) {
  .payment-page { gap: 16px; }
  .payment-heading { align-items: flex-start; flex-direction: column; gap: 10px; }
  .payment-heading h1 { font-size: 2rem; }
  .payment-heading > div > p:last-child { font-size: .8rem; }
  .payment-overview { grid-template-columns: 1fr 1fr; gap: 12px 0; padding: 12px; }
  .service-policy { align-items: flex-start; flex-wrap: wrap; }
  .service-policy p { flex-basis: calc(100% - 30px); }
  .service-policy code { margin-left: 30px; }
  .overview-cell { padding-inline: 10px; }
  .overview-cell:first-child { padding-left: 0; }
  .overview-cell:nth-child(2) { border-right: 0; }
  .overview-cell:nth-child(3) { grid-column: 1 / -1; padding: 9px 0 0; border-top: 1px solid var(--payment-line); border-right: 0; }
  .overview-deadline { font-size: .65rem; }
  .workspace-heading { padding-inline: 14px; }
  .payment-tabs { gap: 15px; padding-inline: 14px; }
  .invoice-card { padding: 14px; }
  .invoice-card-top { flex-direction: column; gap: 8px; }
  .invoice-status { align-self: flex-start; margin-left: 47px; }
  .invoice-details { gap: 8px 13px; margin-left: 0; }
  .late-info { margin-left: 0; }
  .invoice-card-footer { align-items: flex-start; flex-direction: column; margin-left: 0; }
  .invoice-actions { width: 100%; align-items: flex-start; justify-items: start; }
  .pay-button { width: 100%; justify-content: center; }
  .history-invoice { align-items: flex-start; padding-inline: 13px; }
  .history-controls { align-items: stretch; }
  .history-filter { flex: 1 1 calc(50% - 8px); }
  .history-filter select,.history-filter.type-filter select { width: 100%; min-width: 0; }
  .history-view-toggle { align-self: end; margin-left: 0; }
  .history-breakdown { grid-template-columns: repeat(2,minmax(0,1fr)); row-gap: 10px; }
  .history-pagination { align-items: flex-start; flex-direction: column; }
  .history-pagination > div { width: 100%; justify-content: space-between; }
  .history-title-row { align-items: flex-start; flex-direction: column; gap: 4px; }
  .history-amount { align-self: center; font-size: .72rem; }
  .qr-panel { padding: 17px; }
  .qr-empty-state { min-height: 260px; }
  .payment-footnote { align-items: flex-start; line-height: 1.45; }
  .confirmation-buttons { flex-direction: column-reverse; }
  .confirmation-buttons .btn { width: 100%; }
}
</style>
