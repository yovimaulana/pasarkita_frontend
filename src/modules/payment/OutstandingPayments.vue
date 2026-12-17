<script setup>
import { computed, onActivated, onMounted, onUnmounted, ref, watch } from 'vue'
import { db, expirePendingInvoices } from '@/services/store'
import { rupiah } from '@/services/mock'
import { paymentFine, paymentLateDays, paymentTotal, paymentWindow } from '@/services/paymentRules'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import { themePreset } from '@/composables/useTheme'

const { user } = useAuth()

const clock = ref(Date.now())
const query = ref('')
const typeFilter = ref('SEMUA')
const urgencyFilter = ref('SEMUA')
const page = ref(1)
const selectedCode = ref('')
const pageSize = 10
const offlineInvoiceId = ref('')
const offlinePaymentDate = ref('')
const offlineMethod = ref('QR_STATIS')
const offlineBankId = ref('')
const offlineUniqueCode = ref(0)
const offlineProof = ref('')
const offlineProofName = ref('')
const offlineProofInput = ref(null)
const lastRecordedPayment = ref(null)
const invoiceRevision = ref(0)
const confirmationOpen = ref(false)
const offlineQueueOpen = ref(false)
const offlineSyncing = ref(false)
const offlineQueue = ref([
  { id: 'OFF-261117-01', invoiceId: 'INV-DEMO-OFFLINE', pemohon: 'Contoh catatan offline (simulasi)', total: 0, createdAt: new Date().toISOString() }
])
const offlineBanks = [
  { id: 'BRI', nama: 'Bank BRI', nomor: '0000-01-000000-00-0', atasNama: 'UPT Pasar Kita' },
  { id: 'BNI', nama: 'Bank BNI', nomor: '0000-0000-0000-000', atasNama: 'UPT Pasar Kita' },
  { id: 'BCA', nama: 'Bank BCA', nomor: '000-000-0000', atasNama: 'UPT Pasar Kita' }
]
let timer

const outstanding = computed(() => {
  invoiceRevision.value
  return db.retribusiTagihan
  .filter(invoice => invoice.status === 'MENUNGGU')
  .slice()
  .sort((a, b) => {
    const aDue = a.batasPembayaran ? new Date(a.batasPembayaran).getTime() : Number.MAX_SAFE_INTEGER
    const bDue = b.batasPembayaran ? new Date(b.batasPembayaran).getTime() : Number.MAX_SAFE_INTEGER
    return aDue - bDue
  })
})
const overdueCount = computed(() => outstanding.value.filter(invoice => paymentLateDays(invoice, clock.value) > 0).length)
const outstandingTotal = computed(() => outstanding.value.reduce((sum, invoice) => sum + paymentTotal(invoice, clock.value), 0))
const overdueFineTotal = computed(() => outstanding.value.reduce((sum, invoice) => sum + paymentFine(invoice, clock.value), 0))
const filteredInvoices = computed(() => {
  const term = query.value.trim().toLocaleLowerCase('id-ID')
  return outstanding.value.filter(invoice => {
    const isService = invoice.tipe === 'layanan'
    const late = paymentLateDays(invoice, clock.value) > 0
    const matchesType = typeFilter.value === 'SEMUA'
      || (typeFilter.value === 'LAYANAN' ? isService : ['baru', 'perpanjang'].includes(invoice.tipe))
    const matchesUrgency = urgencyFilter.value === 'SEMUA'
      || (urgencyFilter.value === 'TERLAMBAT' ? late : !late)
    const searchText = [invoice.pemohon, invoice.nama, invoice.kode, invoice.id, invoice.jenis, invoice.periode].join(' ').toLocaleLowerCase('id-ID')
    return matchesType && matchesUrgency && (!term || searchText.includes(term))
  })
})
const pendingStalls = computed(() => {
  const groups = new Map()
  filteredInvoices.value.forEach(invoice => {
    const code = invoice.kode || 'Retribusi pasar'
    if (!groups.has(code)) groups.set(code, [])
    groups.get(code).push(invoice)
  })
  return [...groups].map(([kode, invoices]) => {
    const stall = db.lapak.find(item => item.kode === kode)
    const owners = [...new Set(invoices.map(invoice => invoice.pemohon).filter(Boolean))]
    const businessNames = [...new Set(invoices.map(invoice => invoice.nama).filter(Boolean))]
    return {
      kode, stall, invoices, owners,
      nama: businessNames[0] || stall?.nama || 'Lapak pasar',
      lokasi: stall?.lokasi || invoices[0]?.lokasi || 'Lokasi belum tercatat',
      total: invoices.reduce((sum, invoice) => sum + paymentTotal(invoice, clock.value), 0),
      overdueCount: invoices.filter(invoice => paymentLateDays(invoice, clock.value) > 0).length
    }
  }).sort((a, b) => {
    const aDue = Math.min(...a.invoices.map(invoice => new Date(invoice.batasPembayaran || 0).getTime()))
    const bDue = Math.min(...b.invoices.map(invoice => new Date(invoice.batasPembayaran || 0).getTime()))
    return aDue - bDue
  })
})
const mapStalls = computed(() => {
  const codes = new Set(pendingStalls.value.map(item => item.kode))
  return db.lapak.map(stall => ({ ...stall, isPaymentPending: codes.has(stall.kode) }))
})
const mapSelection = computed(() => mapStalls.value.find(stall => stall.kode === selectedCode.value) || null)
const isPaymentStall = stall => pendingStalls.value.some(item => item.kode === stall.kode)
const selectedStall = computed(() => pendingStalls.value.find(item => item.kode === selectedCode.value) || null)
const pageCount = computed(() => Math.max(1, Math.ceil(pendingStalls.value.length / pageSize)))
const pagedStalls = computed(() => pendingStalls.value.slice((page.value - 1) * pageSize, page.value * pageSize))
const rangeStart = computed(() => pendingStalls.value.length ? (page.value - 1) * pageSize + 1 : 0)
const rangeEnd = computed(() => Math.min(page.value * pageSize, pendingStalls.value.length))
const selectStall = stall => {
  if (isPaymentStall(stall)) selectedCode.value = stall.kode
}
watch([query, typeFilter, urgencyFilter], () => { page.value = 1; selectedCode.value = '' })
watch(pageCount, count => { if (page.value > count) page.value = count })
watch(() => db.retribusiTagihan.length, () => { invoiceRevision.value += 1 })

