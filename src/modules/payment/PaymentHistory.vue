<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { db } from '@/services/store'
import { rupiah } from '@/services/mock'
import { paymentFine, paymentLateDays, paymentTotal, paymentWindow } from '@/services/paymentRules'

const now = ref(Date.now())
const search = ref('')
const statusFilter = ref('SEMUA')
const typeFilter = ref('SEMUA')
const monthFilter = ref('SEMUA')
const view = ref('table')
const page = ref(1)
const pageSize = 8
const selectedId = ref('')
let clockTimer

const transactionDate = payment => payment.dibayarPada || payment.tanggal || payment.kedaluwarsaPada || payment.batasPembayaran || payment.dibuatPada
const rows = computed(() => {
  const transactions = new Map(db.riwayatPembayaran.map(item => [String(item.invoiceId || item.id), item]))
  const invoices = db.retribusiTagihan.map(invoice => {
    const transaction = transactions.get(String(invoice.id)) || {}
    return { ...invoice, ...transaction, invoiceId: invoice.id }
  })
  const invoiceIds = new Set(db.retribusiTagihan.map(invoice => String(invoice.id)))
  const unmatchedTransactions = db.riwayatPembayaran.filter(item => !invoiceIds.has(String(item.invoiceId || item.id)))
  return [...invoices, ...unmatchedTransactions].filter(item => ['MENUNGGU', 'SELESAI', 'EXPIRED'].includes(item.status))
    .map(item => ({ ...item, _sortDate: transactionDate(item) ? new Date(transactionDate(item)).getTime() : 0 }))
    .sort((a, b) => b._sortDate - a._sortDate)
})
const totalFor = payment => {
  if (payment.status === 'MENUNGGU') return paymentTotal(payment, now.value)
  if (Number.isFinite(payment.totalDibayar)) return payment.totalDibayar
  if (Number.isFinite(payment.total)) return payment.total
  return (payment.nominal || 0) + (payment.denda || 0)
}
const fineFor = payment => payment.status === 'MENUNGGU' ? paymentFine(payment, now.value) : (payment.denda || 0)
const overdueDays = payment => paymentLateDays(payment, now.value)
const successful = computed(() => rows.value.filter(item => item.status === 'SELESAI'))
const pending = computed(() => rows.value.filter(item => item.status === 'MENUNGGU'))
const expired = computed(() => rows.value.filter(item => item.status === 'EXPIRED'))
const paidAmount = computed(() => successful.value.reduce((sum, item) => sum + totalFor(item), 0))
const pendingAmount = computed(() => pending.value.reduce((sum, item) => sum + totalFor(item), 0))
const overdue = computed(() => pending.value.filter(item => overdueDays(item) > 0))
const overdueAmount = computed(() => overdue.value.reduce((sum, item) => sum + fineFor(item), 0))
const statusCounts = computed(() => ({
  SELESAI: successful.value.length,
  MENUNGGU: pending.value.length,
  EXPIRED: expired.value.length
}))
const statusShare = computed(() => {
  const total = rows.value.length || 1
  return {
    SELESAI: `${statusCounts.value.SELESAI / total * 100}%`,
    MENUNGGU: `${statusCounts.value.MENUNGGU / total * 100}%`,
    EXPIRED: `${statusCounts.value.EXPIRED / total * 100}%`
  }
})
const monthOptions = computed(() => {
  const keys = [...new Set(rows.value.map(item => {
    const date = new Date(transactionDate(item) || 0)
    return Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
  }).filter(Boolean))].sort((a, b) => b.localeCompare(a))
  return keys
})
const filteredRows = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('id-ID')
  return rows.value.filter(item => {
    const date = new Date(transactionDate(item) || 0)
    const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const matchesStatus = statusFilter.value === 'SEMUA' || item.status === statusFilter.value
    const matchesType = typeFilter.value === 'SEMUA'
      || (typeFilter.value === 'LAYANAN' ? item.tipe === 'layanan' : ['baru', 'perpanjang'].includes(item.tipe))
    const matchesMonth = monthFilter.value === 'SEMUA' || month === monthFilter.value
    const text = [item.id, item.invoiceId, item.pemohon, item.nama, item.kode, item.jenis, item.periode].join(' ').toLocaleLowerCase('id-ID')
    return matchesStatus && matchesType && matchesMonth && (!term || text.includes(term))
  })
})
const pageCount = computed(() => Math.max(1, Math.ceil(filteredRows.value.length / pageSize)))
const visibleRows = computed(() => filteredRows.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const firstRow = computed(() => filteredRows.value.length ? (page.value - 1) * pageSize + 1 : 0)
const lastRow = computed(() => Math.min(page.value * pageSize, filteredRows.value.length))
const selectedPayment = computed(() => rows.value.find(item => String(item.invoiceId || item.id) === selectedId.value) || null)
const monthBars = computed(() => {
  const today = new Date(now.value)
  const months = Array.from({ length: 6 }, (_, index) => new Date(today.getFullYear(), today.getMonth() - (5 - index), 1))
  const data = months.map(date => {
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const payments = successful.value.filter(item => {
      const paidAt = new Date(transactionDate(item) || 0)
      return `${paidAt.getFullYear()}-${String(paidAt.getMonth() + 1).padStart(2, '0')}` === key
    })
    return { key, label: date.toLocaleDateString('id-ID', { month: 'short' }), count: payments.length, amount: payments.reduce((sum, item) => sum + totalFor(item), 0) }
  })
  const max = Math.max(...data.map(item => item.amount), 1)
  return data.map(item => ({ ...item, height: item.amount ? Math.max(8, item.amount / max * 100) : 0 }))
})
const typeLabel = payment => payment.tipe === 'layanan' ? 'Retribusi layanan' : payment.tipe === 'perpanjang' ? 'Perpanjangan sewa' : 'Sewa lapak'
const periodLabel = payment => payment.tipe === 'layanan' ? paymentWindow(payment) : payment.periode || '6 bulan'
const dateLabel = value => value ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const timestampLabel = payment => payment.status === 'MENUNGGU' ? `Jatuh tempo ${dateLabel(payment.batasPembayaran)}` : dateLabel(transactionDate(payment))
const isStaffRecorded = payment => Boolean(payment.dicatatOleh || payment.sumberPencatatan === 'PETUGAS')
const recordedAtLabel = payment => dateLabel(payment.dicatatPada || payment.dibayarPada || payment.tanggal)
const statusLabel = status => ({ MENUNGGU: 'Menunggu pembayaran', SELESAI: 'Berhasil', EXPIRED: 'Kedaluwarsa' })[status] || status
const normalizePhone = phone => {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits ? (digits.startsWith('0') ? `62${digits.slice(1)}` : digits) : ''
}
const receiptPhone = payment => normalizePhone(db.registrasi.find(item => item.nama === payment?.pemohon)?.wa)
const reminderMessage = payment => [
  '*REMINDER PEMBAYARAN PASARKITA*',
  '',
  `Halo ${payment.pemohon || 'Bapak/Ibu'},`,
  `Tagihan ${typeLabel(payment)} dengan invoice ${payment.invoiceId || payment.id} telah terlambat ${overdueDays(payment)} hari.`,
  `Batas pembayaran: ${dateLabel(payment.batasPembayaran)}`,
  `Total tagihan saat ini: ${rupiah(totalFor(payment))} (termasuk denda ${rupiah(fineFor(payment))}).`,
  '',
  'Mohon segera melakukan pembayaran agar tagihan tidak semakin bertambah atau menjadi kedaluwarsa.',
  'Jika sudah membayar, abaikan pesan ini atau kirimkan bukti pembayaran kepada petugas UPT PasarKita.'
].join('\n')
const overdueReminderUrl = payment => {
  if (payment?.status !== 'MENUNGGU' || overdueDays(payment) <= 0) return ''
  const phone = receiptPhone(payment)
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(reminderMessage(payment))}` : ''
}
const receiptMessage = payment => [
  '*BUKTI PEMBAYARAN PASARKITA*', '',
  `Invoice: ${payment.invoiceId || payment.id}`,
  `Pedagang: ${payment.pemohon || '—'}`,
  `Lapak: ${payment.kode || 'Retribusi pasar'}`,
  `Total dibayar: ${rupiah(totalFor(payment))}`,
  `Metode: ${payment.metodePembayaran || '—'}`,
  `Tanggal: ${dateLabel(transactionDate(payment))}`,
  `Dicatat oleh: ${payment.dicatatOleh || 'Sistem'}`
].join('\n')
const receiptSvg = payment => `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620"><rect width="900" height="620" fill="#f4f8f2"/><rect x="45" y="40" width="810" height="540" rx="22" fill="#fff" stroke="#d8e6d6" stroke-width="2"/><text x="85" y="105" fill="#5c8960" font-family="Arial" font-size="20" font-weight="700">PASARKITA · BUKTI PEMBAYARAN</text><text x="85" y="145" fill="#304834" font-family="Arial" font-size="32" font-weight="700">Pembayaran ${statusLabel(payment.status)}</text><text x="85" y="180" fill="#829083" font-family="Arial" font-size="17">Invoice ${payment.invoiceId || payment.id}</text><line x1="85" y1="215" x2="815" y2="215" stroke="#e4ede2" stroke-width="2"/><text x="85" y="260" fill="#8a958b" font-family="Arial" font-size="15">Pedagang</text><text x="350" y="260" fill="#405342" font-family="Arial" font-size="17" font-weight="700">${payment.pemohon || '—'}</text><text x="85" y="300" fill="#8a958b" font-family="Arial" font-size="15">Lapak</text><text x="350" y="300" fill="#405342" font-family="Arial" font-size="17" font-weight="700">${payment.kode || 'Retribusi pasar'}</text><text x="85" y="340" fill="#8a958b" font-family="Arial" font-size="15">Total dibayar</text><text x="350" y="340" fill="#2f5235" font-family="Arial" font-size="22" font-weight="700">${rupiah(totalFor(payment))}</text><text x="85" y="380" fill="#8a958b" font-family="Arial" font-size="15">Metode</text><text x="350" y="380" fill="#405342" font-family="Arial" font-size="17">${payment.metodePembayaran || '—'}</text><text x="85" y="420" fill="#8a958b" font-family="Arial" font-size="15">Dicatat oleh</text><text x="350" y="420" fill="#405342" font-family="Arial" font-size="17">${payment.dicatatOleh || 'Sistem'}</text><text x="85" y="460" fill="#8a958b" font-family="Arial" font-size="15">Tanggal</text><text x="350" y="460" fill="#405342" font-family="Arial" font-size="17">${dateLabel(transactionDate(payment))}</text><text x="85" y="530" fill="#9aa69b" font-family="Arial" font-size="13">Dokumen ini dibuat oleh sistem PasarKita.</text></svg>`
const downloadReceiptImage = payment => {
  const url = URL.createObjectURL(new Blob([receiptSvg(payment)], { type: 'image/svg+xml;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `bukti-pembayaran-${payment.invoiceId || payment.id}.svg`
  link.click()
  URL.revokeObjectURL(url)
}
const printReceiptPdf = payment => {
  const html = `<html><head><title>Bukti Pembayaran ${payment.invoiceId || payment.id}</title><style>@page{size:A4;margin:12mm}body{margin:0}img{width:100%;margin-top:20px}</style></head><body><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(receiptSvg(payment))}"><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))<\/script></body></html>`
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
const receiptWhatsappUrl = payment => {
  const phone = receiptPhone(payment)
  return phone ? `https://wa.me/${phone}?text=${encodeURIComponent(receiptMessage(payment))}` : ''
}
const reportDate = () => new Date(now.value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`
const reportRows = computed(() => filteredRows.value.map(payment => [
  payment.invoiceId || payment.id,
  payment.pemohon || '—',
  payment.nama || '—',
  payment.kode || 'Retribusi pasar',
  typeLabel(payment),
  periodLabel(payment),
  statusLabel(payment.status),
  dateLabel(transactionDate(payment)),
  payment.metodePembayaran || '—',
  payment.nominal || 0,
  fineFor(payment),
  totalFor(payment),
  isStaffRecorded(payment) ? payment.dicatatOleh : '—'
]))
const exportExcel = () => {
  const headers = ['Invoice', 'Pedagang', 'Nama usaha', 'Kode lapak', 'Jenis pembayaran', 'Periode', 'Status', 'Tanggal', 'Metode', 'Retribusi', 'Denda', 'Total', 'Dicatat oleh']
  const metadata = [
    ['LAPORAN RIWAYAT PEMBAYARAN PASAR KITA'],
    ['Dibuat pada', reportDate()],
    ['Jumlah transaksi', filteredRows.value.length],
    ['Filter status', statusFilter.value === 'SEMUA' ? 'Semua status' : statusLabel(statusFilter.value)],
    ['Filter jenis', typeFilter.value === 'SEMUA' ? 'Semua jenis' : typeFilter.value === 'LAYANAN' ? 'Retribusi layanan' : 'Sewa lapak'],
    []
  ]
  const content = [...metadata, headers, ...reportRows.value]
    .map(row => row.map(csvCell).join(','))
    .join('\r\n')
  const blob = new Blob([`\ufeff${content}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `laporan-pembayaran-${new Date(now.value).toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character])
const exportPdf = () => {
  const rowsHtml = reportRows.value.map(row => `<tr>${row.map((cell, index) => `<td class="${index >= 9 && index <= 11 ? 'number' : ''}">${escapeHtml(index >= 9 && index <= 11 ? rupiah(cell) : cell)}</td>`).join('')}</tr>`).join('')
  const reportHtml = `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Laporan Riwayat Pembayaran</title><style>
    @page{size:landscape;margin:14mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#26372c;font-size:10px;margin:0}h1{font-size:20px;margin:0 0 5px}p{color:#718073;margin:0 0 18px}.summary{display:flex;gap:28px;margin-bottom:16px}.summary b{display:block;color:#304834;font-size:14px;margin-top:3px}table{width:100%;border-collapse:collapse}th{background:#edf4eb;color:#466048;text-align:left;font-size:9px}th,td{border:1px solid #dfe8de;padding:7px 6px;vertical-align:top}td{color:#526453;font-size:8px}.number{text-align:right;font-variant-numeric:tabular-nums}.footer{margin-top:14px;color:#89958b;font-size:8px}@media print{.no-print{display:none}}</style></head><body>
    <h1>Laporan Riwayat Pembayaran</h1><p>PasarKita · dibuat pada ${escapeHtml(reportDate())}</p>
    <div class="summary"><span>Total transaksi<b>${filteredRows.value.length}</b></span><span>Pembayaran berhasil<b>${escapeHtml(rupiah(filteredRows.value.filter(item => item.status === 'SELESAI').reduce((sum, item) => sum + totalFor(item), 0)))}</b></span><span>Menunggu pembayaran<b>${filteredRows.value.filter(item => item.status === 'MENUNGGU').length}</b></span></div>
    <table><thead><tr>${['Invoice', 'Pedagang', 'Nama usaha', 'Kode lapak', 'Jenis', 'Periode', 'Status', 'Tanggal', 'Metode', 'Retribusi', 'Denda', 'Total', 'Dicatat oleh'].map(header => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rowsHtml || '<tr><td colspan="13">Tidak ada transaksi sesuai filter.</td></tr>'}</tbody></table>
    <div class="footer">Laporan ini dibuat dari data yang sedang tampil sesuai filter aktif. Gunakan dialog print browser lalu pilih “Save as PDF”.</div>
    <script>window.addEventListener('load', () => window.setTimeout(() => window.print(), 250))<\/script>
  </body></html>`
  const url = URL.createObjectURL(new Blob([reportHtml], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
const clearFilters = () => { search.value = ''; statusFilter.value = 'SEMUA'; typeFilter.value = 'SEMUA'; monthFilter.value = 'SEMUA' }
watch([search, statusFilter, typeFilter, monthFilter], () => { page.value = 1 })
watch(pageCount, count => { if (page.value > count) page.value = count })

onMounted(() => { clockTimer = setInterval(() => { now.value = Date.now() }, 60_000) })
onUnmounted(() => clearInterval(clockTimer))
</script>

<template>
  <main class="payment-history-page">
    <header class="history-heading">
      <div><p class="history-eyebrow"><span></span> RETRIBUSI PASAR</p><h1>Riwayat pembayaran</h1><p>Pantau penerimaan, tagihan berjalan, dan pembayaran pedagang dalam satu tempat.</p></div>
      <span class="history-updated"><i></i> Data diperbarui otomatis</span>
    </header>

    <section class="history-metrics" aria-label="Ringkasan pembayaran">
      <article class="metric metric-paid"><span>Total pembayaran berhasil</span><strong>{{ rupiah(paidAmount) }}</strong><small>{{ successful.length }} transaksi tercatat</small><i aria-hidden="true">↗</i></article>
      <article class="metric"><span>Menunggu pembayaran</span><strong>{{ rupiah(pendingAmount) }}</strong><small>{{ pending.length }} tagihan aktif</small><i aria-hidden="true">◷</i></article>
      <article class="metric metric-late"><span>Tunggakan terlambat</span><strong>{{ overdue.length }}</strong><small>Denda berjalan {{ rupiah(overdueAmount) }}</small><i aria-hidden="true">!</i></article>
      <article class="metric"><span>Tagihan kedaluwarsa</span><strong>{{ expired.length }}</strong><small>Perlu tindak lanjut</small><i aria-hidden="true">⌁</i></article>
    </section>

    <section class="insight-grid" aria-label="Infografis pembayaran">
      <article class="insight-panel trend-panel">
        <header><div><h2>Penerimaan bulanan</h2><p>Nilai pembayaran berhasil dalam enam bulan terakhir</p></div><span class="chart-unit">Rupiah</span></header>
        <div class="bar-chart" role="img" aria-label="Grafik penerimaan pembayaran enam bulan terakhir">
          <div v-for="month in monthBars" :key="month.key" class="bar-column" :title="`${month.label}: ${rupiah(month.amount)} dari ${month.count} transaksi`">
            <strong v-if="month.amount">{{ rupiah(month.amount) }}</strong><span class="bar-track"><i :style="{ height: `${month.height}%` }"></i></span><small>{{ month.label }}</small>
          </div>
        </div>
      </article>
      <article class="insight-panel status-panel">
        <header><div><h2>Status tagihan</h2><p>Komposisi seluruh tagihan tercatat</p></div><strong>{{ rows.length }}</strong></header>
        <div class="status-stack" role="img" :aria-label="`${successful.length} berhasil, ${pending.length} menunggu, ${expired.length} kedaluwarsa`"><i class="stack-paid" :style="{ width: statusShare.SELESAI }"></i><i class="stack-pending" :style="{ width: statusShare.MENUNGGU }"></i><i class="stack-expired" :style="{ width: statusShare.EXPIRED }"></i></div>
        <div class="status-legend"><span><i class="legend-paid"></i>Berhasil <b>{{ successful.length }}</b></span><span><i class="legend-pending"></i>Menunggu <b>{{ pending.length }}</b></span><span><i class="legend-expired"></i>Kedaluwarsa <b>{{ expired.length }}</b></span></div>
        <div class="status-callout"><span>Penerimaan berhasil</span><strong>{{ rupiah(paidAmount) }}</strong><small>Akumulasi nilai pembayaran yang telah selesai</small></div>
      </article>
    </section>

    <section class="history-workspace" aria-label="Daftar pembayaran">
      <header class="workspace-header"><div><h2>Semua pembayaran</h2><p>Termasuk tagihan aktif dan transaksi yang sudah diproses.</p></div><div class="workspace-actions"><button type="button" class="export-button export-excel" :disabled="!filteredRows.length" @click="exportExcel"><span aria-hidden="true">↓</span> Excel</button><button type="button" class="export-button export-pdf" @click="exportPdf"><span aria-hidden="true">▣</span> PDF</button><div class="view-toggle" role="group" aria-label="Tampilan daftar"><button type="button" :class="{ active: view === 'table' }" @click="view = 'table'">Tabel</button><button type="button" :class="{ active: view === 'cards' }" @click="view = 'cards'">Kartu</button></div></div></header>
      <div class="history-filters">
        <label class="history-search"><span aria-hidden="true">⌕</span><input v-model="search" type="search" placeholder="Cari pedagang, lapak, atau nomor invoice" aria-label="Cari pembayaran"></label>
        <label><span>Status</span><select v-model="statusFilter"><option value="SEMUA">Semua status</option><option value="MENUNGGU">Menunggu pembayaran</option><option value="SELESAI">Berhasil</option><option value="EXPIRED">Kedaluwarsa</option></select></label>
        <label><span>Jenis pembayaran</span><select v-model="typeFilter"><option value="SEMUA">Semua jenis</option><option value="LAYANAN">Retribusi layanan</option><option value="SEWA">Sewa lapak</option></select></label>
        <label><span>Bulan transaksi</span><select v-model="monthFilter"><option value="SEMUA">Semua bulan</option><option v-for="month in monthOptions" :key="month" :value="month">{{ new Date(`${month}-02T12:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }) }}</option></select></label>
      </div>

      <div v-if="filteredRows.length && view === 'table'" class="history-table-scroll">
        <table class="history-table"><thead><tr><th>Pedagang / lapak</th><th>Jenis dan periode</th><th>Status</th><th>Tanggal</th><th class="align-right">Nilai pembayaran</th><th></th></tr></thead>
          <tbody><tr v-for="payment in visibleRows" :key="payment.invoiceId || payment.id" :class="{ 'row-pending': payment.status === 'MENUNGGU', 'row-expired': payment.status === 'EXPIRED' }">
            <td><div class="table-person"><span>{{ (payment.pemohon || 'P').charAt(0).toLocaleUpperCase('id-ID') }}</span><div><strong>{{ payment.nama || payment.pemohon || 'Pedagang tidak diketahui' }}</strong><small>{{ payment.pemohon || '—' }} · {{ payment.kode || 'Retribusi pasar' }}</small></div></div></td>
            <td><strong>{{ typeLabel(payment) }}</strong><small>{{ periodLabel(payment) }}</small></td>
            <td><span :class="['history-status', payment.status.toLowerCase()]"><i></i>{{ statusLabel(payment.status) }}<small v-if="payment.status === 'MENUNGGU' && overdueDays(payment)">{{ overdueDays(payment) }} hari terlambat</small></span></td>
            <td><strong>{{ timestampLabel(payment) }}</strong><small v-if="payment.status === 'SELESAI' && payment.metodePembayaran">{{ payment.metodePembayaran }}</small><span v-if="isStaffRecorded(payment)" class="staff-recorded-flag"><i>✓</i> Dicatat petugas: {{ payment.dicatatOleh }}</span></td>
            <td class="align-right amount-col"><strong>{{ rupiah(totalFor(payment)) }}</strong><small v-if="fineFor(payment)">Termasuk denda {{ rupiah(fineFor(payment)) }}</small></td>
            <td class="history-actions"><a v-if="overdueReminderUrl(payment)" :href="overdueReminderUrl(payment)" target="_blank" rel="noopener noreferrer" class="overdue-reminder-link">Reminder</a><small v-else-if="payment.status === 'MENUNGGU' && overdueDays(payment) > 0" class="reminder-missing-phone">WhatsApp belum tersedia</small><button type="button" class="detail-link" @click="selectedId = String(payment.invoiceId || payment.id)">Detail <span aria-hidden="true">↗</span></button></td>
          </tr></tbody>
        </table>
      </div>
      <div v-else-if="filteredRows.length" class="history-card-list">
        <article v-for="payment in visibleRows" :key="payment.invoiceId || payment.id" class="history-card" :class="{ pending: payment.status === 'MENUNGGU', expired: payment.status === 'EXPIRED' }">
          <div class="history-card-main"><span class="history-card-mark">{{ (payment.pemohon || 'P').charAt(0).toLocaleUpperCase('id-ID') }}</span><div><span :class="['history-status', payment.status.toLowerCase()]"><i></i>{{ statusLabel(payment.status) }}</span><h3>{{ payment.nama || payment.pemohon || 'Pedagang tidak diketahui' }}</h3><p>{{ payment.pemohon || '—' }} · {{ payment.kode || 'Retribusi pasar' }}</p></div></div>
          <div class="history-card-facts"><span>{{ typeLabel(payment) }}<small>{{ periodLabel(payment) }}</small></span><span>{{ timestampLabel(payment) }}<small>{{ payment.id || payment.invoiceId }}</small><small v-if="isStaffRecorded(payment)" class="staff-recorded-flag"><i>✓</i> Petugas: {{ payment.dicatatOleh }}</small></span><strong>{{ rupiah(totalFor(payment)) }}<small v-if="fineFor(payment)">Denda {{ rupiah(fineFor(payment)) }}</small></strong></div>
          <div class="history-card-actions"><a v-if="overdueReminderUrl(payment)" :href="overdueReminderUrl(payment)" target="_blank" rel="noopener noreferrer" class="overdue-reminder-link">Kirim reminder</a><small v-else-if="payment.status === 'MENUNGGU' && overdueDays(payment) > 0" class="reminder-missing-phone">WhatsApp belum tersedia</small><button type="button" class="detail-link" @click="selectedId = String(payment.invoiceId || payment.id)">Lihat detail <span aria-hidden="true">→</span></button></div>
        </article>
      </div>
      <div v-else class="history-empty"><span aria-hidden="true">⌕</span><strong>{{ rows.length ? 'Tidak ada pembayaran yang cocok' : 'Belum ada data pembayaran' }}</strong><p>{{ rows.length ? 'Ubah atau hapus filter untuk melihat data lainnya.' : 'Tagihan baru dan transaksi selesai akan muncul di halaman ini.' }}</p><button v-if="rows.length" type="button" @click="clearFilters">Hapus filter</button></div>

      <footer v-if="filteredRows.length" class="history-pagination"><span>Menampilkan <b>{{ firstRow }}–{{ lastRow }}</b> dari <b>{{ filteredRows.length }}</b> pembayaran</span><div><button type="button" :disabled="page <= 1" @click="page--">← Sebelumnya</button><span>Halaman <b>{{ page }}</b> / {{ pageCount }}</span><button type="button" :disabled="page >= pageCount" @click="page++">Berikutnya →</button></div></footer>
    </section>

    <Teleport to="body"><div v-if="selectedPayment" class="payment-detail-backdrop" @click.self="selectedId = ''" @keydown.esc="selectedId = ''"><section class="payment-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="payment-detail-title">
      <header class="detail-dialog-header"><div><p class="detail-kicker">RINCIAN TRANSAKSI</p><h2 id="payment-detail-title">{{ typeLabel(selectedPayment) }}</h2><span class="detail-invoice">Invoice {{ selectedPayment.invoiceId || selectedPayment.id }}</span></div><button type="button" class="detail-close" aria-label="Tutup detail" @click="selectedId = ''">×</button></header>
      <div class="detail-hero">
        <div class="detail-identity"><span class="detail-avatar">{{ (selectedPayment.pemohon || 'P').charAt(0).toLocaleUpperCase('id-ID') }}</span><div><strong>{{ selectedPayment.nama || selectedPayment.pemohon || 'Pedagang tidak diketahui' }}</strong><span>{{ selectedPayment.pemohon || 'Nama pedagang belum tersedia' }} · {{ selectedPayment.kode || 'Retribusi pasar' }}</span></div></div>
        <div class="detail-total"><span>Total pembayaran</span><strong>{{ rupiah(totalFor(selectedPayment)) }}</strong><span :class="['history-status', selectedPayment.status.toLowerCase()]"><i></i>{{ statusLabel(selectedPayment.status) }}</span></div>
      </div>
      <div v-if="isStaffRecorded(selectedPayment)" class="detail-staff-banner"><span class="detail-staff-icon">✓</span><div><strong>Pembayaran dicatat oleh petugas</strong><p>{{ selectedPayment.dicatatOleh }} mencatat transaksi ini pada {{ recordedAtLabel(selectedPayment) }}.</p></div></div>
      <div class="detail-section-heading"><div><h3>Informasi pembayaran</h3><p>Rincian tagihan dan status transaksi</p></div></div>
      <dl class="payment-detail-grid"><div><dt>Jenis pembayaran</dt><dd>{{ typeLabel(selectedPayment) }}</dd></div><div><dt>Periode pembayaran</dt><dd>{{ periodLabel(selectedPayment) }}</dd></div><div><dt>Tanggal pembayaran / batas bayar</dt><dd>{{ timestampLabel(selectedPayment) }}</dd></div><div><dt>Metode pembayaran</dt><dd>{{ selectedPayment.metodePembayaran || 'Belum dibayar' }}</dd></div><div><dt>Nilai retribusi</dt><dd>{{ rupiah(selectedPayment.nominal || 0) }}</dd></div><div><dt>Denda{{ overdueDays(selectedPayment) ? ` · ${overdueDays(selectedPayment)} hari terlambat` : '' }}</dt><dd>{{ rupiah(fineFor(selectedPayment)) }}</dd></div><div v-if="selectedPayment.kodeVerifikasi"><dt>Kode verifikasi</dt><dd>+{{ selectedPayment.kodeVerifikasi }}</dd></div><div><dt>ID transaksi</dt><dd>{{ selectedPayment.id || selectedPayment.invoiceId }}</dd></div></dl>
      <div v-if="selectedPayment.rekeningTujuan" class="detail-bank"><span>Rekening tujuan</span><strong>{{ selectedPayment.rekeningTujuan.nama }} · {{ selectedPayment.rekeningTujuan.nomor }}</strong><small>Atas nama {{ selectedPayment.rekeningTujuan.atasNama }}</small></div>
      <figure v-if="selectedPayment.buktiPembayaran" class="payment-evidence"><figcaption><span>Bukti pembayaran</span><small>Dokumen yang diunggah saat pencatatan</small></figcaption><img :src="selectedPayment.buktiPembayaran" alt="Bukti pembayaran yang diunggah petugas"></figure>
      <section v-if="selectedPayment.status === 'SELESAI'" class="receipt-tools"><div><strong>Bukti pembayaran resmi</strong><p>Generate dokumen untuk arsip atau kirimkan detailnya melalui WhatsApp.</p></div><div class="receipt-tool-actions"><button type="button" @click="downloadReceiptImage(selectedPayment)">Unduh gambar</button><button type="button" @click="printReceiptPdf(selectedPayment)">Buat PDF</button><a v-if="receiptWhatsappUrl(selectedPayment)" :href="receiptWhatsappUrl(selectedPayment)" target="_blank" rel="noopener noreferrer">WhatsApp</a><small v-else>Nomor WhatsApp belum tersedia</small></div></section>
      <section v-if="overdueReminderUrl(selectedPayment) || (selectedPayment.status === 'MENUNGGU' && overdueDays(selectedPayment) > 0)" class="overdue-reminder-panel"><div><strong>Tagihan terlambat {{ overdueDays(selectedPayment) }} hari</strong><p>Total berjalan {{ rupiah(totalFor(selectedPayment)) }}, termasuk denda {{ rupiah(fineFor(selectedPayment)) }}.</p></div><a v-if="overdueReminderUrl(selectedPayment)" :href="overdueReminderUrl(selectedPayment)" target="_blank" rel="noopener noreferrer">Kirim reminder via WhatsApp</a><small v-else>Nomor WhatsApp pedagang belum tersedia.</small></section>
      <footer><button type="button" class="detail-close-action" @click="selectedId = ''">Tutup detail</button></footer>
    </section></div></Teleport>
  </main>
</template>

<style scoped>
.payment-history-page { --hist-ink:#26372c; --hist-muted:#778579; --hist-line:#e4e9e2; color:var(--hist-ink); }
.history-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; padding:8px 0 20px; border-bottom:1px solid var(--hist-line); }
.history-eyebrow { display:flex; align-items:center; gap:8px; margin-bottom:8px; color:#547658; font-size:10px; font-weight:750; letter-spacing:.12em; }
.history-eyebrow span { width:7px; height:7px; border-radius:50%; background:#5b875d; }
.history-heading h1 { font-size:clamp(27px,3vw,36px); letter-spacing:-.045em; }
.history-heading > div > p:last-child { margin-top:6px; color:var(--hist-muted); font-size:12px; }
.history-updated { display:flex; align-items:center; gap:7px; border:1px solid #dce8dc; border-radius:30px; padding:7px 10px; color:#5c765d; font-size:9px; white-space:nowrap; }
.history-updated i { width:6px; height:6px; border-radius:50%; background:#6a9b6d; }
.history-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; margin:17px 0; }
.metric { position:relative; display:grid; align-content:center; gap:5px; min-height:96px; overflow:hidden; border:1px solid var(--hist-line); border-radius:9px; padding:13px 15px; background:#fff; }
.metric > span { color:#7c897d; font-size:9px; }
.metric > strong { color:#354b38; font:700 21px/1.15 var(--f-d); letter-spacing:-.035em; font-variant-numeric:tabular-nums; }
.metric > small { color:#929d93; font-size:8px; }
.metric > i { position:absolute; top:12px; right:13px; display:grid; width:23px; height:23px; place-items:center; border-radius:7px; color:#527458; background:#eff5ed; font-size:12px; font-style:normal; }
.metric-paid { background:#f8fbf7; }
.metric-late > strong { color:#a4513d; }
.metric-late > i { color:#a4513d; background:#fbefea; }
.insight-grid { display:grid; grid-template-columns:minmax(0,1.4fr) minmax(270px,.8fr); gap:10px; margin-bottom:17px; }
.insight-panel { min-width:0; border:1px solid var(--hist-line); border-radius:10px; padding:15px 16px; background:#fff; }
.insight-panel > header { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }
.insight-panel h2 { font-size:14px; letter-spacing:-.025em; }
.insight-panel header p { margin-top:3px; color:#879287; font-size:9px; }
.chart-unit { color:#8a958b; font-size:8px; }
.bar-chart { display:flex; align-items:flex-end; justify-content:space-around; gap:10px; height:143px; margin-top:11px; border-bottom:1px solid #e8ede7; padding:0 8px; }
.bar-column { display:grid; flex:1; justify-items:center; align-content:end; height:100%; gap:5px; }
.bar-column > strong { overflow:hidden; max-width:100%; color:#6d7c6e; font-size:7px; font-weight:600; text-overflow:ellipsis; white-space:nowrap; }
.bar-track { display:flex; align-items:flex-end; justify-content:center; width:min(48px,70%); height:95px; border-radius:5px 5px 0 0; background:#f4f7f3; }
.bar-track i { display:block; width:100%; min-height:0; border-radius:5px 5px 0 0; background:#66896a; transition:height .3s ease; }
.bar-column small { color:#818d82; font-size:8px; }
.status-panel > header > strong { display:grid; width:28px; height:28px; place-items:center; border-radius:50%; color:#527458; background:#f0f5ee; font-size:10px; }
.status-stack { display:flex; gap:3px; height:13px; overflow:hidden; margin:20px 0 13px; border-radius:99px; background:#f1f3f0; }
.status-stack i { min-width:0; border-radius:99px; transition:width .2s; }
.stack-paid,.legend-paid { background:#63886a; }
.stack-pending,.legend-pending { background:#d2a956; }
.stack-expired,.legend-expired { background:#c57d69; }
.status-legend { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
.status-legend span { display:grid; grid-template-columns:8px 1fr; align-items:center; gap:4px; color:#7f8a80; font-size:8px; }
.status-legend span b { grid-column:2; color:#3e5041; font-size:11px; }
.status-legend i { grid-row:span 2; width:7px; height:7px; border-radius:50%; }
.status-callout { display:grid; grid-template-columns:1fr auto; align-items:center; gap:3px 10px; margin-top:13px; border-radius:7px; padding:9px 10px; background:#f5f8f3; }
.status-callout span { color:#7e8a7e; font-size:8px; }
.status-callout strong { color:#38533b; font:700 13px var(--f-d); }
.status-callout small { grid-column:1/-1; color:#97a096; font-size:7px; }
.history-workspace { overflow:hidden; border:1px solid var(--hist-line); border-radius:11px; background:#fff; }
.workspace-header { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:15px 17px 12px; }
.workspace-header h2 { font-size:16px; letter-spacing:-.03em; }
.workspace-header p { margin-top:3px; color:#879287; font-size:9px; }
.workspace-actions { display:flex; align-items:center; gap:6px; }
.export-button { display:inline-flex; align-items:center; gap:5px; min-height:28px; border:1px solid #dce7dc; border-radius:6px; padding:0 8px; color:#4d7653; background:#f7fbf6; font-size:8px; font-weight:750; }
.export-button span { font-size:12px; line-height:1; }
.export-button:hover { border-color:#afc9af; background:#edf6eb; }
.export-button:disabled { cursor:not-allowed; opacity:.45; }
.export-pdf { color:#8a5a4d; border-color:#eadbd5; background:#fffaf8; }
.export-pdf:hover { border-color:#d8b8ac; background:#fff3ef; }
.view-toggle { display:flex; gap:2px; border:1px solid #e1e7df; border-radius:7px; padding:2px; background:#f3f5f2; }
.view-toggle button { min-height:28px; border:0; border-radius:5px; padding:0 10px; color:#778478; background:transparent; font-size:9px; font-weight:650; }
.view-toggle button.active { color:#355e3c; background:#fff; box-shadow:0 1px 3px #26372d14; }
.history-filters { display:flex; align-items:flex-end; gap:8px; flex-wrap:wrap; border-block:1px solid #e9ede7; padding:11px 14px; background:#fbfcfa; }
.history-filters > label:not(.history-search) { display:grid; gap:4px; color:#829083; font-size:8px; font-weight:650; }
.history-filters select { min-width:139px; height:34px; border:1px solid #dfe6dc; border-radius:6px; padding:0 8px; color:#465749; background:#fff; font:inherit; font-size:9px; }
.history-search { display:flex; flex:1 1 230px; align-items:center; gap:8px; height:34px; border:1px solid #dfe6dc; border-radius:6px; padding:0 9px; color:#859185; background:#fff; }
.history-search span { font-size:18px; }
.history-search input { width:100%; min-width:0; border:0; outline:0; color:#3d4d40; background:transparent; font-size:9px; }
.history-table-scroll { overflow-x:auto; }
.history-table { width:100%; min-width:850px; border-collapse:collapse; text-align:left; }
.history-table th { border-bottom:1px solid #e6ebe4; padding:10px 12px; color:#859085; background:#fff; font-size:8px; font-weight:650; white-space:nowrap; }
.history-table td { border-bottom:1px solid #edf0eb; padding:10px 12px; color:#58685a; font-size:9px; vertical-align:middle; }
.history-table tbody tr:last-child td { border-bottom:0; }
.history-table tbody tr:hover { background:#fbfcfa; }
.history-table tbody tr.row-pending { background:#fffdf7; }
.history-table tbody tr.row-expired { background:#fffaf8; }
.table-person { display:flex; align-items:center; gap:8px; min-width:190px; }
.table-person > span,.history-card-mark { display:grid; width:31px; height:31px; flex:none; place-items:center; border:1px solid #dce8dc; border-radius:50%; color:#4c7651; background:#eef5ed; font-size:10px; font-weight:700; }
.table-person > div { display:grid; min-width:0; gap:3px; }
.table-person strong { overflow:hidden; color:#35483a; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.table-person small,.history-table td > small { color:#89948a; font-size:8px; }
.history-table td > strong { display:block; color:#4d5e50; font-size:9px; font-weight:650; }
.history-table td > small { display:block; margin-top:4px; }
.staff-recorded-flag { display:flex !important; align-items:center; gap:4px; margin-top:5px !important; color:#4b7653 !important; font-size:7px !important; font-weight:700; white-space:normal; }
.staff-recorded-flag i { display:inline-grid; width:12px; height:12px; place-items:center; border-radius:50%; color:#fff; background:#67916b; font-size:7px; font-style:normal; }
.history-status { display:inline-flex; align-items:center; gap:5px; color:#8b6b2d; font-size:8px; font-weight:650; white-space:nowrap; }
.history-status i { width:6px; height:6px; flex:none; border-radius:50%; background:currentColor; }
.history-status.selesai { color:#4d7954; }
.history-status.menunggu { color:#98752c; }
.history-status.expired { color:#a25744; }
.history-status small { margin-left:2px; color:#a25744; font-size:7px; }
.align-right { text-align:right !important; }
.amount-col strong { color:#304834 !important; font-variant-numeric:tabular-nums; }
.amount-col small { color:#a4513d !important; }
.detail-link { border:0; padding:4px 2px; color:#527858; background:transparent; font-size:8px; font-weight:700; white-space:nowrap; }
.detail-link:hover { color:#294d31; text-decoration:underline; }
.history-actions { display:grid; justify-items:end; gap:5px; }
.overdue-reminder-link { display:inline-flex; align-items:center; border:1px solid #e8c9bf; border-radius:5px; padding:5px 7px; color:#9b4e3d; background:#fff8f5; font-size:8px; font-weight:750; text-decoration:none; white-space:nowrap; }
.overdue-reminder-link:hover { border-color:#d9a99b; color:#7f3f32; background:#fff0eb; }
.history-actions .reminder-missing-phone { font-size:7px; text-align:right; }
.history-card-actions { display:grid; justify-items:end; gap:5px; }
.history-card-actions .reminder-missing-phone { font-size:7px; text-align:right; }
.history-card-list { display:grid; }
.history-card { display:grid; grid-template-columns:minmax(190px,.8fr) minmax(0,1.5fr) auto; align-items:center; gap:14px; border-bottom:1px solid #edf0eb; padding:12px 15px; }
.history-card:last-child { border-bottom:0; }
.history-card.pending { background:#fffdf7; }
.history-card.expired { background:#fffaf8; }
.history-card-main { display:flex; align-items:center; gap:9px; }
.history-card-main > div { display:grid; gap:3px; }
.history-card-main h3 { color:#35483a; font-size:10px; }
.history-card-main p { color:#89948a; font-size:8px; }
.history-card-facts { display:grid; grid-template-columns:1fr 1fr auto; align-items:center; gap:14px; color:#566758; font-size:9px; }
.history-card-facts > span { display:grid; gap:3px; }
.history-card-facts small { color:#8a958b; font-size:8px; }
.history-card-facts > strong { color:#304834; font:700 12px var(--f-d); text-align:right; white-space:nowrap; }
.history-empty { display:grid; justify-items:center; gap:6px; padding:34px 15px; color:#879287; text-align:center; }
.history-empty > span { display:grid; width:35px; height:35px; place-items:center; border-radius:10px; color:#648368; background:#f0f5ee; font-size:18px; }
.history-empty strong { color:#405342; font-size:12px; }
.history-empty p { font-size:9px; }
.history-empty button { margin-top:5px; border:0; color:#426d4c; background:transparent; font-size:9px; font-weight:700; }
.history-pagination { display:flex; align-items:center; justify-content:space-between; gap:10px; border-top:1px solid #edf0eb; padding:11px 15px; color:#859085; font-size:8px; }
.history-pagination b { color:#455848; }
.history-pagination > div { display:flex; align-items:center; gap:8px; }
.history-pagination button { min-height:29px; border:1px solid #e0e7df; border-radius:6px; padding:0 8px; color:#526453; background:#fff; font-size:8px; font-weight:600; }
.history-pagination button:disabled { cursor:default; opacity:.45; }
.payment-detail-backdrop { position:fixed; z-index:1000; inset:0; display:grid; place-items:center; overflow:auto; padding:20px; background:rgb(24 36 28 / 55%); }
.payment-detail-dialog { width:min(600px,100%); max-height:92vh; overflow:auto; border-radius:14px; padding:20px; background:#fff; box-shadow:0 24px 70px rgb(20 34 24 / 24%); }
.detail-dialog-header { display:flex; justify-content:space-between; gap:14px; padding-bottom:15px; }
.detail-kicker { color:#5f8564; font-size:8px; font-weight:750; letter-spacing:.12em; }
.detail-dialog-header h2 { margin-top:5px; color:#273b2c; font-size:20px; letter-spacing:-.04em; }
.detail-invoice { display:block; margin-top:5px; color:#879287; font-size:9px; }
.detail-close { width:32px; height:32px; border:1px solid #dfe6dc; border-radius:8px; color:#536454; background:#fff; font-size:20px; line-height:1; }
.detail-close:hover { color:#294d31; background:#f3f7f1; }
.detail-hero { display:flex; align-items:center; justify-content:space-between; gap:15px; border-radius:11px; padding:14px; background:#f4f8f2; }
.detail-identity { display:flex; align-items:center; gap:10px; min-width:0; }
.detail-avatar { display:grid; width:42px; height:42px; flex:none; place-items:center; border-radius:11px; color:#fff; background:#5a805e; font-size:15px; font-weight:750; }
.detail-identity > div { display:grid; min-width:0; gap:4px; }
.detail-identity strong { overflow:hidden; color:#304834; font-size:11px; text-overflow:ellipsis; white-space:nowrap; }
.detail-identity span { overflow:hidden; color:#7e8d80; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.detail-total { display:grid; flex:none; justify-items:end; gap:4px; }
.detail-total > span:first-child { color:#839084; font-size:8px; }
.detail-total > strong { color:#2f5235; font:700 20px/1 var(--f-d); letter-spacing:-.04em; }
.detail-total .history-status { margin-top:2px; }
.detail-staff-banner { display:flex; align-items:center; gap:9px; margin-top:12px; border:1px solid #cfe2cf; border-radius:9px; padding:10px 11px; background:#f1f8f0; }
.detail-staff-icon { display:grid; width:23px; height:23px; flex:none; place-items:center; border-radius:50%; color:#fff; background:#628c67; font-size:11px; font-weight:800; }
.detail-staff-banner div { display:grid; gap:3px; }
.detail-staff-banner strong { color:#3e6745; font-size:9px; }
.detail-staff-banner p { color:#769078; font-size:8px; line-height:1.35; }
.detail-section-heading { display:flex; align-items:end; justify-content:space-between; margin:17px 0 8px; }
.detail-section-heading h3 { color:#3b5040; font-size:12px; }
.detail-section-heading p { margin-top:3px; color:#89958b; font-size:8px; }
.payment-detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:13px; border-radius:9px; padding:14px; background:#f6f8f5; }
.payment-detail-grid > div { display:grid; gap:4px; min-width:0; }
.payment-detail-grid dt { color:#859085; font-size:8px; }
.payment-detail-grid dd { overflow-wrap:anywhere; color:#445747; font-size:10px; font-weight:650; }
.payment-detail-grid dd:has(.detail-staff-flag) { display:grid; gap:4px; }
.payment-detail-grid dd small { color:#89948a; font-size:8px; font-weight:500; }
.detail-staff-flag { display:inline-flex; align-items:center; width:max-content; gap:4px; border-radius:4px; padding:3px 5px; color:#416c49; background:#e5f1e4; font-size:8px; font-weight:750; }
.detail-bank { display:grid; gap:4px; margin-top:12px; border-radius:8px; padding:11px; background:#f2f6ef; }
.detail-bank span,.detail-bank small { color:#7c897d; font-size:8px; }
.detail-bank strong { color:#3e5541; font-size:10px; }
.payment-evidence { display:grid; gap:6px; margin-top:13px; }
.payment-evidence figcaption { display:grid; gap:3px; color:#607261; font-size:9px; font-weight:700; }
.payment-evidence figcaption small { color:#8a958b; font-size:8px; font-weight:500; }
.payment-evidence img { max-width:100%; max-height:280px; justify-self:start; border-radius:7px; object-fit:contain; }
.receipt-tools { display:grid; gap:9px; margin-top:14px; border:1px solid #dce8da; border-radius:9px; padding:11px; background:#f6faf5; }
.receipt-tools > div:first-child { display:grid; gap:3px; }
.receipt-tools strong { color:#3e6145; font-size:10px; }
.receipt-tools p { color:#829083; font-size:8px; line-height:1.4; }
.receipt-tool-actions { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.receipt-tool-actions button,.receipt-tool-actions a { border:0; border-radius:5px; padding:7px 9px; color:#fff; background:#628a68; font-size:8px; font-weight:750; text-decoration:none; cursor:pointer; }
.receipt-tool-actions button:nth-child(2) { background:#a46454; }
.receipt-tool-actions a { background:#27834d; }
.receipt-tool-actions button:hover,.receipt-tool-actions a:hover { filter:brightness(.92); }
.receipt-tool-actions small { color:#a17b32; font-size:8px; }
.overdue-reminder-panel { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:12px; border:1px solid #efd8d0; border-radius:9px; padding:11px; background:#fff8f5; }
.overdue-reminder-panel div { display:grid; gap:3px; }
.overdue-reminder-panel strong { color:#924a3a; font-size:10px; }
.overdue-reminder-panel p { color:#9b7a70; font-size:8px; }
.overdue-reminder-panel a { border-radius:5px; padding:7px 9px; color:#fff; background:#a85c49; font-size:8px; font-weight:750; text-decoration:none; white-space:nowrap; }
.overdue-reminder-panel a:hover { background:#884634; }
.overdue-reminder-panel small { color:#a17b32; font-size:8px; }
.payment-detail-dialog > footer { display:flex; justify-content:flex-end; margin-top:15px; }
.detail-close-action { min-height:34px; border:1px solid #dfe6dc; border-radius:7px; padding:0 14px; color:#526453; background:#fff; font-size:9px; font-weight:650; }
.detail-close-action:hover { border-color:#b9cfb8; color:#315638; background:#f4f8f2; }
button:focus-visible,select:focus-visible,input:focus-visible { outline:3px solid #9abb98; outline-offset:2px; }
@media (max-width:900px) { .history-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } .insight-grid { grid-template-columns:minmax(0,1.15fr) minmax(240px,.85fr); } }
@media (max-width:680px) {
  .history-heading { align-items:flex-start; flex-direction:column; }
  .history-metrics { gap:7px; }
  .metric { min-height:85px; padding:11px; }
  .metric > strong { font-size:17px; }
  .insight-grid { grid-template-columns:minmax(0,1fr); }
  .workspace-header { align-items:flex-start; flex-direction:column; }
  .workspace-actions { flex-wrap:wrap; width:100%; }
  .workspace-actions .view-toggle { margin-left:auto; }
  .history-filters { align-items:stretch; }
  .history-search { flex-basis:100%; }
  .history-filters > label:not(.history-search) { flex:1; min-width:calc(50% - 5px); }
  .history-filters select { width:100%; min-width:0; }
  .history-card { grid-template-columns:minmax(0,1fr) auto; gap:10px; }
  .history-card-facts { grid-column:1/-1; grid-row:2; grid-template-columns:1fr 1fr; border-top:1px solid #edf0eb; padding-top:9px; }
  .history-card-facts > strong { grid-column:1/-1; text-align:left; }
  .history-card > .detail-link { grid-column:2; grid-row:1; }
  .history-pagination { align-items:flex-start; flex-direction:column; }
  .history-pagination > div { width:100%; justify-content:space-between; }
  .payment-detail-backdrop { align-items:end; padding:0; }
  .payment-detail-dialog { width:100%; max-height:94vh; border-radius:15px 15px 0 0; padding:16px; }
  .detail-hero { align-items:flex-start; flex-direction:column; }
  .detail-total { justify-items:start; width:100%; padding-top:9px; border-top:1px solid #dfeade; }
  .detail-total .history-status { align-self:start; }
}
@media (max-width:420px) {
  .history-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .metric > span { max-width:calc(100% - 20px); line-height:1.35; }
  .bar-chart { gap:5px; padding:0; }
  .bar-column > strong { font-size:6px; }
  .status-legend { gap:4px; }
  .status-legend span { font-size:7px; }
  .payment-detail-grid { gap:10px; padding:11px; }
}
</style>