const paymentKind = invoice => invoice.tipe === 'layanan' ? 'Retribusi layanan' : 'Retribusi sewa lapak'
const formatDate = date => date ? new Date(date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'
const lateDays = invoice => paymentLateDays(invoice, clock.value)
const fine = invoice => paymentFine(invoice, clock.value)
const total = invoice => paymentTotal(invoice, clock.value)
const period = invoice => invoice.tipe === 'layanan' ? paymentWindow(invoice) : invoice.periode || '6 bulan'
const dueLabel = invoice => lateDays(invoice) ? 'Terlambat ' + lateDays(invoice) + ' hari' : 'Jatuh tempo ' + formatDate(invoice.batasPembayaran)
const normalizePhone = phone => {
  const digits = String(phone || '').replace(/\D/g, '')
  return digits ? (digits.startsWith('0') ? `62${digits.slice(1)}` : digits) : ''
}
const invoicePhone = invoice => normalizePhone(db.registrasi.find(registration => registration.nama === invoice?.pemohon)?.wa)
const overdueReminderUrl = invoice => {
  if (!invoice || lateDays(invoice) <= 0) return ''
  const phone = invoicePhone(invoice)
  if (!phone) return ''
  const message = [
    '*REMINDER PEMBAYARAN PASARKITA*',
    '',
    `Halo ${invoice.pemohon || 'Bapak/Ibu'},`,
    `Tagihan ${paymentKind(invoice)} dengan invoice ${invoice.id} telah terlambat ${lateDays(invoice)} hari.`,
    `Batas pembayaran: ${formatDate(invoice.batasPembayaran)}`,
    `Total tagihan saat ini: ${rupiah(total(invoice))} (termasuk denda ${rupiah(fine(invoice))}).`,
    '',
    'Mohon segera melakukan pembayaran agar tagihan tidak semakin bertambah atau menjadi kedaluwarsa.',
    'Jika sudah membayar, abaikan pesan ini atau kirimkan bukti pembayaran kepada petugas UPT PasarKita.'
  ].join('\n')
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}
const offlineInvoice = computed(() => db.retribusiTagihan.find(invoice => invoice.id === offlineInvoiceId.value && invoice.status === 'MENUNGGU') || null)
const offlinePaymentTimestamp = computed(() => {
  if (!offlinePaymentDate.value) return clock.value
  const [year, month, day] = offlinePaymentDate.value.split('-').map(Number)
  return new Date(year, month - 1, day, 12).getTime()
})
const offlineFine = computed(() => offlineInvoice.value ? paymentFine(offlineInvoice.value, offlinePaymentTimestamp.value) : 0)
const offlineBaseTotal = computed(() => offlineInvoice.value ? (offlineInvoice.value.nominal || 0) : 0)
const offlineSubtotal = computed(() => offlineBaseTotal.value + offlineFine.value)
const offlineUniqueContribution = computed(() => ['QR_STATIS', 'TRANSFER'].includes(offlineMethod.value) ? offlineUniqueCode.value : 0)
const offlineAmount = computed(() => offlineSubtotal.value + offlineUniqueContribution.value)
const selectedOfflineBank = computed(() => offlineBanks.find(bank => bank.id === offlineBankId.value) || offlineBanks[0])
const offlineQrCells = computed(() => {
  const seed = [...(offlineInvoiceId.value + offlineAmount.value)].reduce((sum, char) => sum * 31 + char.charCodeAt(0), 7)
  let state = seed
  return Array.from({ length: 441 }, (_, index) => {
    const x = index % 21, y = Math.floor(index / 21)
    const finder = (left, top) => x >= left && x < left + 7 && y >= top && y < top + 7 && (x === left || x === left + 6 || y === top || y === top + 6 || (x >= left + 2 && x <= left + 4 && y >= top + 2 && y <= top + 4))
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) return true
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state % 3 === 0
  })
})
const todayKey = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const addMonths = (dateKey, months) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  const result = new Date(year, month - 1 + months, 1)
  result.setDate(Math.min(day, new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate()))
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, '0')}-${String(result.getDate()).padStart(2, '0')}`
}
const dateKey = date => {
  const value = new Date(date)
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}
const openOfflineForm = invoice => {
  offlineInvoiceId.value = invoice.id
  offlinePaymentDate.value = todayKey()
  offlineMethod.value = 'QR_STATIS'
  offlineBankId.value = offlineBanks[0].id
  offlineProof.value = ''
  offlineProofName.value = ''
  offlineUniqueCode.value = 100 + [...invoice.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 900
}
const closeOfflineForm = () => {
  offlineInvoiceId.value = ''
  offlineProof.value = ''
  offlineProofName.value = ''
}
const readOfflineProof = event => {
  const file = event.target.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    toast('Pilih file foto dengan format gambar.', 'err')
    event.target.value = ''
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    toast('Ukuran foto maksimal 5 MB.', 'err')
    event.target.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => { offlineProof.value = reader.result; offlineProofName.value = file.name }
  reader.onerror = () => toast('Foto gagal dibaca. Silakan pilih ulang.', 'err')
  reader.readAsDataURL(file)
}
const recordOfflineTransaction = invoice => {
  const existing = db.riwayatPembayaran.find(item => item.invoiceId === invoice.id)
  const transaction = {
    id: existing?.id || `TX-${Date.now()}`, invoiceId: invoice.id,
    pengajuanId: invoice.pengajuanId, kode: invoice.kode, nama: invoice.nama,
    pemohon: invoice.pemohon, tipe: invoice.tipe, jenis: invoice.jenis,
    nominal: invoice.nominal, denda: invoice.denda || 0, total: invoice.totalDibayar,
    barang: [...(invoice.barang || [])], status: 'SELESAI', metodePembayaran: invoice.metodePembayaran,
    metodePembayaranOffline: invoice.metodePembayaranOffline, kodeVerifikasi: invoice.kodeVerifikasi,
    buktiPembayaran: invoice.buktiPembayaran, dicatatOleh: invoice.dicatatOleh,
    sumberPencatatan: invoice.sumberPencatatan || 'PETUGAS',
    dicatatPada: invoice.dicatatPada,
    rekeningTujuan: invoice.rekeningTujuan || null, dibuatPada: invoice.dibuatPada,
    dibayarPada: invoice.dibayarPada, tanggal: invoice.dibayarPada
  }
  if (existing) Object.assign(existing, transaction)
  else db.riwayatPembayaran.unshift(transaction)
}
const saveOfflinePayment = () => {
  const invoice = offlineInvoice.value
  if (!invoice) return
  if (!offlinePaymentDate.value || !offlineProof.value) {
    toast('Tanggal pembayaran dan foto bukti wajib diisi.', 'err')
    return
  }
  if (offlineMethod.value === 'TRANSFER' && !offlineBankId.value) {
    toast('Pilih rekening tujuan transfer.', 'err')
    return
  }
  const paidAt = new Date(offlinePaymentTimestamp.value).toISOString()
  const paidDay = dateKey(paidAt)
  const methodNames = { QR_STATIS: 'QR Statis', TRANSFER: 'Transfer Rekening', CASH: 'Bayar Cash' }
  invoice.denda = offlineFine.value
  invoice.status = 'SELESAI'
  invoice.dibayarPada = paidAt
  invoice.dicatatPada = new Date().toISOString()
  invoice.dicatatOleh = user.value?.nama || 'Petugas Lapangan'
  invoice.sumberPencatatan = 'PETUGAS'
  invoice.metodePembayaran = methodNames[offlineMethod.value]
  invoice.metodePembayaranOffline = offlineMethod.value
  invoice.kodeVerifikasi = ['QR_STATIS', 'TRANSFER'].includes(offlineMethod.value) ? String(offlineUniqueCode.value) : null
  invoice.totalDibayar = offlineAmount.value
  invoice.buktiPembayaran = offlineProof.value
  if (offlineMethod.value === 'TRANSFER') invoice.rekeningTujuan = { ...selectedOfflineBank.value }
  const application = db.pengajuan.find(item => item.id === invoice.pengajuanId)
  if (application) { application.status = 'SELESAI'; application.dibayarPada = paidAt }
  if (invoice.tipe === 'baru') {
    const stall = db.lapak.find(item => item.kode === invoice.kode)
    if (stall) {
      stall.status = 'BOOKED'; stall.claimed = false
      delete stall.reservedByApplicationId
      stall.nama = invoice.nama
      stall.barang = [...(invoice.barang || [])]
      if (!db.milik.some(item => item.kode === invoice.kode)) db.milik.push({
        id: Date.now(), kode: invoice.kode, nama: invoice.nama, barang: [...(invoice.barang || [])],
        mulai: paidDay, akhir: addMonths(paidDay, 6), harga: invoice.nominal, pemilik: invoice.pemohon
      })
    }
  } else if (invoice.tipe === 'perpanjang') {
    const ownedStall = db.milik.find(item => item.kode === invoice.kode)
    if (ownedStall) {
      const base = invoice.tanggalPerpanjangan || (ownedStall.akhir > paidDay ? ownedStall.akhir : paidDay)
      ownedStall.akhir = addMonths(base, 6)
      ownedStall.barang = [...(invoice.barang || ownedStall.barang)]
    }
  }
  recordOfflineTransaction(invoice)
  lastRecordedPayment.value = {
    invoiceId: invoice.id,
    kode: invoice.kode,
    pemohon: invoice.pemohon,
    jenis: invoice.jenis,
    metodePembayaran: invoice.metodePembayaran,
    totalDibayar: invoice.totalDibayar,
    dibayarPada: invoice.dibayarPada,
    dicatatOleh: invoice.dicatatOleh,
    dicatatPada: invoice.dicatatPada,
    phone: db.registrasi.find(registration => registration.nama === invoice.pemohon)?.wa || ''
  }
  closeOfflineForm()
  toast('Pembayaran offline berhasil dicatat beserta bukti dan petugas pencatat.')
}
const requestSaveOfflinePayment = () => {
  if (!offlineInvoice.value || !offlineProof.value) return
  confirmationOpen.value = true
}
const confirmSaveOfflinePayment = () => {
  confirmationOpen.value = false
  saveOfflinePayment()
}
const cancelSaveOfflinePayment = () => {
  confirmationOpen.value = false
}
const receiptMessage = computed(() => {
  const payment = lastRecordedPayment.value
  if (!payment) return ''
  return [
    '*BUKTI PEMBAYARAN PASARKITA*',
    '',
    `Invoice: ${payment.invoiceId}`,
    `Pedagang: ${payment.pemohon || '—'}`,
    `Lapak: ${payment.kode || 'Retribusi pasar'}`,
    `Jenis: ${payment.jenis || 'Pembayaran retribusi'}`,
    `Metode: ${payment.metodePembayaran || 'Pembayaran offline'}`,
    `Total dibayar: ${rupiah(payment.totalDibayar || 0)}`,
    `Tanggal pembayaran: ${formatDate(payment.dibayarPada)}`,
    `Dicatat oleh: ${payment.dicatatOleh}`,
    `Waktu pencatatan: ${formatDate(payment.dicatatPada)}`,
    '',
    'Pembayaran telah berhasil dicatat oleh petugas UPT PasarKita.'
  ].join('\n')
})
const whatsappReceiptUrl = computed(() => {
  const payment = lastRecordedPayment.value
  const phone = normalizePhone(payment?.phone)
  return phone && receiptMessage.value ? `https://wa.me/${phone}?text=${encodeURIComponent(receiptMessage.value)}` : ''
})
const receiptSvg = payment => `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620"><rect width="900" height="620" fill="#f4f8f2"/><rect x="45" y="40" width="810" height="540" rx="22" fill="#fff" stroke="#d8e6d6" stroke-width="2"/><text x="85" y="105" fill="#5c8960" font-family="Arial" font-size="20" font-weight="700">PASARKITA · BUKTI PEMBAYARAN</text><text x="85" y="145" fill="#304834" font-family="Arial" font-size="32" font-weight="700">Pembayaran berhasil</text><text x="85" y="180" fill="#829083" font-family="Arial" font-size="17">Invoice ${payment.invoiceId}</text><line x1="85" y1="215" x2="815" y2="215" stroke="#e4ede2" stroke-width="2"/><text x="85" y="260" fill="#8a958b" font-family="Arial" font-size="15">Pedagang</text><text x="350" y="260" fill="#405342" font-family="Arial" font-size="17" font-weight="700">${payment.pemohon || '—'}</text><text x="85" y="300" fill="#8a958b" font-family="Arial" font-size="15">Lapak</text><text x="350" y="300" fill="#405342" font-family="Arial" font-size="17" font-weight="700">${payment.kode || 'Retribusi pasar'}</text><text x="85" y="340" fill="#8a958b" font-family="Arial" font-size="15">Total dibayar</text><text x="350" y="340" fill="#2f5235" font-family="Arial" font-size="22" font-weight="700">${rupiah(payment.totalDibayar || 0)}</text><text x="85" y="380" fill="#8a958b" font-family="Arial" font-size="15">Metode</text><text x="350" y="380" fill="#405342" font-family="Arial" font-size="17">${payment.metodePembayaran || 'Pembayaran offline'}</text><text x="85" y="420" fill="#8a958b" font-family="Arial" font-size="15">Dicatat oleh</text><text x="350" y="420" fill="#405342" font-family="Arial" font-size="17">${payment.dicatatOleh}</text><text x="85" y="460" fill="#8a958b" font-family="Arial" font-size="15">Tanggal</text><text x="350" y="460" fill="#405342" font-family="Arial" font-size="17">${formatDate(payment.dibayarPada)}</text><text x="85" y="530" fill="#9aa69b" font-family="Arial" font-size="13">Dokumen ini dibuat oleh sistem PasarKita.</text></svg>`
const downloadReceiptImage = () => {
  if (!lastRecordedPayment.value) return
  const blob = new Blob([receiptSvg(lastRecordedPayment.value)], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `bukti-pembayaran-${lastRecordedPayment.value.invoiceId}.svg`
  link.click()
  URL.revokeObjectURL(url)
}
const printReceiptPdf = () => {
  if (!lastRecordedPayment.value) return
  const html = `<html><head><title>Bukti Pembayaran ${lastRecordedPayment.value.invoiceId}</title><style>@page{size:A4;margin:12mm}body{margin:0}img{width:100%;margin-top:20px}</style></head><body><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(receiptSvg(lastRecordedPayment.value))}"><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250))<\/script></body></html>`
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
const syncOfflineQueue = () => {
  if (!offlineQueue.value.length || offlineSyncing.value) return
  offlineSyncing.value = true
  window.setTimeout(() => {
    offlineQueue.value = []
    offlineSyncing.value = false
    offlineQueueOpen.value = false
    toast('Catatan offline berhasil disinkronkan.')
  }, 650)
}
const clearFilters = () => {
  query.value = ''
  typeFilter.value = 'SEMUA'
  urgencyFilter.value = 'SEMUA'
  selectedCode.value = ''
}

const refreshInvoices = () => {
  expirePendingInvoices()
  invoiceRevision.value += 1
}
onMounted(() => {
  refreshInvoices()
  timer = setInterval(() => {
    clock.value = Date.now()
    expirePendingInvoices(clock.value)
    invoiceRevision.value += 1
  }, 60_000)
})
onUnmounted(() => clearInterval(timer))
onActivated(refreshInvoices)
</script>

<template>
  <main class="outstanding-page">
    <header class="page-heading">
      <div><p class="eyebrow"><span></span> RETRIBUSI PASAR</p><h1>Menunggu pembayaran</h1><p class="heading-copy">Pantau tagihan pedagang, periode pembayaran, dan tunggakan yang perlu ditindaklanjuti.</p></div>
      <div class="live-indicator"><i></i> Data tagihan aktif</div>
    </header>

    <section class="summary-strip" aria-label="Ringkasan tagihan pedagang">
      <div class="summary-item"><span>Total tagihan aktif</span><strong>{{ outstanding.length }}</strong><small>Menunggu pembayaran pedagang</small></div>
      <div class="summary-item"><span>Tagihan terlambat</span><strong class="summary-overdue">{{ overdueCount }}</strong><small>Perlu perhatian</small></div>
      <div class="summary-item"><span>Total yang perlu dibayar</span><strong>{{ rupiah(outstandingTotal) }}</strong><small>Termasuk denda berjalan</small></div>
      <div class="summary-item fine-summary"><span>Akumulasi denda</span><strong>{{ rupiah(overdueFineTotal) }}</strong><small>Retribusi layanan tertunggak</small></div>
    </section>
    <div v-if="lastRecordedPayment" class="recorded-payment-notice" role="status">
      <span class="recorded-payment-icon" aria-hidden="true">✓</span>
      <div><strong>Pembayaran berhasil dicatat oleh petugas</strong><p>Invoice {{ lastRecordedPayment.invoiceId }} · {{ lastRecordedPayment.pemohon || 'Pedagang' }} · Lapak {{ lastRecordedPayment.kode || 'Retribusi pasar' }}</p><small>Total {{ rupiah(lastRecordedPayment.totalDibayar) }} · Dicatat oleh <b>{{ lastRecordedPayment.dicatatOleh }}</b> pada {{ formatDate(lastRecordedPayment.dicatatPada) }}.</small><div class="receipt-actions"><button type="button" class="receipt-image-button" @click="downloadReceiptImage">Unduh gambar</button><button type="button" class="receipt-pdf-button" @click="printReceiptPdf">Buat PDF</button><a v-if="whatsappReceiptUrl" class="whatsapp-receipt-button" :href="whatsappReceiptUrl" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">◉</span> WhatsApp</a></div><small v-if="!whatsappReceiptUrl" class="receipt-missing-phone">Nomor WhatsApp pedagang belum tersedia.</small></div>
      <button type="button" aria-label="Tutup notifikasi pencatatan pembayaran" @click="lastRecordedPayment = null">×</button>
    </div>
    <section class="offline-sync-panel" aria-label="Status sinkronisasi catatan offline">
      <div class="offline-sync-summary">
        <span class="offline-sync-icon" aria-hidden="true">↕</span>
        <div><strong>Catatan offline & sinkronisasi</strong><p>{{ offlineQueue.length ? `${offlineQueue.length} catatan tersimpan di perangkat dan menunggu koneksi.` : 'Semua catatan offline sudah tersinkronkan.' }}</p></div>
        <span class="connection-badge"><i></i>{{ offlineQueue.length ? 'Menunggu sync' : 'Tersinkron' }}</span>
        <button type="button" class="offline-sync-toggle" @click="offlineQueueOpen = !offlineQueueOpen">{{ offlineQueueOpen ? 'Sembunyikan' : 'Lihat antrean' }}</button>
      </div>
      <div v-if="offlineQueueOpen" class="offline-sync-detail">
        <div v-if="offlineQueue.length" class="offline-queue-item">
          <span class="offline-queue-state">SIMULASI</span>
          <div><strong>{{ offlineQueue[0].id }}</strong><small>{{ offlineQueue[0].pemohon }} · dibuat {{ formatDate(offlineQueue[0].createdAt) }}</small></div>
          <span class="offline-queue-waiting">Menunggu koneksi</span>
        </div>
        <p v-else class="offline-sync-empty">Tidak ada catatan yang menunggu sinkronisasi.</p>
        <button v-if="offlineQueue.length" type="button" class="offline-sync-action" :disabled="offlineSyncing" @click="syncOfflineQueue">{{ offlineSyncing ? 'Menyinkronkan…' : 'Sinkronkan sekarang' }} <span aria-hidden="true">→</span></button>
      </div>
    </section>
    <section class="queue-panel" aria-label="Daftar tagihan menunggu pembayaran">
      <header class="queue-heading"><div><h2>Lapak menunggu pembayaran</h2><p>Pilih lapak di peta atau daftar untuk melihat seluruh tagihannya.</p></div><span class="queue-count">{{ pendingStalls.length }} lapak</span></header>
      <div class="queue-toolbar">
        <label class="search-field"><span aria-hidden="true">⌕</span><input v-model="query" type="search" placeholder="Cari pedagang, lapak, atau nomor tagihan" aria-label="Cari tagihan"></label>
        <label class="select-filter"><span>Jenis pembayaran</span><select v-model="typeFilter"><option value="SEMUA">Semua jenis</option><option value="LAYANAN">Retribusi layanan</option><option value="SEWA">Retribusi sewa lapak</option></select></label>
        <label class="select-filter"><span>Status tenggat</span><select v-model="urgencyFilter"><option value="SEMUA">Semua tagihan</option><option value="TERLAMBAT">Terlambat</option><option value="AMAN">Belum terlambat</option></select></label>
      </div>

      <div v-if="pendingStalls.length" class="results-caption"><span>{{ pendingStalls.length }} lapak dengan tagihan tertunda</span><small>Denah menyorot lapak yang memiliki invoice belum dibayar</small></div>

      <div v-if="pendingStalls.length" class="map-list-layout">
        <section class="map-panel" aria-label="Denah pasar dengan lapak menunggu pembayaran">
          <header class="map-panel-heading"><div><h3>Denah pasar</h3><p>{{ pendingStalls.length }} lapak perlu pembayaran</p></div><span class="map-state"><i></i> Tagihan tertunda</span></header>
          <StallMap :stalls="mapStalls" :selected="mapSelection" :filter="isPaymentStall" :dark-theme="themePreset === 'emerald-dark'" legend-mode="payments" @select="selectStall" />
          <p class="map-instruction"><span aria-hidden="true">↖</span> Pilih penanda berwarna atau lapak pada daftar untuk melihat invoice.</p>
        </section>
        <aside class="stall-list-panel" aria-label="Daftar lapak menunggu pembayaran">
          <header class="stall-list-heading"><div><h3>Lapak menunggu bayar</h3><p>Pilih lapak untuk melihat semua tagihannya.</p></div><span>{{ pendingStalls.length }}</span></header>
          <div class="stall-list">
            <button v-for="stallGroup in pagedStalls" :key="stallGroup.kode" type="button" class="stall-list-item" :class="{ active: selectedCode === stallGroup.kode, late: stallGroup.overdueCount }" :aria-pressed="selectedCode === stallGroup.kode" @click="selectedCode = stallGroup.kode">
              <span class="stall-code-mark">{{ stallGroup.kode === 'Retribusi pasar' ? 'RP' : stallGroup.kode }}</span>
              <span class="stall-list-copy"><strong>{{ stallGroup.nama }}</strong><small>{{ stallGroup.owners.join(', ') || 'Pedagang belum diketahui' }}</small><small>{{ stallGroup.invoices.length }} tagihan <i>·</i> {{ stallGroup.lokasi }}</small></span>
              <span class="stall-list-total">{{ rupiah(stallGroup.total) }}<small>{{ stallGroup.overdueCount ? stallGroup.overdueCount + ' terlambat' : 'menunggu' }}</small></span>
            </button>
          </div>
          <div v-if="!selectedStall" class="selection-hint"><span aria-hidden="true">⌖</span><p>Pilih penanda pada peta atau nama lapak di atas untuk membuka rincian pembayaran.</p></div>
        </aside>
      </div>

      <section v-if="selectedStall" class="selected-stall-detail" aria-live="polite" aria-label="Rincian tagihan lapak terpilih">
        <header class="selected-detail-heading">
          <div><span class="detail-overline">RINCIAN TAGIHAN LAPAK</span><h3>{{ selectedStall.kode }} <i>·</i> {{ selectedStall.nama }}</h3><p>{{ selectedStall.owners.join(', ') || 'Pedagang belum diketahui' }} <span>·</span> {{ selectedStall.lokasi }}</p></div>
          <div class="detail-total"><span>{{ selectedStall.invoices.length }} tagihan aktif</span><strong>{{ rupiah(selectedStall.total) }}</strong><button type="button" @click="selectedCode = ''">Tutup rincian</button></div>
        </header>
        <div class="selected-invoice-list">
          <article v-for="invoice in selectedStall.invoices" :key="invoice.id" class="selected-invoice" :class="{ overdue: lateDays(invoice) > 0 }">
            <div class="selected-invoice-title"><span class="invoice-type-mark" :class="{ service: invoice.tipe === 'layanan' }">{{ invoice.tipe === 'layanan' ? 'L' : 'S' }}</span><div><strong>{{ paymentKind(invoice) }}</strong><small>{{ invoice.id }} <i>·</i> {{ invoice.pemohon || 'Pedagang tidak diketahui' }}</small></div><span :class="['due-badge', { late: lateDays(invoice) > 0 }]"><i></i>{{ dueLabel(invoice) }}</span></div>
            <div class="selected-invoice-facts"><span><small>Periode pembayaran</small><b>{{ period(invoice) }}</b></span><span><small>Batas pembayaran</small><b>{{ formatDate(invoice.batasPembayaran) }}</b></span><span><small>Retribusi</small><b>{{ rupiah(invoice.nominal) }}</b></span><span><small>Denda{{ lateDays(invoice) ? ' · ' + lateDays(invoice) + ' hari' : '' }}</small><b :class="{ 'fine-text': fine(invoice) > 0 }">{{ fine(invoice) ? rupiah(fine(invoice)) : 'Tidak ada' }}</b></span><span class="invoice-grand-total"><small>Total tagihan</small><b>{{ rupiah(total(invoice)) }}</b></span></div>
            <div class="invoice-actions"><button type="button" class="offline-payment-button" @click="openOfflineForm(invoice)">Catat pembayaran offline <span aria-hidden="true">→</span></button><a v-if="lateDays(invoice) > 0 && overdueReminderUrl(invoice)" :href="overdueReminderUrl(invoice)" target="_blank" rel="noopener noreferrer" class="overdue-reminder-button">Kirim reminder telat bayar <span aria-hidden="true">↗</span></a><small v-if="lateDays(invoice) > 0 && !overdueReminderUrl(invoice)" class="reminder-missing-phone">Nomor WhatsApp pedagang belum tersedia</small><small v-else>Pembayaran yang diterima langsung oleh petugas</small></div>
          </article>
        </div>
      </section>

      <div v-if="outstanding.length && !pendingStalls.length" class="empty-filter"><strong>Tidak ada lapak yang cocok</strong><span>Ubah jenis pembayaran, status tenggat, atau kata kunci.</span><button type="button" @click="clearFilters">Hapus filter</button></div>
      <div v-else-if="!outstanding.length" class="empty-queue"><span class="empty-check" aria-hidden="true">✓</span><strong>Semua tagihan sudah tertangani</strong><p>Tagihan baru akan muncul di sini setelah diterbitkan untuk pedagang.</p></div>

      <footer v-if="pendingStalls.length" class="pagination">
        <span>Menampilkan <b>{{ rangeStart }}–{{ rangeEnd }}</b> dari <b>{{ pendingStalls.length }}</b> lapak</span>
        <div><button type="button" :disabled="page <= 1" @click="page--">← Sebelumnya</button><span>Halaman <b>{{ page }}</b> / {{ pageCount }}</span><button type="button" :disabled="page >= pageCount" @click="page++">Berikutnya →</button></div>
      </footer>
    </section>
    <p class="page-footnote"><span>i</span> Denda pada tagihan retribusi layanan dihitung otomatis berdasarkan nilai retribusi, tarif harian, dan jumlah hari terlambat. Tagihan sewa mengikuti batas waktu yang tercantum pada invoice.</p>

    <Teleport to="body">
      <div v-if="offlineInvoice" class="offline-modal-backdrop" @click.self="closeOfflineForm" @keydown.esc="closeOfflineForm">
        <section class="offline-modal" role="dialog" aria-modal="true" aria-labelledby="offline-modal-title">
          <header class="offline-modal-header">
            <div><p>PENCATATAN PETUGAS</p><h2 id="offline-modal-title">Pembayaran offline</h2><span>{{ offlineInvoice.id }} · {{ offlineInvoice.kode || 'Retribusi pasar' }}</span></div>
            <button type="button" class="offline-close" aria-label="Tutup form" @click="closeOfflineForm">×</button>
          </header>
          <form class="offline-form" @submit.prevent="requestSaveOfflinePayment">
            <section class="offline-bill-summary" aria-label="Detail tagihan">
              <div><span>{{ paymentKind(offlineInvoice) }}</span><strong>{{ offlineInvoice.nama || 'Pedagang' }}</strong><small>{{ offlineInvoice.pemohon || 'Nama pedagang belum tercatat' }} · {{ offlineInvoice.lokasi || selectedStall?.lokasi || 'Lokasi lapak' }}</small></div>
              <div class="offline-breakdown">
                <span><small>Periode</small><b>{{ period(offlineInvoice) }}</b></span>
                <span><small>Batas pembayaran</small><b>{{ formatDate(offlineInvoice.batasPembayaran) }}</b></span>
                <span><small>Nilai retribusi</small><b>{{ rupiah(offlineInvoice.nominal) }}</b></span>
                <span><small>Denda saat tanggal bayar</small><b>{{ offlineFine ? rupiah(offlineFine) : 'Tidak ada' }}</b></span>
                <strong><span>Tagihan + denda</span>{{ rupiah(offlineSubtotal) }}</strong>
              </div>
            </section>

            <div class="offline-form-grid">
              <label class="offline-field"><span>Tanggal pembayaran <i>*</i></span><input v-model="offlinePaymentDate" type="date" :max="todayKey()" required></label>
              <fieldset class="offline-method-field"><legend>Metode pembayaran <i>*</i></legend>
                <label class="offline-method-option"><input v-model="offlineMethod" type="radio" value="QR_STATIS"><span><b>QR Statis</b><small>Scan QR di lokasi</small></span></label>
                <label class="offline-method-option"><input v-model="offlineMethod" type="radio" value="TRANSFER"><span><b>Transfer rekening</b><small>Antarbank atau sesama bank</small></span></label>
                <label class="offline-method-option"><input v-model="offlineMethod" type="radio" value="CASH"><span><b>Bayar cash</b><small>Uang diterima langsung</small></span></label>
              </fieldset>
            </div>

            <section v-if="offlineMethod === 'QR_STATIS'" class="offline-payment-destination">
              <div class="offline-qr-preview" role="img" aria-label="Pratinjau QR statis simulasi"><span v-for="(cell, index) in offlineQrCells" :key="index" :class="{ filled: cell }"></span></div>
              <div class="offline-destination-copy"><span class="offline-demo-label">QR STATIS · SIMULASI</span><h3>QR pembayaran pasar</h3><p>Pindai QR di atas melalui aplikasi pembayaran pedagang. Petugas tetap perlu memeriksa bukti transaksi yang diterima.</p><small>QR ini hanya visual simulasi dan belum terhubung ke rekening atau penyedia pembayaran.</small></div>
            </section>

            <section v-else-if="offlineMethod === 'TRANSFER'" class="offline-payment-destination transfer-destination">
              <div class="offline-bank-picker"><span class="offline-section-label">Pilih rekening tujuan</span><label v-for="bank in offlineBanks" :key="bank.id" class="offline-bank-option"><input v-model="offlineBankId" type="radio" :value="bank.id"><span><b>{{ bank.nama }}</b><small>{{ bank.nomor }}</small></span></label></div>
              <div class="offline-bank-note"><span>Atas nama</span><strong>{{ selectedOfflineBank.atasNama }}</strong><small>Nomor rekening simulasi. Ganti dengan rekening resmi UPT Pasar sebelum digunakan.</small></div>
            </section>

            <section class="offline-amount-panel" :class="{ 'cash-amount': offlineMethod === 'CASH' }">
              <div v-if="offlineMethod !== 'CASH'" class="verification-code"><span>Kode unik verifikasi</span><strong>+{{ offlineUniqueCode }}</strong><small>Tambahkan ke nominal transfer agar pembayaran mudah dicocokkan.</small></div>
              <div class="offline-final-total"><span>Total yang dibayarkan</span><strong>{{ rupiah(offlineAmount) }}</strong><small>{{ rupiah(offlineBaseTotal) }} + denda {{ rupiah(offlineFine) }}{{ offlineUniqueContribution ? ` + kode unik ${offlineUniqueContribution}` : '' }}</small></div>
            </section>

            <label class="offline-field evidence-field"><span>{{ offlineMethod === 'CASH' ? 'Foto uang yang diterima' : 'Foto bukti transfer / pembayaran' }} <i>*</i></span><small>{{ offlineMethod === 'CASH' ? 'Pastikan nominal uang terlihat jelas.' : 'Unggah bukti transaksi dari pedagang, maksimal 5 MB.' }}</small>
              <input ref="offlineProofInput" type="file" accept="image/*" capture="environment" @change="readOfflineProof">
              <img v-if="offlineProof" class="offline-proof-preview" :src="offlineProof" alt="Pratinjau bukti pembayaran">
              <span v-if="offlineProofName" class="offline-proof-name">{{ offlineProofName }}</span>
            </label>

            <footer class="offline-form-footer"><p><span class="staff-flag">PETUGAS</span> Dicatat sebagai <strong>{{ user?.nama || 'Petugas Lapangan' }}</strong></p><div><button type="button" class="offline-cancel" @click="closeOfflineForm">Batal</button><button type="submit" class="offline-submit" :disabled="!offlineProof">Simpan pembayaran</button></div></footer>
          </form>
        </section>
      </div>
    </Teleport>
    <Modal :open="confirmationOpen" title="Konfirmasi pencatatan pembayaran" @close="cancelSaveOfflinePayment">
      <div class="payment-confirmation">
        <p>Pastikan data berikut sudah sesuai sebelum pembayaran disimpan ke riwayat.</p>
        <dl>
          <div><dt>Invoice</dt><dd>{{ offlineInvoice?.id }}</dd></div>
          <div><dt>Pedagang</dt><dd>{{ offlineInvoice?.pemohon || '—' }}</dd></div>
          <div><dt>Metode</dt><dd>{{ offlineMethod === 'QR_STATIS' ? 'QR Statis' : offlineMethod === 'TRANSFER' ? 'Transfer Rekening' : 'Bayar Cash' }}</dd></div>
          <div><dt>Total dibayarkan</dt><dd>{{ rupiah(offlineAmount) }}</dd></div>
          <div><dt>Bukti pembayaran</dt><dd>{{ offlineProofName || 'Sudah diunggah' }}</dd></div>
        </dl>
        <div class="payment-confirmation-note"><span>i</span><p>Rumus total: {{ rupiah(offlineBaseTotal) }} tagihan + {{ rupiah(offlineFine) }} denda{{ offlineUniqueContribution ? ` + ${rupiah(offlineUniqueContribution)} kode unik` : '' }} = <strong>{{ rupiah(offlineAmount) }}</strong>. Setelah dikonfirmasi, status tagihan berubah menjadi selesai dan tidak dapat dicatat ulang.</p></div>
        <footer><button type="button" class="offline-cancel" @click="cancelSaveOfflinePayment">Periksa lagi</button><button type="button" class="offline-submit" @click="confirmSaveOfflinePayment">Ya, simpan pembayaran</button></footer>
      </div>
    </Modal>
  </main>
</template>

<style scoped>
.outstanding-page { --pay-ink:#27372d; --pay-muted:#7b887d; --pay-line:#e2e8e0; color:var(--pay-ink); }
.page-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; padding:8px 0 22px; border-bottom:1px solid var(--pay-line); }
.eyebrow { display:flex; align-items:center; gap:8px; margin-bottom:9px; color:#547658; font-size:10px; font-weight:800; letter-spacing:.13em; }
.eyebrow > span { width:7px; height:7px; border-radius:50%; background:#5b875d; }
.page-heading h1 { font-size:clamp(27px,3vw,36px); letter-spacing:-.045em; }
.heading-copy { margin-top:7px; color:var(--pay-muted); font-size:13px; }
.live-indicator { display:flex; align-items:center; gap:7px; padding:7px 10px; border:1px solid #dce8dc; border-radius:99px; color:#5c765d; font-size:10px; font-weight:650; white-space:nowrap; }
.live-indicator i { width:6px; height:6px; border-radius:50%; background:#6a9b6d; }
.summary-strip { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); margin:18px 0 20px; border:1px solid var(--pay-line); border-radius:10px; background:#fff; }
.summary-item { display:grid; align-content:center; gap:3px; min-height:83px; padding:13px 17px; border-right:1px solid var(--pay-line); }
.summary-item:last-child { border-right:0; }
.summary-item > span { color:#7b887d; font-size:10px; }
.summary-item strong { color:#2d4233; font:700 20px/1.1 var(--f-d); font-variant-numeric:tabular-nums; letter-spacing:-.035em; }
.summary-item strong.summary-overdue { color:#a4513d; }
.summary-item small { color:#9aa39a; font-size:9px; }
.recorded-payment-notice { display:flex; align-items:flex-start; gap:10px; border:1px solid #cfe2cf; border-radius:10px; padding:11px 13px; background:#f1f8f0; color:#466048; }
.recorded-payment-icon { display:grid; width:24px; height:24px; flex:none; place-items:center; border-radius:50%; background:#5c8960; color:#fff; font-size:12px; font-weight:800; }
.recorded-payment-notice > div { display:grid; min-width:0; gap:3px; flex:1; }
.recorded-payment-notice strong { color:#355b3b; font-size:11px; }
.recorded-payment-notice p,.recorded-payment-notice small { color:#708171; font-size:9px; line-height:1.4; }
.recorded-payment-notice small b { color:#4d654f; }
.whatsapp-receipt-button { display:inline-flex; align-items:center; gap:5px; width:max-content; margin-top:5px; border-radius:5px; padding:6px 8px; color:#fff; background:#27834d; font-size:8px; font-weight:750; text-decoration:none; }
.whatsapp-receipt-button:hover { background:#1d6b3e; }
.whatsapp-receipt-button span { font-size:10px; }
.receipt-actions { display:flex; flex-wrap:wrap; gap:5px; margin-top:5px; }
.receipt-actions button { border:0; border-radius:5px; padding:6px 8px; color:#fff; font-size:8px; font-weight:750; cursor:pointer; }
.receipt-image-button { background:#64886a; }
.receipt-pdf-button { background:#a46454; }
.receipt-actions button:hover { filter:brightness(.92); }
.receipt-missing-phone { color:#a17b32 !important; }
.recorded-payment-notice > button { border:0; background:transparent; color:#789079; cursor:pointer; font-size:17px; line-height:1; }
.offline-sync-panel { margin:12px 0 15px; overflow:hidden; border:1px solid #d8e4d7; border-radius:10px; background:#f7fbf5; }
.offline-sync-summary { display:flex; align-items:center; gap:9px; padding:11px 13px; }
.offline-sync-icon { display:grid; width:27px; height:27px; flex:none; place-items:center; border-radius:8px; color:#4f7957; background:#e4f0e2; font-size:16px; font-weight:800; }
.offline-sync-summary > div { display:grid; min-width:0; flex:1; gap:3px; }
.offline-sync-summary strong { color:#3e6145; font-size:10px; }
.offline-sync-summary p { color:#7c8f7e; font-size:8px; line-height:1.35; }
.connection-badge { display:inline-flex; align-items:center; gap:5px; flex:none; border-radius:99px; padding:5px 7px; color:#8a6b2e; background:#fff7e5; font-size:8px; font-weight:700; white-space:nowrap; }
.connection-badge i { width:5px; height:5px; border-radius:50%; background:#c18b32; }
.offline-sync-toggle,.offline-sync-action { flex:none; border:0; color:#4d7954; background:transparent; font-size:8px; font-weight:750; cursor:pointer; white-space:nowrap; }
.offline-sync-toggle:hover,.offline-sync-action:hover { color:#294d31; text-decoration:underline; }
.offline-sync-detail { display:flex; align-items:center; gap:10px; border-top:1px solid #e4eee2; padding:10px 13px; background:#fff; }
.offline-queue-item { display:flex; align-items:center; gap:8px; min-width:0; flex:1; }
.offline-queue-state { flex:none; border-radius:4px; padding:4px 5px; color:#8a6b2e; background:#fff4d8; font-size:7px; font-weight:800; letter-spacing:.04em; }
.offline-queue-item > div { display:grid; min-width:0; gap:3px; }
.offline-queue-item strong { color:#4a5e4d; font-size:9px; }
.offline-queue-item small { overflow:hidden; color:#8b978c; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.offline-queue-waiting { flex:none; color:#a17b32; font-size:8px; }
.offline-sync-empty { flex:1; color:#7c8f7e; font-size:9px; }
.offline-sync-action { border-radius:5px; padding:7px 8px; color:#fff; background:#5c8960; text-decoration:none; }
.offline-sync-action:hover { color:#fff; background:#416d48; text-decoration:none; }
.offline-sync-action:disabled { cursor:wait; opacity:.65; }
.queue-panel { overflow:hidden; border:1px solid var(--pay-line); border-radius:12px; background:#fff; }
.queue-heading { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:17px 19px 13px; }
.queue-heading h2 { font-size:18px; letter-spacing:-.03em; }
.queue-heading p { margin-top:4px; color:var(--pay-muted); font-size:11px; }
.queue-count { flex:none; padding:5px 8px; border:1px solid var(--pay-line); border-radius:99px; color:#6d7c6e; background:#fafbf9; font-size:10px; }
.queue-toolbar { display:flex; align-items:flex-end; gap:9px; flex-wrap:wrap; padding:12px 16px; border-block:1px solid #e9ede7; background:#fbfcfa; }
.search-field { display:flex; flex:1 1 230px; align-items:center; gap:8px; height:35px; border:1px solid #dfe6dc; border-radius:7px; padding:0 9px; color:#859185; background:#fff; }
.search-field > span { font-size:20px; }
.search-field input { width:100%; min-width:0; border:0; outline:0; color:#3d4d40; background:transparent; font-size:10px; }
.select-filter { display:grid; gap:4px; color:#829083; font-size:9px; font-weight:650; }
.select-filter select { min-width:145px; height:35px; border:1px solid #dfe6dc; border-radius:7px; padding:0 8px; color:#465749; background:#fff; font-size:10px; }
.view-switch { display:flex; gap:2px; margin-left:auto; border:1px solid #e0e7df; border-radius:7px; padding:2px; background:#f1f4f0; }
.view-switch button { min-height:29px; border:0; border-radius:5px; padding:0 10px; color:#778478; background:transparent; font-size:10px; font-weight:650; }
.view-switch button.active { color:#355e3c; background:#fff; box-shadow:0 1px 3px #26372d14; }
.results-caption { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 18px 3px; color:#536454; font-size:10px; font-weight:650; }
.results-caption small { color:#929d93; font-size:9px; font-weight:500; }
.map-list-layout { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(290px,.78fr); align-items:start; gap:13px; padding:12px 14px 15px; }
.map-panel,.stall-list-panel { min-width:0; overflow:hidden; border:1px solid #e3e9e1; border-radius:10px; background:#fff; }
.map-panel-heading,.stall-list-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 13px; border-bottom:1px solid #edf0eb; }
.map-panel-heading h3,.stall-list-heading h3 { font-size:13px; letter-spacing:-.02em; }
.map-panel-heading p,.stall-list-heading p { margin-top:3px; color:#879287; font-size:9px; }
.map-state { display:flex; align-items:center; gap:5px; border:1px solid #eee1c5; border-radius:99px; padding:5px 7px; color:#8a6727; background:#fffaf0; font-size:8px; font-weight:700; white-space:nowrap; }
.map-state i { width:5px; height:5px; border-radius:50%; background:#b7792d; }
.map-instruction { display:flex; align-items:center; gap:6px; padding:8px 12px 10px; color:#8b968c; font-size:9px; }
.map-instruction span { color:#648368; font-size:13px; }
.stall-list-heading > span { display:grid; width:24px; height:24px; flex:none; place-items:center; border:1px solid #e1e9df; border-radius:50%; color:#567657; background:#f4f8f2; font-size:9px; font-weight:700; }
.stall-list { display:grid; max-height:424px; overflow:auto; overscroll-behavior:contain; }
.stall-list-item { display:flex; align-items:center; gap:8px; width:100%; min-width:0; border:0; border-bottom:1px solid #edf0eb; padding:10px; text-align:left; background:#fff; transition:background .14s; }
.stall-list-item:last-child { border-bottom:0; }
.stall-list-item:hover,.stall-list-item.active { background:#f4f8f1; }
.stall-list-item.active { box-shadow:inset 3px 0 #5c835d; }
.stall-list-item.late:not(.active) { background:#fffaf7; }
.stall-code-mark { display:grid; width:40px; height:38px; flex:none; place-items:center; border:1px solid #f0dfbd; border-radius:8px; color:#8c6425; background:#fff4dd; font:700 9px var(--f-b); }
.stall-list-copy { display:grid; min-width:0; flex:1; gap:2px; }
.stall-list-copy strong { overflow:hidden; color:#35483a; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
.stall-list-copy small { overflow:hidden; color:#89948a; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.stall-list-copy i { color:#aab3aa; font-style:normal; }
.stall-list-total { display:grid; flex:none; justify-items:end; gap:3px; color:#3d563f; font-size:9px; font-weight:700; font-variant-numeric:tabular-nums; }
.stall-list-total small { color:#89948a; font-size:7px; font-weight:550; }
.stall-list-item.late .stall-list-total small { color:#a4513d; }
.selection-hint { display:flex; align-items:flex-start; gap:8px; margin:10px; border:1px dashed #dfe7dc; border-radius:8px; padding:10px; color:#849084; background:#fafbf9; }
.selection-hint > span { color:#648368; font-size:16px; }
.selection-hint p { font-size:9px; line-height:1.5; }
.selected-stall-detail { margin:0 14px 15px; overflow:hidden; border:1px solid #dfe7dd; border-radius:10px; background:#fbfcfa; }
.selected-detail-heading { display:flex; align-items:center; justify-content:space-between; gap:15px; padding:15px 16px; border-bottom:1px solid #e8ede6; }
.detail-overline { color:#79877a; font-size:8px; font-weight:750; letter-spacing:.12em; }
.selected-detail-heading h3 { margin-top:4px; font-size:16px; }
.selected-detail-heading h3 i,.selected-detail-heading p span { color:#a5aea5; font-style:normal; }
.selected-detail-heading p { margin-top:4px; color:#849084; font-size:9px; }
.detail-total { display:grid; flex:none; justify-items:end; gap:3px; }
.detail-total > span { color:#89948a; font-size:8px; }
.detail-total > strong { color:#304834; font:700 18px var(--f-d); font-variant-numeric:tabular-nums; }
.detail-total button { border:0; padding:2px 0; color:#628065; background:transparent; font-size:8px; font-weight:650; }
.selected-invoice-list { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,380px),1fr)); gap:9px; padding:11px; }
.selected-invoice { min-width:0; border:1px solid #e4eae2; border-radius:8px; background:#fff; }
.selected-invoice.overdue { border-color:#efdcd4; background:#fffaf7; }
.selected-invoice-title { display:flex; align-items:center; gap:8px; padding:10px 10px 8px; }
.invoice-type-mark { display:grid; width:27px; height:27px; flex:none; place-items:center; border:1px solid #eadbbd; border-radius:8px; color:#8c6727; background:#fff5df; font:750 10px var(--f-d); }
.invoice-type-mark.service { border-color:#dce8da; color:#4b7651; background:#eff6ed; }
.selected-invoice-title > div { display:grid; min-width:0; flex:1; gap:2px; }
.selected-invoice-title > div strong { overflow:hidden; color:#465849; font-size:9px; text-overflow:ellipsis; white-space:nowrap; }
.selected-invoice-title > div small { overflow:hidden; color:#929c93; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.selected-invoice-title > div i { color:#abb3ab; font-style:normal; }
.selected-invoice-title .due-badge { padding:4px 6px; font-size:7px; }
.selected-invoice-facts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px; margin:0 10px; border-top:1px solid #edf0eb; padding:9px 0; }
.selected-invoice-facts > span { display:grid; min-width:0; gap:3px; }
.selected-invoice-facts small { color:#929c93; font-size:7px; }
.selected-invoice-facts b { overflow:hidden; color:#4c5e4f; font-size:9px; font-variant-numeric:tabular-nums; text-overflow:ellipsis; white-space:nowrap; }
.selected-invoice-facts .fine-text { color:#a4513d; }
.selected-invoice-facts .invoice-grand-total { grid-column:1/-1; display:flex; align-items:center; justify-content:space-between; border-top:1px solid #edf0eb; padding-top:7px; }
.selected-invoice-facts .invoice-grand-total b { color:#304834; font:700 14px var(--f-d); }
.invoice-actions { display:flex; align-items:center; justify-content:space-between; gap:10px; border-top:1px solid #edf0eb; padding:9px 10px; }
.invoice-actions > small { color:#929c93; font-size:8px; text-align:right; }
.offline-payment-button { display:inline-flex; align-items:center; gap:8px; min-height:32px; border:0; border-radius:6px; padding:0 11px; color:#fff; background:#426e4b; font-size:9px; font-weight:700; transition:background .16s,transform .16s; }
.offline-payment-button:hover { transform:translateY(-1px); background:#315c3a; }
.offline-payment-button:focus-visible,.offline-close:focus-visible,.offline-form button:focus-visible { outline:3px solid #9abb98; outline-offset:2px; }
.offline-modal-backdrop { position:fixed; z-index:1000; inset:0; display:grid; place-items:center; overflow:auto; padding:22px; background:rgb(24 36 28 / 56%); }
.offline-modal { width:min(760px,100%); max-height:min(92vh,920px); overflow:auto; border-radius:16px; background:#fff; box-shadow:0 24px 70px rgb(20 34 24 / 24%); }
.offline-modal-header { position:sticky; z-index:2; top:0; display:flex; align-items:flex-start; justify-content:space-between; gap:18px; border-bottom:1px solid #e7ece5; padding:21px 24px 17px; background:#fff; }
.offline-modal-header > div > p { color:#668169; font-size:9px; font-weight:750; letter-spacing:.1em; }
.offline-modal-header h2 { margin-top:4px; color:#2d4031; font-size:22px; letter-spacing:-.04em; }
.offline-modal-header > div > span { display:block; margin-top:4px; color:#849085; font-size:10px; }
.offline-close { display:grid; width:34px; height:34px; flex:none; place-items:center; border:1px solid #dfe6dc; border-radius:8px; color:#566657; background:#fff; font-size:22px; line-height:1; }
.offline-form { display:grid; gap:15px; padding:18px 24px 22px; }
.offline-bill-summary { display:grid; grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr); gap:16px; border-radius:10px; padding:14px; background:#f4f7f2; }
.offline-bill-summary > div:first-child { display:grid; align-content:start; gap:4px; }
.offline-bill-summary > div:first-child > span { color:#687c69; font-size:9px; font-weight:650; }
.offline-bill-summary > div:first-child strong { color:#304733; font-size:14px; }
.offline-bill-summary > div:first-child small { color:#7e8b7f; font-size:9px; line-height:1.5; }
.offline-breakdown { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:9px 12px; }
.offline-breakdown > span { display:grid; gap:3px; }
.offline-breakdown small { color:#879187; font-size:8px; }
.offline-breakdown b { color:#4c5e4e; font-size:9px; font-variant-numeric:tabular-nums; }
.offline-breakdown > strong { grid-column:1/-1; display:flex; align-items:center; justify-content:space-between; gap:10px; border-top:1px solid #dfe7dc; padding-top:8px; color:#31523a; font:700 15px var(--f-d); }
.offline-breakdown > strong span { color:#687a69; font:600 9px var(--f-b); }
.offline-form-grid { display:grid; grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr); gap:14px; }
.offline-field { display:grid; align-content:start; gap:6px; color:#4b5e4d; font-size:10px; font-weight:650; }
.offline-field > span:first-child,.offline-method-field legend { color:#4b5e4d; font-size:10px; font-weight:700; }
.offline-field i,.offline-method-field legend i { color:#b25b49; font-style:normal; }
.offline-field input[type="date"] { width:100%; height:39px; border:1px solid #dce5da; border-radius:7px; padding:0 10px; color:#405442; background:#fff; font:inherit; }
.offline-method-field { display:flex; flex-wrap:wrap; gap:7px; min-width:0; border:0; padding:0; }
.offline-method-field legend { margin-bottom:7px; }
.offline-method-option { display:flex; flex:1 1 120px; align-items:flex-start; gap:7px; min-height:56px; border:1px solid #e0e7df; border-radius:8px; padding:9px; cursor:pointer; }
.offline-method-option:has(input:checked) { border-color:#82a185; background:#f2f7f0; }
.offline-method-option input,.offline-bank-option input { accent-color:#4f7954; }
.offline-method-option span,.offline-bank-option span { display:grid; gap:3px; }
.offline-method-option b { color:#435645; font-size:9px; }
.offline-method-option small { color:#899489; font-size:8px; line-height:1.4; }
.offline-payment-destination { display:flex; align-items:center; gap:18px; border:1px solid #e5ebe3; border-radius:9px; padding:13px; background:#fbfcfa; }
.offline-qr-preview { display:grid; width:124px; height:124px; flex:none; grid-template-columns:repeat(21,1fr); grid-template-rows:repeat(21,1fr); gap:1px; border:5px solid #fff; background:#fff; box-shadow:0 0 0 1px #e5e9e3; }
.offline-qr-preview span { background:#fff; }
.offline-qr-preview span.filled { background:#26362b; }
.offline-destination-copy { display:grid; align-content:center; gap:5px; }
.offline-demo-label { color:#668169; font-size:8px; font-weight:750; letter-spacing:.08em; }
.offline-destination-copy h3 { color:#354a38; font-size:13px; }
.offline-destination-copy p,.offline-destination-copy small { color:#788579; font-size:9px; line-height:1.5; }
.offline-destination-copy small { color:#9a7659; }
.transfer-destination { align-items:stretch; }
.offline-bank-picker { display:grid; flex:1; gap:6px; }
.offline-section-label { margin-bottom:2px; color:#788579; font-size:9px; font-weight:650; }
.offline-bank-option { display:flex; align-items:center; gap:8px; border:1px solid #e5eae3; border-radius:7px; padding:8px; cursor:pointer; }
.offline-bank-option:has(input:checked) { border-color:#82a185; background:#f2f7f0; }
.offline-bank-option b { color:#435645; font-size:9px; }
.offline-bank-option small { color:#738074; font-size:9px; font-variant-numeric:tabular-nums; }
.offline-bank-note { display:grid; flex:1; align-content:center; gap:5px; border-radius:7px; padding:12px; background:#f1f5ef; }
.offline-bank-note span,.offline-bank-note small { color:#839084; font-size:8px; line-height:1.45; }
.offline-bank-note strong { color:#344b37; font-size:12px; }
.offline-amount-panel { display:flex; align-items:center; justify-content:space-between; gap:12px; border-radius:9px; padding:12px 14px; color:#fff; background:#365a3c; }
.verification-code { display:grid; gap:2px; }
.verification-code span,.offline-final-total > span { color:#d5e1d4; font-size:9px; }
.verification-code strong { color:#fff; font:700 17px var(--f-d); }
.verification-code small,.offline-final-total > small { color:#d3dfd2; font-size:8px; }
.offline-final-total { display:grid; justify-items:end; gap:3px; }
.offline-final-total strong { color:#fff; font:700 20px var(--f-d); font-variant-numeric:tabular-nums; }
.offline-amount-panel.cash-amount { justify-content:flex-end; }
.evidence-field { position:relative; border:1px dashed #cbd8c9; border-radius:9px; padding:12px; background:#fbfcfa; }
.evidence-field > small { color:#899489; font-size:8px; font-weight:450; }
.evidence-field input[type="file"] { width:100%; color:#617062; font-size:9px; }
.offline-proof-preview { width:104px; height:78px; border-radius:6px; object-fit:cover; }
.offline-proof-name { overflow:hidden; color:#68806a; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }
.offline-form-footer { display:flex; align-items:center; justify-content:space-between; gap:12px; border-top:1px solid #e8ede7; padding-top:13px; }
.offline-form-footer > p { color:#899489; font-size:9px; }
.offline-form-footer > p strong { color:#4d654f; }
.staff-flag { display:inline-flex; margin-right:5px; padding:3px 5px; border-radius:4px; background:#e4efe2; color:#4c754f; font-size:8px; font-weight:750; letter-spacing:.05em; }
.payment-confirmation { display:grid; gap:13px; }
.payment-confirmation > p { color:#718073; font-size:10px; line-height:1.5; }
.payment-confirmation dl { display:grid; gap:8px; border-radius:8px; padding:11px; background:#f5f8f3; }
.payment-confirmation dl div { display:flex; justify-content:space-between; gap:12px; }
.payment-confirmation dt { color:#89958b; font-size:9px; }
.payment-confirmation dd { color:#3e5541; font-size:9px; font-weight:700; text-align:right; }
.payment-confirmation-note { display:flex; align-items:flex-start; gap:7px; border-radius:7px; padding:9px; color:#7a6844; background:#fff8e9; }
.payment-confirmation-note span { display:grid; width:15px; height:15px; flex:none; place-items:center; border-radius:50%; color:#fff; background:#b68a3a; font-size:9px; font-weight:700; }
.payment-confirmation-note p { font-size:8px; line-height:1.45; }
.payment-confirmation-note strong { color:#6f592d; }
.payment-confirmation footer { display:flex; justify-content:flex-end; gap:8px; }
:deep(.modal) { z-index:1100; }
.offline-form-footer > div { display:flex; gap:8px; }
.overdue-reminder-button { display:inline-flex; align-items:center; gap:5px; width:max-content; border:1px solid #e8c9bf; border-radius:6px; padding:7px 9px; color:#9b4e3d; background:#fff8f5; font-size:8px; font-weight:750; text-decoration:none; }
.overdue-reminder-button:hover { border-color:#d9a99b; color:#7f3f32; background:#fff0eb; }
.reminder-missing-phone { color:#a17b32 !important; }
.offline-cancel,.offline-submit { min-height:36px; border-radius:7px; padding:0 13px; font-size:9px; font-weight:700; }
.offline-cancel { border:1px solid #dfe6dc; color:#536454; background:#fff; }
.offline-submit { border:1px solid #426e4b; color:#fff; background:#426e4b; }
.offline-submit:hover:not(:disabled) { background:#315c3a; }
.offline-submit:disabled { cursor:not-allowed; opacity:.5; }
.invoice-cards { display:grid; gap:0; }
.outstanding-card { margin:10px 15px 0; border:1px solid #e3e9e1; border-radius:10px; background:#fff; transition:border-color .16s,background .16s; }
.outstanding-card:hover { border-color:#c8d8c5; background:#fcfdfb; }
.outstanding-card.overdue { border-left:3px solid #c7846e; }
.outstanding-card-head { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:13px 13px 10px; }
.payer-identity { display:flex; min-width:0; align-items:center; gap:10px; }
.payer-avatar { display:grid; width:38px; height:38px; flex:none; place-items:center; border:1px solid #dce8dc; border-radius:50%; color:#4c7651; background:#eef5ed; font:700 12px var(--f-d); }
.payer-avatar.small { width:31px; height:31px; font-size:10px; }
.payer-identity > div { min-width:0; }
.payment-type { color:#859185; font-size:9px; font-weight:700; letter-spacing:.04em; }
.payer-identity h3 { overflow:hidden; margin-top:2px; font-size:14px; text-overflow:ellipsis; white-space:nowrap; }
.payer-identity p { overflow:hidden; margin-top:2px; color:#829084; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
.payer-identity p i { color:#b2bab2; font-style:normal; }
.due-badge { display:inline-flex; flex:none; align-items:center; gap:5px; border:1px solid #dfe8dc; border-radius:99px; padding:5px 8px; color:#5b795c; background:#f5f9f3; font-size:9px; font-weight:650; white-space:nowrap; }
.due-badge i { width:5px; height:5px; border-radius:50%; background:currentColor; }
.due-badge.late { border-color:#efdcd4; color:#a4513d; background:#fff7f3; }
.bill-details { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; margin:0 13px; border-top:1px solid #edf0eb; padding:10px 0; }
.bill-details > div { display:grid; align-content:start; gap:3px; min-width:0; }
.bill-details span { color:#939d93; font-size:9px; }
.bill-details strong { overflow:hidden; color:#455648; font-size:10px; font-weight:650; text-overflow:ellipsis; white-space:nowrap; }
.bill-total-row { display:flex; align-items:flex-end; justify-content:space-between; gap:15px; margin:0 13px; border-top:1px solid #edf0eb; padding:9px 0 11px; }
.amount-breakdown { display:grid; gap:4px; color:#788579; font-size:9px; }
.amount-breakdown span { display:flex; align-items:baseline; gap:5px; }
.amount-breakdown b { color:#4d5e50; font-size:10px; font-variant-numeric:tabular-nums; }
.amount-breakdown .fine-line,.amount-breakdown .fine-line b { color:#a4513d; }
.amount-breakdown small { color:#a77c70; font-size:8px; }
.amount-breakdown .no-fine { color:#9aa39a; }
.total-due { display:grid; justify-items:end; gap:3px; }
.total-due span { color:#879287; font-size:9px; }
.total-due strong { color:#2f4634; font:700 18px/1.1 var(--f-d); font-variant-numeric:tabular-nums; letter-spacing:-.035em; }
.table-scroll { overflow-x:auto; margin-top:7px; }
.invoice-table { width:100%; min-width:970px; border-collapse:collapse; text-align:left; }
.invoice-table th { padding:10px 11px; border-bottom:1px solid #e6ebe4; color:#859085; background:#fbfcfa; font-size:9px; font-weight:650; white-space:nowrap; }
.invoice-table td { padding:11px; border-bottom:1px solid #edf0eb; color:#58685a; font-size:9px; vertical-align:middle; white-space:nowrap; }
.invoice-table tbody tr:last-child td { border-bottom:0; }
.invoice-table tbody tr:hover { background:#fbfcfa; }
.invoice-table .late-row { background:#fffaf7; }
.table-payer { display:flex; align-items:center; gap:8px; }
.table-payer > div { display:grid; gap:2px; }
.table-payer strong { color:#35483a; font-size:10px; }
.table-payer small { color:#89948a; font-size:8px; }
.money-cell { text-align:right; font-variant-numeric:tabular-nums; }
.money-cell.fine-line { color:#a4513d; }
.total-cell { color:#2f4634 !important; font-weight:750; }
.invoice-table .due-badge { padding:4px 6px; font-size:8px; }
.empty-filter,.empty-queue { display:grid; justify-items:center; gap:6px; padding:34px 16px; color:#859185; text-align:center; font-size:10px; }
.empty-filter strong,.empty-queue strong { color:#405342; font-size:13px; }
.empty-filter button { margin-top:4px; border:0; padding:5px; color:#426d4c; background:transparent; font-size:10px; font-weight:700; }
.empty-check { display:grid; width:38px; height:38px; place-items:center; margin-bottom:4px; border:1px solid #dce9db; border-radius:13px; color:#4d7952; background:#f0f7ee; font-size:17px; }
.empty-queue p { color:#889389; }
.pagination { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-top:14px; border-top:1px solid #edf0eb; padding:12px 16px 2px; color:#859085; font-size:9px; }
.pagination b { color:#455848; }
.pagination > div { display:flex; align-items:center; gap:9px; }
.pagination button { min-height:30px; border:1px solid #e0e7df; border-radius:6px; padding:0 8px; color:#526453; background:#fff; font-size:9px; font-weight:600; }
.pagination button:disabled { cursor:default; opacity:.45; }
.page-footnote { display:flex; align-items:flex-start; gap:7px; color:#899489; font-size:9px; line-height:1.5; }
.page-footnote span { display:grid; width:14px; height:14px; flex:none; place-items:center; border:1px solid #d8e1d5; border-radius:50%; color:#738373; font-size:8px; font-weight:700; }
@media (max-width:920px) { .summary-strip { grid-template-columns:repeat(2,minmax(0,1fr)); } .summary-item:nth-child(2) { border-right:0; } .summary-item:nth-child(-n+2) { border-bottom:1px solid var(--pay-line); } }
@media (max-width:680px) {
  .page-heading { align-items:flex-start; flex-direction:column; }
  .offline-sync-summary { align-items:flex-start; flex-wrap:wrap; }
  .offline-sync-summary > div { flex-basis:calc(100% - 38px); }
  .connection-badge { margin-left:36px; }
  .offline-sync-toggle { margin-left:auto; }
  .offline-sync-detail { align-items:flex-start; flex-wrap:wrap; }
  .offline-queue-item { flex-basis:100%; }
  .offline-sync-action { margin-left:auto; }
  .summary-item { min-height:74px; padding:11px 12px; }
  .summary-item strong { font-size:17px; }
  .queue-toolbar { align-items:stretch; }
  .map-list-layout { grid-template-columns:minmax(0,1fr); padding:10px; }
  .stall-list { max-height:350px; }
  .selected-stall-detail { margin-inline:10px; }
  .selected-detail-heading { align-items:flex-start; flex-direction:column; }
  .detail-total { width:100%; justify-items:start; }
  .detail-total { display:flex; align-items:center; justify-content:space-between; }
  .selected-invoice-list { grid-template-columns:minmax(0,1fr); }
  .search-field { flex-basis:100%; }
  .select-filter { flex:1; min-width:0; }
  .select-filter select { min-width:0; width:100%; }
  .view-switch { margin-left:auto; }
  .bill-details { grid-template-columns:1fr 1fr; }
  .outstanding-card-head { align-items:flex-start; flex-direction:column; }
  .due-badge { margin-left:48px; }
  .results-caption { align-items:flex-start; flex-direction:column; gap:3px; }
  .pagination { align-items:flex-start; flex-direction:column; }
  .pagination > div { width:100%; justify-content:space-between; }
  .offline-modal-backdrop { align-items:end; padding:0; }
  .offline-modal { width:100%; max-height:94vh; border-radius:16px 16px 0 0; }
  .offline-modal-header { padding:17px 16px 13px; }
  .offline-form { gap:12px; padding:14px 16px 18px; }
  .offline-bill-summary,.offline-form-grid { grid-template-columns:minmax(0,1fr); }
  .offline-payment-destination { align-items:flex-start; }
  .offline-form-footer { align-items:stretch; flex-direction:column; }
  .offline-form-footer > div { justify-content:flex-end; }
}
@media (max-width:420px) {
  .summary-strip { grid-template-columns:1fr 1fr; }
  .summary-item { padding:10px 8px; }
  .summary-item > span { font-size:9px; }
  .bill-details { gap:8px; }
  .total-due strong { font-size:16px; }
  .offline-qr-preview { width:96px; height:96px; }
  .offline-payment-destination { gap:12px; padding:10px; }
  .offline-amount-panel { align-items:flex-start; flex-direction:column; }
  .offline-final-total,.offline-amount-panel.cash-amount { width:100%; justify-items:start; }
  .offline-final-total strong { font-size:18px; }
}
</style>
