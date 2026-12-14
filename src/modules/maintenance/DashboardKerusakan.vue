<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { useAuth } from '@/composables/useAuth'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'

const { user } = useAuth()
const tab = ref('KLASTER')
const selected = ref(null)
const selectedMerged = ref(null)
const mode = ref('detail')
const search = ref('')
const viewMode = ref('card')
const urgency = ref('Sedang')
const urgencyReason = ref('')
const progressDescription = ref('')
const progressDate = ref('')
const progressPhoto = ref('')
const progressPhotoName = ref('')
const progressPhotoError = ref('')
const fileInput = ref(null)
const isSavingProgress = ref(false)
const isSavingUrgency = ref(false)

const statusTabs = [
  { key: 'KLASTER', title: 'Perlu verifikasi', subtitle: 'Putuskan apakah laporan digabung atau dipisah.' },
  { key: 'AKTIF', title: 'Dalam perbaikan', subtitle: 'Laporan yang sedang ditangani petugas.' },
  { key: 'SELESAI', title: 'Selesai', subtitle: 'Riwayat laporan yang telah ditangani.' }
]
const urgencyOrder = ['Tinggi', 'Sedang', 'Rendah']
const groupOf = ticket => ticket.status === 'KLASTER' ? 'KLASTER' : ticket.status === 'SELESAI' ? 'SELESAI' : 'AKTIF'
const tickets = computed(() => db.tiket.filter(ticket => ticket.status !== 'DIGABUNG'))
const countStatus = key => tickets.value.filter(ticket => groupOf(ticket) === key).length
const attentionCount = computed(() => tickets.value.filter(ticket => ticket.status === 'KLASTER' || (ticket.status !== 'SELESAI' && ticket.urgSistem === 'Tinggi')).length)
const visibleTickets = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('id')
  return tickets.value.filter(ticket => {
    if (groupOf(ticket) !== tab.value) return false
    if (!term) return true
    return [ticketNumber(ticket), ticket.judul, ticket.kat, ticket.lok, ticket.desk, ticket.pelapor, ticket.urgSistem, ticket.urgUser,
      ...mergedReports(ticket).flatMap(merged => [ticketNumber(merged), merged.judul, merged.lok, merged.desk, merged.pelapor])]
      .some(value => String(value || '').toLocaleLowerCase('id').includes(term))
  })
})
const urgencyGroups = computed(() => urgencyOrder.map(level => ({
  level,
  tickets: visibleTickets.value.filter(ticket => (ticket.urgSistem || 'Sedang') === level)
})))
const tableTickets = computed(() => urgencyGroups.value.flatMap(group => group.tickets))
const urgencyTone = value => ({ Tinggi: 'high', Sedang: 'medium', Rendah: 'low' })[value] || 'medium'
const ticketNumber = ticket => {
  const rawNumber = String(ticket?.nomorTiket || ticket?.id || '').replace(/[^a-z0-9]/gi, '').toUpperCase()
  if (!rawNumber) return '—'
  const paddedNumber = rawNumber.length < 10
    ? `${rawNumber[0]}${rawNumber.slice(1).padStart(9, '0')}`
    : rawNumber
  return `#${paddedNumber}`
}
const tabTitle = computed(() => statusTabs.find(item => item.key === tab.value)?.title || 'Laporan')
const modalTitle = computed(() => mode.value === 'urgency' ? 'Perbarui urgensi sistem' : mode.value === 'progress' ? 'Tambah progres perbaikan' : mode.value === 'merged' ? 'Perbandingan laporan digabung' : selected.value?.judul || 'Detail laporan')
const clusterFor = ticket => db.cluster.find(cluster => cluster.baru === ticket.id)
const relatedTicket = ticket => {
  const cluster = clusterFor(ticket)
  return cluster ? db.tiket.find(item => item.id === cluster.lama) : null
}
const mergedReports = ticket => db.tiket.filter(item => item.status === 'DIGABUNG' && item.digabungKe === ticket?.id)
const mergedTicketSummary = ticket => mergedReports(ticket).map(ticketNumber).join(', ')
const mergedComparisonFields = (primary, merged) => {
  const value = (ticket, key, fallback = '—') => String(ticket?.[key] ?? '').trim() || fallback
  return [
    { label: 'Kategori', primary: value(primary, 'kat'), merged: value(merged, 'kat') },
    { label: 'Lokasi', primary: value(primary, 'lok'), merged: value(merged, 'lok') },
    { label: 'Deskripsi', primary: value(primary, 'desk', 'Tidak ada deskripsi'), merged: value(merged, 'desk', 'Tidak ada deskripsi') },
    { label: 'Pelapor', primary: value(primary, 'pelapor', 'Tidak dicatat'), merged: value(merged, 'pelapor', 'Tidak dicatat') },
    { label: 'Urgensi pelapor', primary: value(primary, 'urgUser', 'Sedang'), merged: value(merged, 'urgUser', 'Sedang') },
    { label: 'Urgensi sistem', primary: value(primary, 'urgSistem', 'Sedang'), merged: value(merged, 'urgSistem', 'Sedang') }
  ].map(field => ({
    ...field,
    different: field.primary.localeCompare(field.merged, 'id', { sensitivity: 'base' }) !== 0
  }))
}
const dateLabel = value => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
const localDateInput = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
const formatLocalDate = value => {
  const [year, month, day] = value.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
const openTicket = ticket => {
  selected.value = ticket
  selectedMerged.value = null
  mode.value = 'detail'
}
const openMergedComparison = (primary, merged) => {
  selected.value = primary
  selectedMerged.value = merged
  mode.value = 'merged'
}
const openEditor = nextMode => {
  selectedMerged.value = null
  mode.value = nextMode
  urgency.value = selected.value?.urgSistem || 'Sedang'
  urgencyReason.value = ''
  progressDescription.value = ''
  progressDate.value = nextMode === 'progress' ? localDateInput() : ''
  progressPhoto.value = ''
  progressPhotoName.value = ''
  progressPhotoError.value = ''
}
const closeModal = () => {
  if (isSavingProgress.value || isSavingUrgency.value) return
  selected.value = null
  selectedMerged.value = null
  mode.value = 'detail'
}
const handlePhoto = event => {
  const file = event.target.files?.[0]
  progressPhotoError.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    progressPhotoError.value = 'Pilih berkas gambar yang valid.'
    event.target.value = ''
    return
  }
  if (file.size > 8 * 1024 * 1024) {
    progressPhotoError.value = 'Ukuran foto maksimal 8 MB.'
    event.target.value = ''
    return
  }
  const reader = new FileReader()
  reader.onload = () => { progressPhoto.value = String(reader.result || ''); progressPhotoName.value = file.name }
  reader.onerror = () => { progressPhotoError.value = 'Foto tidak dapat dibaca. Silakan pilih berkas lain.' }
  reader.readAsDataURL(file)
}
const removePhoto = () => {
  progressPhoto.value = ''
  progressPhotoName.value = ''
  progressPhotoError.value = ''
  if (fileInput.value) fileInput.value.value = ''
}
const saveEditor = async () => {
  if (isSavingProgress.value || isSavingUrgency.value) return
  if (!selected.value) return
  const ticket = selected.value
  if (mode.value === 'urgency') {
    const reason = urgencyReason.value.trim()
    if (!reason) return toast('Alasan perubahan urgensi wajib diisi.', 'err')
    if (urgency.value === ticket.urgSistem) return toast('Pilih tingkat urgensi yang berbeda untuk menyimpan perubahan.', 'err')
    const nextUrgency = urgency.value
    isSavingUrgency.value = true
    await new Promise(resolve => setTimeout(resolve, 1100))
    if (!db.tiket.includes(ticket) || ['KLASTER', 'SELESAI', 'DIGABUNG'].includes(ticket.status)) {
      isSavingUrgency.value = false
      return toast('Urgensi tidak dapat diperbarui karena status laporan sudah berubah.', 'err')
    }
    const stamp = new Date().toISOString()
    if (!Array.isArray(ticket.riwayatUrgensi)) ticket.riwayatUrgensi = []
    ticket.riwayatUrgensi.push({ id: Date.now(), dari: ticket.urgSistem || 'Sedang', ke: nextUrgency, alasan: reason, oleh: user.value?.nama || 'Petugas UPT', tgl: stamp })
    ticket.urgAwalSistem ??= ticket.urgSistem || 'Sedang'
    ticket.urgSistem = nextUrgency
    ticket.alasanUrg = reason
    ticket.urgensiDiubahOleh = user.value?.nama || 'Petugas UPT'
    ticket.urgensiDiubahPada = stamp
    mode.value = 'detail'
    isSavingUrgency.value = false
    toast(`Urgensi laporan diperbarui menjadi ${nextUrgency}.`)
    return
  }
  const description = progressDescription.value.trim()
  if (!progressDate.value) return toast('Tanggal perbaikan wajib diisi.', 'err')
  if (!description) return toast('Deskripsi perbaikan wajib diisi.', 'err')
  isSavingProgress.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  if (!db.tiket.includes(ticket) || ['KLASTER', 'SELESAI', 'DIGABUNG'].includes(ticket.status)) {
    isSavingProgress.value = false
    return toast('Progres tidak dapat disimpan karena status laporan sudah berubah.', 'err')
  }
  const stamp = new Date().toISOString()
  if (!Array.isArray(ticket.progres)) ticket.progres = []
  ticket.progres.push({ id: Date.now(), t: formatLocalDate(progressDate.value), tanggalPerbaikan: progressDate.value, dibuatPada: stamp, oleh: user.value?.nama || 'Petugas UPT', txt: description, foto: progressPhoto.value || '', namaFoto: progressPhotoName.value || '', komentar: [] })
  if (ticket.status === 'BARU') ticket.status = 'PROSES'
  mode.value = 'detail'
  isSavingProgress.value = false
  toast('Progres perbaikan berhasil dicatat.')
}
const completeTicket = ticket => {
  if (!ticket.progres?.length) return toast('Catat minimal satu progres perbaikan sebelum menyelesaikan.', 'err')
  if (ticket.status === 'KLASTER' || ticket.status === 'SELESAI' || ticket.status === 'DIGABUNG') return
  ticket.status = 'SELESAI'
  ticket.diselesaikanPada = new Date().toISOString()
  ticket.diselesaikanOleh = user.value?.nama || 'Petugas UPT'
  toast('Laporan ditandai selesai.')
}
</script>

<template>
  <main class="maintenance-dashboard">
    <header class="dashboard-heading">
      <div><p class="dashboard-eyebrow"><span></span> OPERASIONAL PASAR</p><h1>Dashboard kerusakan</h1><p>Pantau laporan unik, tinjau klaster, dan catat progres penanganan fasilitas.</p></div>
      <div class="attention-indicator"><span class="attention-pulse"></span><div><strong>{{ attentionCount }}</strong><small>perlu perhatian</small></div></div>
    </header>

    <section class="ticket-overview" aria-label="Ringkasan laporan kerusakan">
      <div class="overview-total"><span class="overview-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h14v16H5zM8 8h8m-8 4h8m-8 4h5"></path></svg></span><div><strong>{{ tickets.length }}</strong><span>Laporan unik</span></div></div>
      <button v-for="item in statusTabs" :key="item.key" type="button" class="overview-metric" :class="[`metric-${item.key.toLowerCase()}`, { selected: tab === item.key }]" @click="tab = item.key">
        <span class="metric-dot"></span><strong>{{ countStatus(item.key) }}</strong><span>{{ item.title }}</span>
      </button>
      <div class="overview-note"><span aria-hidden="true">i</span><p>Laporan yang telah digabung tidak dihitung dua kali.</p></div>
    </section>

    <section class="work-section" aria-labelledby="work-heading">
      <header class="work-heading">
        <div><p class="section-kicker">PUSAT PENANGANAN</p><h2 id="work-heading">{{ tabTitle }}</h2><p>{{ statusTabs.find(item => item.key === tab)?.subtitle }}</p></div>
        <span class="visible-count">{{ visibleTickets.length }} laporan</span>
      </header>
      <div class="work-tools">
        <nav class="status-tabs" aria-label="Kelompok status laporan">
          <button v-for="item in statusTabs" :key="item.key" type="button" :class="{ active: tab === item.key }" :aria-pressed="tab === item.key" @click="tab = item.key"><span>{{ item.title }}</span><b>{{ countStatus(item.key) }}</b></button>
        </nav>
        <label class="ticket-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="search" type="search" placeholder="Cari laporan, lokasi, atau pelapor…" aria-label="Cari laporan kerusakan"></label>
        <div class="view-switch" role="group" aria-label="Pilih tampilan laporan"><button type="button" :class="{ active: viewMode === 'card' }" :aria-pressed="viewMode === 'card'" @click="viewMode = 'card'">Kartu</button><button type="button" :class="{ active: viewMode === 'table' }" :aria-pressed="viewMode === 'table'" @click="viewMode = 'table'">Tabel</button></div>
      </div>

      <div v-if="visibleTickets.length && viewMode === 'card'" class="urgency-groups">
        <section v-for="group in urgencyGroups" :key="group.level" class="urgency-group" :class="`urgency-${urgencyTone(group.level)}`">
          <header class="urgency-group-heading"><span class="urgency-marker"></span><h3>Urgensi {{ group.level }}</h3><span class="group-count">{{ group.tickets.length }}</span><span class="group-line"></span></header>
          <div v-if="group.tickets.length" class="ticket-grid">
            <article v-for="ticket in group.tickets" :key="ticket.id" class="maintenance-card" :class="{ 'cluster-card': ticket.status === 'KLASTER' }">
              <header class="maintenance-card-top"><span class="severity-badge" :class="urgencyTone(ticket.urgSistem)"><i></i>Sistem · {{ ticket.urgSistem || 'Sedang' }}</span><span class="reporter-severity">Pelapor <b :class="urgencyTone(ticket.urgUser)">{{ ticket.urgUser || 'Sedang' }}</b></span></header>
              <button class="ticket-card-main" type="button" @click="openTicket(ticket)">
                <span class="ticket-number"><small>NOMOR TIKET</small><b>{{ ticketNumber(ticket) }}</b></span><span class="ticket-card-kicker">{{ ticket.kat }} <i>·</i> {{ ticket.lok }}</span><strong>{{ ticket.judul }}</strong><span class="ticket-card-description">{{ ticket.desk }}</span>
              </button>
              <div class="ticket-card-meta"><span class="ticket-status" :class="`state-${ticket.status.toLowerCase()}`"><i></i>{{ ticket.status === 'KLASTER' ? 'Menunggu keputusan' : ticket.status === 'SELESAI' ? 'Selesai' : ticket.status === 'PROSES' ? 'Dalam perbaikan' : 'Menunggu penanganan' }}</span><span>{{ ticket.progres?.length || 0 }} progres</span></div>
              <section v-if="mergedReports(ticket).length" class="merged-report-list" :aria-label="`Laporan yang digabung ke ${ticketNumber(ticket)}`">
                <header><span>LAPORAN DIGABUNG</span><b>{{ mergedReports(ticket).length }}</b></header>
                <button v-for="merged in mergedReports(ticket)" :key="merged.id" type="button" class="merged-report-link" @click="openMergedComparison(ticket, merged)"><span><b>{{ ticketNumber(merged) }}</b><strong>{{ merged.judul }}</strong></span><small>Lihat perbedaan <i aria-hidden="true">→</i></small></button>
              </section>
              <div v-if="ticket.status === 'KLASTER' && clusterFor(ticket)" class="cluster-pair">
                <div><span class="cluster-label">MIRIP DENGAN</span><strong>{{ relatedTicket(ticket)?.judul || 'Laporan pembanding' }}</strong><small>No. Tiket {{ ticketNumber(relatedTicket(ticket)) }} · {{ relatedTicket(ticket)?.lok || relatedTicket(ticket)?.kat || '' }} · Kemiripan {{ clusterFor(ticket).skor }}%</small></div>
                <div class="cluster-actions"><router-link to="/clustering-tiket" class="merge-action">Gabungkan</router-link><router-link to="/clustering-tiket" class="split-action">Pisahkan</router-link></div>
              </div>
              <footer class="maintenance-card-actions"><router-link v-if="ticket.status === 'KLASTER'" to="/clustering-tiket" class="quiet-action">Lihat detail <span aria-hidden="true">→</span></router-link><button v-else type="button" class="quiet-action" @click="openTicket(ticket)">Lihat detail <span aria-hidden="true">→</span></button><button type="button" class="quiet-action urgency-action" @click="selected = ticket; openEditor('urgency')">Ubah urgensi</button><button v-if="ticket.status !== 'KLASTER' && ticket.status !== 'SELESAI'" type="button" class="progress-action" @click="selected = ticket; openEditor('progress')">＋ Catat progres</button></footer>
            </article>
          </div>
          <p v-else class="group-empty">Tidak ada laporan urgensi {{ group.level.toLowerCase() }} pada kelompok ini.</p>
        </section>
      </div>
      <div v-else-if="visibleTickets.length" class="maintenance-table-scroll">
        <table class="maintenance-table">
          <thead><tr><th scope="col">Laporan / nomor tiket</th><th scope="col">Urgensi sistem</th><th scope="col">Urgensi pelapor</th><th scope="col">Lokasi</th><th scope="col">Status</th><th scope="col">Progres</th><th scope="col"><span class="visually-hidden">Aksi</span></th></tr></thead>
          <tbody>
            <tr v-for="ticket in tableTickets" :key="ticket.id" :class="{ 'table-cluster-row': ticket.status === 'KLASTER' }">
              <td><router-link v-if="ticket.status === 'KLASTER'" to="/clustering-tiket" class="table-ticket-link"><small class="table-ticket-number">No. Tiket {{ ticketNumber(ticket) }}</small><strong>{{ ticket.judul }}</strong><small>{{ ticket.kat }} · {{ ticket.pelapor || 'Pedagang' }}</small><small v-if="relatedTicket(ticket)" class="table-match">Mirip: {{ ticketNumber(relatedTicket(ticket)) }} · {{ relatedTicket(ticket).judul }} · {{ clusterFor(ticket).skor }}%</small></router-link><button v-else class="table-ticket-link" type="button" @click="openTicket(ticket)"><small class="table-ticket-number">No. Tiket {{ ticketNumber(ticket) }}</small><strong>{{ ticket.judul }}</strong><small>{{ ticket.kat }} · {{ ticket.pelapor || 'Pedagang' }}</small><small v-if="mergedReports(ticket).length" class="table-merged-count">{{ mergedReports(ticket).length }} hasil merge: {{ mergedTicketSummary(ticket) }} · lihat detail</small></button></td>
              <td><span class="table-urgency" :class="urgencyTone(ticket.urgSistem)"><i></i>{{ ticket.urgSistem || 'Sedang' }}</span></td>
              <td><span class="reporter-urgency" :class="urgencyTone(ticket.urgUser)">{{ ticket.urgUser || 'Sedang' }}</span></td>
              <td class="table-location">{{ ticket.lok || '—' }}</td>
              <td><span class="ticket-status" :class="`state-${ticket.status.toLowerCase()}`"><i></i>{{ ticket.status === 'KLASTER' ? 'Verifikasi' : ticket.status === 'SELESAI' ? 'Selesai' : ticket.status === 'PROSES' ? 'Perbaikan' : 'Baru' }}</span></td>
              <td class="table-progress-count">{{ ticket.progres?.length || 0 }} <span>{{ ticket.progres?.length === 1 ? 'catatan' : 'catatan' }}</span></td>
              <td class="table-row-actions">
                <router-link v-if="ticket.status === 'KLASTER'" to="/clustering-tiket" class="table-action detail-table-action">Detail</router-link><button v-else type="button" class="table-action detail-table-action" @click="openTicket(ticket)">Detail</button>
                <button type="button" class="table-action" @click="selected = ticket; openEditor('urgency')">Urgensi</button>
                <template v-if="ticket.status === 'KLASTER' && clusterFor(ticket)"><router-link to="/clustering-tiket" class="table-action merge-table-action">Gabung</router-link><router-link to="/clustering-tiket" class="table-action">Pisah</router-link></template>
                <template v-else-if="ticket.status !== 'SELESAI'"><button type="button" class="table-action" @click="selected = ticket; openEditor('progress')">＋ Progres</button><button type="button" class="table-action finish-table-action" :disabled="!ticket.progres?.length" :title="ticket.progres?.length ? 'Tandai laporan selesai' : 'Catat progres terlebih dahulu'" @click="completeTicket(ticket)">Selesai</button></template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="dashboard-empty"><span aria-hidden="true">⌕</span><strong>{{ search ? 'Laporan tidak ditemukan' : `Belum ada laporan ${tabTitle.toLowerCase()}` }}</strong><p>{{ search ? 'Coba kata kunci lain atau hapus pencarian.' : 'Laporan baru akan muncul di kelompok ini.' }}</p><button v-if="search" type="button" @click="search = ''">Hapus pencarian</button></div>
    </section>

    <p class="dashboard-footnote"><span aria-hidden="true">i</span> Urgensi sistem menentukan pengelompokan. Urgensi yang diberikan pedagang tetap ditampilkan untuk bahan pertimbangan.</p>
  </main>

  <Modal :open="!!selected" :title="modalTitle" @close="closeModal">
    <article v-if="selected" class="ticket-modal">
      <template v-if="mode === 'detail'">
        <header class="modal-status-line"><span class="modal-ticket-code">Nomor Tiket · {{ ticketNumber(selected) }}</span><span class="ticket-status" :class="`state-${selected.status.toLowerCase()}`"><i></i>{{ selected.status === 'KLASTER' ? 'Perlu verifikasi klaster' : selected.status === 'SELESAI' ? 'Selesai' : selected.status === 'PROSES' ? 'Dalam perbaikan' : 'Menunggu penanganan' }}</span></header>
        <div class="detail-pills"><span>{{ selected.kat }}</span><span>{{ selected.lok }}</span><span :class="['urgency-pill', urgencyTone(selected.urgSistem)]">Urgensi sistem: {{ selected.urgSistem || 'Sedang' }}</span><span :class="['urgency-pill', urgencyTone(selected.urgUser)]">Dari pelapor: {{ selected.urgUser || 'Sedang' }}</span></div>
        <section class="ticket-description-block"><span class="detail-label">DESKRIPSI LAPORAN</span><p>{{ selected.desk }}</p><small>Pelapor: {{ selected.pelapor || 'Pedagang' }}<template v-if="selected.dibuatPada"> · Dikirim {{ dateLabel(selected.dibuatPada) }}</template></small></section>
        <section v-if="mergedReports(selected).length" class="merged-detail-section"><header><div><span class="detail-label">LAPORAN YANG DIGABUNG</span><p>{{ mergedReports(selected).length }} laporan terkait tiket ini</p></div></header><button v-for="merged in mergedReports(selected)" :key="merged.id" type="button" class="merged-report-link" @click="openMergedComparison(selected, merged)"><span><b>{{ ticketNumber(merged) }}</b><strong>{{ merged.judul }}</strong></span><small>Lihat perbedaan <i aria-hidden="true">→</i></small></button></section>
        <figure v-if="selected.foto" class="report-photo"><img :src="selected.foto" :alt="`Bukti laporan ${selected.judul}`"><figcaption>{{ selected.namaFoto || 'Foto bukti laporan' }}</figcaption></figure>
        <section v-if="selected.alasanUrg || selected.riwayatUrgensi?.length" class="urgency-history"><header><span class="detail-label">RIWAYAT PERUBAHAN URGENSI</span></header><article v-for="entry in selected.riwayatUrgensi || []" :key="entry.id"><strong>{{ entry.dari }} <span>→</span> {{ entry.ke }}</strong><p>{{ entry.alasan }}</p><small>{{ entry.oleh }} · {{ dateLabel(entry.tgl) }}</small></article><article v-if="selected.alasanUrg && !selected.riwayatUrgensi?.length"><strong>Urgensi sistem diperbarui</strong><p>{{ selected.alasanUrg }}</p><small>{{ selected.urgensiDiubahOleh || 'Petugas UPT' }}<template v-if="selected.urgensiDiubahPada"> · {{ dateLabel(selected.urgensiDiubahPada) }}</template></small></article></section>
        <section class="progress-history"><header class="progress-heading"><div><span class="detail-label">RIWAYAT PERBAIKAN</span><h3>{{ selected.progres?.length || 0 }} pembaruan</h3></div><button v-if="selected.status !== 'KLASTER' && selected.status !== 'SELESAI'" class="progress-add-button" type="button" @click="openEditor('progress')">＋ Tambah progres</button></header>
          <div v-if="selected.progres?.length" class="timeline-list"><article v-for="(entry, index) in selected.progres" :key="entry.id || `${entry.t}-${index}`" class="timeline-entry"><span class="timeline-dot" :class="{ latest: index === selected.progres.length - 1 }"></span><div class="timeline-content"><header><strong>{{ entry.oleh || 'Petugas UPT' }}</strong><time>{{ entry.t || dateLabel(entry.dibuatPada) }}</time></header><p>{{ entry.txt }}</p><figure v-if="entry.foto" class="progress-photo"><img :src="entry.foto" :alt="`Bukti progres: ${entry.namaFoto || 'perbaikan'}`"><figcaption>{{ entry.namaFoto || 'Foto bukti progres' }}</figcaption></figure><div v-if="entry.komentar?.length" class="merchant-comments"><strong>{{ entry.komentar.length }} komentar pedagang</strong><p v-for="comment in entry.komentar" :key="comment.id"><b>{{ comment.oleh }}:</b> {{ comment.txt }}</p></div></div></article></div>
          <div v-else class="progress-empty"><span aria-hidden="true">◷</span><div><strong>Belum ada progres perbaikan</strong><p>Catat tindakan pertama agar laporan dapat diselesaikan setelah perbaikan.</p></div></div>
        </section>
        <div v-if="selected.status === 'KLASTER' && clusterFor(selected)" class="modal-cluster-actions"><p>Apakah laporan ini duplikat dari <strong>{{ ticketNumber(relatedTicket(selected)) }} · {{ relatedTicket(selected)?.judul }}</strong>?</p><div><router-link to="/clustering-tiket" class="merge-action">Gabungkan laporan</router-link><router-link to="/clustering-tiket" class="split-action">Pisahkan jadi tiket baru</router-link><router-link to="/clustering-tiket" class="split-action">Lihat di Clustering Tiket →</router-link></div></div>
        <footer class="ticket-modal-actions"><button type="button" class="urgency-edit-button" @click="openEditor('urgency')">Ubah urgensi sistem</button><button v-if="selected.status !== 'KLASTER' && selected.status !== 'SELESAI'" type="button" class="finish-button" :disabled="!selected.progres?.length" :title="selected.progres?.length ? 'Tandai laporan selesai' : 'Catat minimal satu progres terlebih dahulu'" @click="completeTicket(selected)">Tandai selesai <span aria-hidden="true">✓</span></button><p v-if="selected.status === 'SELESAI'" class="completed-note">Diselesaikan {{ dateLabel(selected.diselesaikanPada) }} oleh {{ selected.diselesaikanOleh || 'Petugas UPT' }}.</p></footer>
      </template>

      <template v-else-if="mode === 'merged' && selectedMerged">
        <header class="merged-comparison-intro"><span class="detail-label">LAPORAN HASIL MERGE</span><p>Bandingkan tiket utama dengan laporan yang digabung untuk melihat perbedaan informasi.</p></header>
        <div class="merged-compare-panels">
          <section class="merged-compare-panel"><header><span>TIKET UTAMA</span><b>{{ ticketNumber(selected) }}</b></header><h3>{{ selected.judul }}</h3><p>{{ selected.desk || 'Tidak ada deskripsi laporan.' }}</p><small>{{ selected.kat || 'Kategori tidak dicatat' }} · {{ selected.lok || 'Lokasi tidak dicatat' }}</small><div class="merged-compare-meta"><span>Pelapor <b>{{ selected.pelapor || 'Tidak dicatat' }}</b></span><span>Urgensi sistem <b>{{ selected.urgSistem || 'Sedang' }}</b></span><span>Urgensi pelapor <b>{{ selected.urgUser || 'Sedang' }}</b></span></div><figure v-if="selected.foto"><img :src="selected.foto" :alt="'Bukti ' + selected.judul"><figcaption>{{ selected.namaFoto || 'Foto bukti' }}</figcaption></figure><div v-else class="merged-no-photo">Tidak ada foto bukti</div></section>
          <section class="merged-compare-panel merged-source-panel"><header><span>LAPORAN DIGABUNG</span><b>{{ ticketNumber(selectedMerged) }}</b></header><h3>{{ selectedMerged.judul }}</h3><p>{{ selectedMerged.desk || 'Tidak ada deskripsi laporan.' }}</p><small>{{ selectedMerged.kat || 'Kategori tidak dicatat' }} · {{ selectedMerged.lok || 'Lokasi tidak dicatat' }}</small><div class="merged-compare-meta"><span>Pelapor <b>{{ selectedMerged.pelapor || 'Tidak dicatat' }}</b></span><span>Urgensi sistem <b>{{ selectedMerged.urgSistem || 'Sedang' }}</b></span><span>Urgensi pelapor <b>{{ selectedMerged.urgUser || 'Sedang' }}</b></span></div><figure v-if="selectedMerged.foto"><img :src="selectedMerged.foto" :alt="'Bukti ' + selectedMerged.judul"><figcaption>{{ selectedMerged.namaFoto || 'Foto bukti' }}</figcaption></figure><div v-else class="merged-no-photo">Tidak ada foto bukti</div></section>
        </div>
        <section class="merged-difference-list"><header><div><span class="detail-label">RINGKASAN PERBANDINGAN</span><p>Informasi yang berbeda ditandai agar mudah ditemukan.</p></div></header><article v-for="field in mergedComparisonFields(selected, selectedMerged)" :key="field.label" :class="{ different: field.different }"><strong>{{ field.label }}</strong><span>{{ field.primary }}</span><span>{{ field.merged }}</span><b>{{ field.different ? 'Berbeda' : 'Sama' }}</b></article></section>
        <footer class="merged-comparison-actions"><button type="button" @click="mode = 'detail'; selectedMerged = null">Kembali ke detail tiket utama</button></footer>
      </template>

      <form v-else-if="mode === 'urgency'" class="editor-form" @submit.prevent="saveEditor">
        <div class="editor-ticket-ref"><span>{{ selected.kat }} · {{ selected.lok }}</span><strong>{{ selected.judul }}</strong><small>Urgensi pelapor: <b :class="urgencyTone(selected.urgUser)">{{ selected.urgUser || 'Sedang' }}</b></small></div>
        <label class="editor-field"><span>Urgensi sistem <b>*</b></span><select v-model="urgency" :disabled="isSavingUrgency"><option>Rendah</option><option>Sedang</option><option>Tinggi</option></select><small>Perubahan ini akan memindahkan laporan ke kelompok urgensi yang sesuai.</small></label>
        <label class="editor-field"><span>Alasan perubahan <b>*</b></span><textarea v-model="urgencyReason" :disabled="isSavingUrgency" rows="4" maxlength="500" placeholder="Jelaskan pertimbangan perubahan urgensi berdasarkan kondisi dan dampaknya…" required></textarea><small class="character-count">{{ urgencyReason.length }}/500 karakter</small></label>
        <div v-if="isSavingUrgency" class="progress-save-wrap"><div class="progress-save-bar" role="status" aria-label="Sedang menyimpan perubahan urgensi"><span></span></div><p>Menyimpan perubahan urgensi…</p></div>
        <div class="editor-actions"><button class="secondary-button" type="button" :disabled="isSavingUrgency" @click="mode = 'detail'">Batal</button><button class="save-button" type="submit" :disabled="isSavingUrgency" :aria-busy="isSavingUrgency"><span>{{ isSavingUrgency ? 'Menyimpan…' : 'Simpan urgensi' }}</span><span v-if="isSavingUrgency" class="progress-save-spinner" aria-hidden="true"></span></button></div>
      </form>

      <form v-else class="editor-form" @submit.prevent="saveEditor">
        <div class="editor-ticket-ref"><span>{{ selected.kat }} · {{ selected.lok }}</span><strong>{{ selected.judul }}</strong></div>
        <label class="editor-field"><span>Tanggal perbaikan <b>*</b></span><input v-model="progressDate" class="date-input" type="date" :disabled="isSavingProgress" required><small>Pilih tanggal tindakan perbaikan dilakukan.</small></label>
        <label class="editor-field"><span>Deskripsi perbaikan <b>*</b></span><textarea v-model="progressDescription" :disabled="isSavingProgress" rows="4" maxlength="1000" placeholder="Ceritakan tindakan yang sudah dilakukan dan hasilnya…" required></textarea><small class="character-count">{{ progressDescription.length }}/1000 karakter</small></label>
        <div class="editor-field"><span>Foto / bukti perbaikan <small>(opsional)</small></span><input ref="fileInput" class="proof-input" type="file" accept="image/*" aria-label="Pilih foto bukti perbaikan" :disabled="isSavingProgress" @change="handlePhoto"><small>JPG, PNG, WEBP, atau format gambar lain · Maksimal 8 MB.</small><span v-if="progressPhotoError" class="photo-error" role="alert">{{ progressPhotoError }}</span><div v-if="progressPhoto" class="proof-preview"><img :src="progressPhoto" alt="Pratinjau bukti perbaikan"><div><strong>{{ progressPhotoName }}</strong><small>Bukti siap ditambahkan</small></div><button type="button" aria-label="Hapus foto bukti" :disabled="isSavingProgress" @click="removePhoto">×</button></div></div>
        <div v-if="isSavingProgress" class="progress-save-wrap"><div class="progress-save-bar" role="status" aria-label="Sedang menyimpan progres perbaikan"><span></span></div><p>Menyimpan catatan progres perbaikan…</p></div>
        <div class="editor-actions"><button class="secondary-button" type="button" :disabled="isSavingProgress" @click="mode = 'detail'">Batal</button><button class="save-button" type="submit" :disabled="isSavingProgress" :aria-busy="isSavingProgress"><span>{{ isSavingProgress ? 'Menyimpan…' : 'Simpan progres' }}</span><span v-if="isSavingProgress" class="progress-save-spinner" aria-hidden="true"></span></button></div>
      </form>
    </article>
  </Modal>
</template>

<style scoped>
.maintenance-dashboard { --maint-ink: #263b2d; --maint-muted: #778379; --maint-line: #e3e9e1; --maint-green: #496c4d; display: grid; gap: 19px; width: 100%; max-width: 1240px; margin: 0 auto; }
.dashboard-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 22px; }
.dashboard-eyebrow, .section-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; color: #6d806e; font-size: .65rem; font-weight: 750; letter-spacing: .12em; }
.dashboard-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: #6e966d; }
.dashboard-heading h1 { margin: 0; color: var(--maint-ink); font-size: clamp(1.9rem, 3vw, 2.5rem); }
.dashboard-heading > div > p:last-child { margin-top: 7px; color: var(--maint-muted); font-size: .84rem; }
.attention-indicator { display: flex; align-items: center; gap: 9px; margin-bottom: 4px; padding: 8px 11px; border: 1px solid #f0e7d5; border-radius: 9px; background: #fcfaf5; }
.attention-pulse { width: 8px; height: 8px; border-radius: 50%; background: #bd9450; box-shadow: 0 0 0 4px #f7efdf; }
.attention-indicator > div { display: grid; gap: 1px; }
.attention-indicator strong { color: #775f34; font-size: .88rem; line-height: 1; }
.attention-indicator small { color: #968866; font-size: .63rem; }
.ticket-overview { display: grid; grid-template-columns: 1.05fr repeat(3, 1fr) 1.4fr; align-items: stretch; overflow: hidden; border: 1px solid var(--maint-line); border-radius: 14px; background: #fff; }
.overview-total, .overview-metric { display: flex; min-width: 0; align-items: center; gap: 10px; padding: 15px 16px; border-right: 1px solid var(--maint-line); }
.overview-total { background: #f8faf7; }
.overview-mark { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border: 1px solid #dce7d9; border-radius: 9px; color: #698769; }
.overview-mark svg { width: 18px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.overview-total > div { display: grid; gap: 2px; }
.overview-total strong { color: var(--maint-ink); font-size: 1.1rem; line-height: 1; }
.overview-total div span { color: #849085; font-size: .65rem; }
.overview-metric { position: relative; border-top: 0; border-bottom: 0; border-left: 0; background: #fff; color: #687568; text-align: left; cursor: pointer; transition: background .15s ease; }
.overview-metric:last-of-type { border-right: 0; }
.overview-metric:hover, .overview-metric.selected { background: #fafcf9; }
.overview-metric strong { color: #354a38; font-size: 1.1rem; font-variant-numeric: tabular-nums; }
.overview-metric > span:last-child { font-size: .67rem; }
.metric-dot { width: 7px; height: 7px; flex: none; border-radius: 50%; background: #c49a4b; }
.metric-aktif .metric-dot { background: #739776; }
.metric-selesai .metric-dot { background: #9ba49b; }
.overview-note { display: flex; align-items: center; gap: 8px; padding: 12px 14px; background: #fbfcfa; }
.overview-note > span { display: grid; width: 21px; height: 21px; flex: none; place-items: center; border: 1px solid #e3e9e1; border-radius: 50%; color: #728772; font: 700 .68rem Georgia, serif; }
.overview-note p { color: #788479; font-size: .65rem; line-height: 1.45; }
.work-section { overflow: hidden; border: 1px solid var(--maint-line); border-radius: 15px; background: #fff; }
.work-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; padding: 20px 22px 14px; }
.section-kicker { margin-bottom: 5px; font-size: .58rem; }
.work-heading h2 { color: var(--maint-ink); font-size: 1.22rem; }
.work-heading > div > p:last-child { margin-top: 4px; color: #859087; font-size: .72rem; }
.visible-count { padding: 5px 8px; border-radius: 6px; background: #f2f5f0; color: #687a68; font-size: .67rem; font-weight: 650; white-space: nowrap; }
.work-tools { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 0 22px 13px; border-bottom: 1px solid #edf0eb; }
.status-tabs { display: flex; gap: 5px; }
.status-tabs button { display: inline-flex; min-height: 34px; align-items: center; gap: 7px; padding: 5px 10px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: #788479; font-size: .7rem; font-weight: 600; white-space: nowrap; transition: background .15s ease, color .15s ease, border-color .15s ease; }
.status-tabs button.active { border-color: #dce8da; background: #f2f7f0; color: #456b49; }
.status-tabs button b { display: grid; min-width: 18px; height: 18px; place-items: center; padding-inline: 4px; border-radius: 5px; background: #eef1ec; color: #728073; font-size: .61rem; }
.status-tabs button.active b { background: #e0ebdd; color: #4e714e; }
.ticket-search { display: flex; width: min(100%, 310px); height: 37px; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid #e1e6df; border-radius: 8px; background: #fff; }
.ticket-search:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.ticket-search svg { width: 16px; height: 16px; flex: none; fill: none; stroke: #879187; stroke-width: 1.6; stroke-linecap: round; }
.ticket-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: #3b4d3d; font-size: .73rem; }
.ticket-search input::placeholder { color: #9ba49b; }
.view-switch { display: inline-flex; flex: none; gap: 2px; padding: 3px; border: 1px solid #e2e8e0; border-radius: 8px; background: #fff; }
.view-switch button { min-height: 29px; padding: 4px 9px; border: 0; border-radius: 6px; background: transparent; color: #7d887e; font-size: .66rem; font-weight: 650; transition: background .14s ease, color .14s ease, box-shadow .14s ease; }
.view-switch button.active { background: #edf4eb; color: #456c49; box-shadow: inset 0 0 0 1px #e1eadd; }
.urgency-groups { display: grid; gap: 3px; padding: 16px 21px 20px; }
.urgency-group { min-width: 0; }
.urgency-group-heading { display: flex; align-items: center; gap: 8px; margin: 3px 0 11px; }
.urgency-marker { width: 7px; height: 7px; border-radius: 50%; background: #ba9651; }
.urgency-medium .urgency-marker { background: #d0a552; }
.urgency-low .urgency-marker { background: #779776; }
.urgency-group-heading h3 { color: #526253; font: 650 .77rem var(--f-b); letter-spacing: 0; }
.group-count { display: grid; min-width: 19px; height: 19px; place-items: center; padding-inline: 4px; border-radius: 5px; background: #f3f5f1; color: #7e897f; font-size: .61rem; }
.group-line { height: 1px; flex: 1; background: #edf0eb; }
.ticket-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; margin-bottom: 15px; }
.maintenance-card { min-width: 0; padding: 13px 14px 10px; border: 1px solid #e6ebe4; border-radius: 11px; background: #fff; transition: border-color .15s ease, background .15s ease; }
.maintenance-card:hover { border-color: #d4dfd2; background: #fdfefd; }
.maintenance-card.cluster-card { border-color: #eee5d3; background: #fffefa; }
.maintenance-card-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.severity-badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 7px; border-radius: 6px; font-size: .61rem; font-weight: 700; white-space: nowrap; }
.severity-badge i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.severity-badge.high, .urgency-pill.high { background: #fbefeb; color: #9a5c4d; }
.severity-badge.medium, .urgency-pill.medium { background: #fbf5e7; color: #94743a; }
.severity-badge.low, .urgency-pill.low { background: #edf4eb; color: #577b59; }
.reporter-severity { color: #99a198; font-size: .61rem; white-space: nowrap; }
.reporter-severity b { margin-left: 3px; font-weight: 700; }
.reporter-severity b.high { color: #a26050; }.reporter-severity b.medium { color: #9b7b43; }.reporter-severity b.low { color: #5e805f; }
.ticket-card-main { display: grid; width: 100%; gap: 5px; margin-top: 11px; padding: 0; border: 0; background: transparent; text-align: left; cursor: pointer; }
.ticket-number { display: flex; align-items: center; gap: 6px; color: #7d897e; }
.ticket-number small { color: #9aa49a; font-size: .5rem; font-weight: 750; letter-spacing: .07em; }
.ticket-number b { padding: 3px 6px; border: 1px solid #e7ece5; border-radius: 5px; background: #f8faf7; color: #59715c; font-size: .61rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.ticket-card-kicker { overflow: hidden; color: #899389; font-size: .62rem; text-overflow: ellipsis; white-space: nowrap; }
.ticket-card-kicker i { padding-inline: 3px; color: #b0b8b0; font-style: normal; }
.ticket-card-main > strong { overflow: hidden; color: #314536; font-size: .92rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.ticket-card-description { display: -webkit-box; overflow: hidden; min-height: 2.8em; color: #778379; font-size: .7rem; line-height: 1.4; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.ticket-card-meta { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; padding-top: 9px; border-top: 1px solid #edf0eb; color: #909a91; font-size: .62rem; }
.ticket-status { display: inline-flex; align-items: center; gap: 5px; padding: 4px 6px; border-radius: 5px; background: #f2f4f0; color: #6d796e; font-size: .6rem; font-weight: 650; white-space: nowrap; }
.ticket-status i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.ticket-status.state-klaster { background: #faf4e6; color: #92743c; }.ticket-status.state-proses { background: #edf4eb; color: #557957; }.ticket-status.state-selesai { background: #f0f2ef; color: #727e73; }.ticket-status.state-baru { background: #f2f4f0; color: #748075; }
.merged-report-list { display: grid; gap: 5px; margin-top: 9px; padding: 8px; border: 1px solid #e4ebe1; border-radius: 8px; background: #f8faf7; }
.merged-report-list > header { display: flex; align-items: center; justify-content: space-between; padding: 0 2px 2px; color: #819081; font-size: .54rem; font-weight: 750; letter-spacing: .07em; }
.merged-report-list > header b { display: grid; min-width: 17px; height: 17px; place-items: center; border-radius: 5px; background: #e9f0e6; color: #5b795d; font-size: .57rem; }
.merged-report-link { display: flex; width: 100%; min-width: 0; align-items: center; justify-content: space-between; gap: 8px; padding: 7px 8px; border: 1px solid #e8ede6; border-radius: 6px; background: #fff; color: #5d6d5e; text-align: left; cursor: pointer; }
.merged-report-link:hover { border-color: #d3e0d0; background: #fbfdf9; }
.merged-report-link > span { display: flex; min-width: 0; align-items: center; gap: 7px; }
.merged-report-link > span > b { flex: none; color: #648066; font-size: .59rem; font-variant-numeric: tabular-nums; }
.merged-report-link strong { overflow: hidden; color: #526253; font-size: .65rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.merged-report-link > small { flex: none; color: #668167; font-size: .57rem; }
.merged-report-link i { padding-left: 2px; font-style: normal; }
.cluster-pair { display: grid; gap: 9px; margin-top: 10px; padding: 9px; border: 1px solid #f0e8d9; border-radius: 8px; background: #fdfaf3; }
.cluster-pair > div:first-child { display: grid; gap: 3px; }
.cluster-label { color: #9a875f; font-size: .55rem; font-weight: 750; letter-spacing: .08em; }
.cluster-pair strong { overflow: hidden; color: #5c513c; font-size: .7rem; text-overflow: ellipsis; white-space: nowrap; }
.cluster-pair small { color: #988a6e; font-size: .61rem; }
.cluster-actions { display: flex; gap: 7px; }
.merge-action, .split-action { display: inline-flex; align-items: center; min-height: 29px; padding: 5px 8px; border: 1px solid #dce8da; border-radius: 6px; background: #fff; color: #527557; font-size: .64rem; font-weight: 650; text-decoration: none; transition: background .14s ease, border-color .14s ease; }
.merge-action:hover { border-color: #cbdcc8; background: #f2f7f0; }
.split-action { border-color: #e5e9e2; color: #69776a; }
.split-action:hover { background: #f3f5f1; }
.maintenance-card-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; margin-top: 8px; }
.quiet-action { display: inline-flex; min-height: 28px; align-items: center; padding: 4px 6px; border: 0; border-radius: 5px; background: transparent; color: #648065; font-size: .64rem; font-weight: 650; text-decoration: none; }
.quiet-action:hover { background: #f1f5ef; }
.urgency-action { margin-left: auto; color: #7a867b; font-weight: 550; }
.progress-action { min-height: 29px; margin-left: auto; padding: 5px 8px; border: 1px solid #dce8da; border-radius: 6px; background: #f9fbf8; color: #4d714f; font-size: .64rem; font-weight: 650; }
.progress-action:hover { background: #edf4eb; }
.group-empty { margin: 0 0 15px; padding: 11px 12px; border: 1px dashed #e5eae3; border-radius: 8px; color: #969f96; font-size: .69rem; }
.maintenance-table-scroll { overflow: auto; border-top: 1px solid #edf0eb; }
.maintenance-table { width: 100%; min-width: 1080px; border-collapse: collapse; text-align: left; }
.maintenance-table th { padding: 11px 12px; border-bottom: 1px solid #e7ece5; background: #fafbf9; color: #899389; font-size: .58rem; font-weight: 750; letter-spacing: .07em; text-transform: uppercase; white-space: nowrap; }
.maintenance-table td { padding: 11px 12px; border-bottom: 1px solid #edf0eb; color: #687469; font-size: .68rem; white-space: nowrap; }
.maintenance-table tbody tr { transition: background .14s ease; }
.maintenance-table tbody tr:hover { background: #fafcf9; }
.maintenance-table tbody tr:last-child td { border-bottom: 0; }
.maintenance-table .table-cluster-row { background: #fffefa; }
.maintenance-table .table-cluster-row:hover { background: #fdfaf3; }
.table-ticket-link { display: grid; min-width: 220px; gap: 3px; padding: 0; border: 0; background: transparent; text-align: left; text-decoration: none; cursor: pointer; }
.table-ticket-link strong { overflow: hidden; max-width: 290px; color: #344839; font-size: .74rem; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.table-ticket-link small { overflow: hidden; max-width: 300px; color: #899389; font-size: .62rem; text-overflow: ellipsis; white-space: nowrap; }
.table-ticket-link .table-ticket-number { color: #5d795f; font-size: .57rem; font-weight: 700; }
.table-ticket-link .table-match { color: #927a4c; }
.table-ticket-link .table-merged-count { color: #5e7d60; font-weight: 650; }
.table-urgency { display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px; border-radius: 6px; font-size: .64rem; font-weight: 700; }
.table-urgency i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.table-urgency.high { background: #fbefeb; color: #9a5c4d; }.table-urgency.medium { background: #fbf5e7; color: #94743a; }.table-urgency.low { background: #edf4eb; color: #577b59; }
.reporter-urgency { font-size: .68rem; font-weight: 650; }
.reporter-urgency.high { color: #9a5c4d; }.reporter-urgency.medium { color: #94743a; }.reporter-urgency.low { color: #577b59; }
.table-location { color: #778379 !important; }
.table-progress-count { color: #516353 !important; font-variant-numeric: tabular-nums; font-weight: 650; }
.table-progress-count span { color: #929b92; font-size: .62rem; font-weight: 450; }
.table-row-actions { white-space: nowrap; }
.table-action { display: inline-flex; min-height: 27px; align-items: center; padding: 4px 6px; border: 1px solid transparent; border-radius: 5px; background: transparent; color: #637b64; font-size: .61rem; font-weight: 650; text-decoration: none; transition: background .14s ease, border-color .14s ease; }
.table-action:hover:not(:disabled) { border-color: #e0e9de; background: #f5f8f3; }
.table-action.detail-table-action { color: #4f7252; }
.table-action.merge-table-action { border-color: #dce8da; background: #f7faf6; }
.table-action.finish-table-action { color: #59765a; }
.table-action:disabled { cursor: not-allowed; opacity: .43; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
.dashboard-empty { display: grid; justify-items: center; gap: 7px; padding: 48px 18px; text-align: center; }
.dashboard-empty > span { color: #819281; font-size: 2rem; line-height: 1; }
.dashboard-empty strong { color: #3e5141; font-size: .95rem; }
.dashboard-empty p { max-width: 40ch; color: #879187; font-size: .72rem; }
.dashboard-empty button { margin-top: 4px; padding: 6px 9px; border: 0; border-radius: 6px; background: #f1f5ef; color: #527557; font-size: .69rem; font-weight: 650; }
.dashboard-footnote { display: flex; align-items: flex-start; gap: 7px; color: #899389; font-size: .68rem; }
.dashboard-footnote span { color: #718a72; font-weight: 750; }
.ticket-modal { display: grid; gap: 14px; }
.modal-status-line { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.modal-ticket-code { color: #879287; font-size: .67rem; font-weight: 700; letter-spacing: .04em; }
.detail-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.detail-pills > span { padding: 5px 7px; border: 1px solid #e6ebe4; border-radius: 6px; background: #fafbf9; color: #647165; font-size: .64rem; }
.detail-pills .urgency-pill { border-color: transparent; }
.ticket-description-block { display: grid; gap: 6px; padding: 13px; border: 1px solid #e8ede6; border-radius: 9px; background: #fcfdfb; }
.detail-label { color: #929c92; font-size: .57rem; font-weight: 750; letter-spacing: .08em; }
.ticket-description-block p { color: #4f5f51; font-size: .77rem; line-height: 1.55; white-space: pre-wrap; }
.ticket-description-block small { color: #939c93; font-size: .65rem; }
.merged-detail-section { display: grid; gap: 6px; padding: 11px; border: 1px solid #e3ebe0; border-radius: 9px; background: #f8faf7; }
.merged-detail-section > header p { margin-top: 3px; color: #869186; font-size: .64rem; }
.merged-comparison-intro { display: grid; gap: 4px; padding: 11px; border: 1px solid #e4ebe1; border-radius: 8px; background: #f8faf7; }
.merged-comparison-intro p { color: #768276; font-size: .7rem; line-height: 1.45; }
.merged-compare-panels { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.merged-compare-panel { display: grid; align-content: start; gap: 7px; min-width: 0; padding: 11px; border: 1px solid #e5ebe3; border-radius: 9px; background: #fff; }
.merged-source-panel { background: #fcfdfb; }
.merged-compare-panel > header { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.merged-compare-panel > header span { color: #819081; font-size: .54rem; font-weight: 750; letter-spacing: .07em; }
.merged-compare-panel > header b { color: #5c795e; font-size: .61rem; }
.merged-compare-panel h3 { color: #3f5242; font-size: .81rem; line-height: 1.35; }
.merged-compare-panel > p { color: #687669; font-size: .68rem; line-height: 1.5; white-space: pre-wrap; }
.merged-compare-panel > small { color: #879287; font-size: .61rem; line-height: 1.4; }
.merged-compare-meta { display: grid; gap: 5px; padding-top: 7px; border-top: 1px solid #edf0eb; }
.merged-compare-meta > span { display: flex; justify-content: space-between; gap: 8px; color: #909990; font-size: .59rem; }
.merged-compare-meta b { color: #5b6b5c; font-weight: 650; text-align: right; }
.merged-compare-panel figure { overflow: hidden; margin: 0; border: 1px solid #e7ece5; border-radius: 7px; }
.merged-compare-panel figure img { display: block; width: 100%; max-height: 170px; object-fit: cover; }
.merged-compare-panel figure figcaption { padding: 5px 7px; color: #849084; font-size: .58rem; }
.merged-no-photo { display: grid; min-height: 48px; place-items: center; border: 1px dashed #e1e7df; border-radius: 7px; color: #9aa39a; font-size: .6rem; }
.merged-difference-list { overflow: hidden; border: 1px solid #e5ebe3; border-radius: 9px; }
.merged-difference-list > header { padding: 10px; border-bottom: 1px solid #edf0eb; background: #fafbf9; }
.merged-difference-list > header p { margin-top: 3px; color: #879187; font-size: .63rem; }
.merged-difference-list article { display: grid; grid-template-columns: 110px minmax(0, 1fr) minmax(0, 1fr) 58px; gap: 8px; align-items: start; padding: 8px 10px; border-bottom: 1px solid #f0f2ee; color: #687569; font-size: .62rem; line-height: 1.45; }
.merged-difference-list article:last-child { border-bottom: 0; }
.merged-difference-list article.different { background: #fffaf1; }
.merged-difference-list article > strong { color: #526253; font-weight: 650; }
.merged-difference-list article > span { overflow-wrap: anywhere; white-space: pre-wrap; }
.merged-difference-list article > b { justify-self: end; padding: 3px 5px; border-radius: 5px; background: #edf4eb; color: #597a5b; font-size: .53rem; }
.merged-difference-list article.different > b { background: #faf0df; color: #92743c; }
.merged-comparison-actions { display: flex; justify-content: flex-end; }
.merged-comparison-actions button { min-height: 34px; padding: 6px 10px; border: 1px solid #dfe7dc; border-radius: 7px; background: #fff; color: #57745a; font-size: .66rem; font-weight: 650; }
.report-photo { margin: 0; overflow: hidden; border: 1px solid #e7ece5; border-radius: 9px; background: #f7f9f6; }
.report-photo img { display: block; width: 100%; max-height: 240px; object-fit: cover; }
.report-photo figcaption { padding: 7px 10px; color: #7b877c; font-size: .65rem; }
.urgency-history { display: grid; gap: 8px; padding: 12px; border: 1px solid #e9ede7; border-radius: 9px; }
.urgency-history article { display: grid; gap: 3px; padding-top: 7px; border-top: 1px solid #eff1ed; }
.urgency-history article strong { color: #526553; font-size: .72rem; }
.urgency-history article strong span { padding-inline: 4px; color: #98a198; }
.urgency-history article p { color: #707c71; font-size: .71rem; line-height: 1.45; }
.urgency-history article small { color: #9aa39a; font-size: .62rem; }
.progress-history { padding-top: 2px; }
.progress-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
.progress-heading h3 { margin-top: 3px; color: #354a38; font-size: .9rem; }
.progress-add-button { min-height: 31px; padding: 5px 8px; border: 1px solid #dce8da; border-radius: 7px; background: #f8fbf7; color: #4d714f; font-size: .66rem; font-weight: 650; }
.progress-add-button:hover { background: #edf4eb; }
.timeline-list { display: grid; gap: 0; }
.timeline-entry { display: grid; grid-template-columns: 18px minmax(0, 1fr); gap: 8px; }
.timeline-dot { position: relative; display: flex; justify-content: center; padding-top: 7px; }
.timeline-dot::before { width: 7px; height: 7px; border: 2px solid #bac7b8; border-radius: 50%; background: #fff; content: ''; }
.timeline-dot.latest::before { border-color: #6d926e; background: #6d926e; box-shadow: 0 0 0 3px #e9f1e7; }
.timeline-dot::after { position: absolute; top: 17px; bottom: -1px; width: 1px; background: #e3e9e1; content: ''; }
.timeline-entry:last-child .timeline-dot::after { display: none; }
.timeline-content { min-width: 0; padding: 0 0 13px; }
.timeline-content > header { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.timeline-content > header strong { color: #435546; font-size: .71rem; }
.timeline-content time { color: #9aa39a; font-size: .61rem; white-space: nowrap; }
.timeline-content > p { margin-top: 4px; color: #69766a; font-size: .72rem; line-height: 1.5; white-space: pre-wrap; }
.progress-photo { margin: 8px 0 0; overflow: hidden; border: 1px solid #e6ebe4; border-radius: 8px; background: #f8faf7; }
.progress-photo img { display: block; width: 100%; max-height: 190px; object-fit: cover; }
.progress-photo figcaption { padding: 6px 8px; color: #879187; font-size: .62rem; }
.merchant-comments { display: grid; gap: 5px; margin-top: 7px; padding: 8px 10px; border-left: 2px solid #dce8da; border-radius: 0 7px 7px 0; background: #f7faf6; }
.merchant-comments > strong { color: #607560; font-size: .65rem; }
.merchant-comments p { color: #778379; font-size: .68rem; line-height: 1.4; }
.merchant-comments b { color: #566a57; }
.progress-empty { display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px dashed #e1e7df; border-radius: 8px; background: #fafcf9; }
.progress-empty > span { display: grid; width: 28px; height: 28px; flex: none; place-items: center; border: 1px solid #e4ebe2; border-radius: 8px; color: #7e927f; }
.progress-empty strong { color: #526354; font-size: .7rem; }
.progress-empty p { margin-top: 3px; color: #8c968d; font-size: .65rem; line-height: 1.4; }
.modal-cluster-actions { display: grid; gap: 9px; padding: 11px; border: 1px solid #eee5d3; border-radius: 8px; background: #fdfaf3; }
.modal-cluster-actions p { color: #817250; font-size: .7rem; }
.modal-cluster-actions p strong { color: #5f543f; }
.modal-cluster-actions > div { display: flex; flex-wrap: wrap; gap: 7px; }
.ticket-modal-actions { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding-top: 12px; border-top: 1px solid #edf0eb; }
.urgency-edit-button, .finish-button { min-height: 35px; padding: 6px 10px; border: 1px solid #e2e8e0; border-radius: 7px; background: #fff; color: #58725a; font-size: .68rem; font-weight: 650; }
.urgency-edit-button:hover { background: #f7faf6; }
.finish-button { border-color: #496c4d; background: #496c4d; color: #fff; }
.finish-button:hover:not(:disabled) { background: #3e5f42; }
.finish-button:disabled { cursor: not-allowed; opacity: .45; }
.completed-note { color: #79867a; font-size: .67rem; }
.editor-form { display: grid; gap: 14px; }
.editor-ticket-ref { display: grid; gap: 3px; padding: 10px 11px; border: 1px solid #e8ede6; border-radius: 8px; background: #fafcf9; }
.editor-ticket-ref span { color: #879287; font-size: .63rem; }
.editor-ticket-ref strong { color: #405343; font-size: .8rem; }
.editor-ticket-ref small { margin-top: 2px; color: #899389; font-size: .66rem; }
.editor-ticket-ref small b.high { color: #9a5c4d; }.editor-ticket-ref small b.medium { color: #94743a; }.editor-ticket-ref small b.low { color: #577b59; }
.editor-field { display: grid; gap: 6px; color: #4b5d4d; font-size: .74rem; font-weight: 650; }
.editor-field > span > b { color: #a96758; }
.editor-field > span > small { color: #929b92; font-size: .65rem; font-weight: 450; }
.editor-field select, .editor-field textarea, .editor-field .proof-input, .editor-field .date-input { width: 100%; min-height: 42px; padding: 9px 10px; border: 1px solid #e0e6de; border-radius: 8px; background: #fff; color: #3d4f3f; font: inherit; font-size: .74rem; }
.editor-field textarea { min-height: 94px; resize: vertical; line-height: 1.5; }
.editor-field select:focus, .editor-field textarea:focus, .editor-field .proof-input:focus, .editor-field .date-input:focus { border-color: #88a887; outline: 3px solid #edf4eb; }
.editor-field > small { color: #929b92; font-size: .63rem; font-weight: 450; }
.character-count { justify-self: end; font-variant-numeric: tabular-nums; }
.photo-error { color: #a45f52 !important; }
.proof-preview { display: flex; align-items: center; gap: 8px; padding: 7px; border: 1px solid #e5ebe3; border-radius: 8px; background: #fafcf9; }
.proof-preview img { width: 48px; height: 48px; flex: none; border-radius: 6px; object-fit: cover; }
.proof-preview > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.proof-preview strong { overflow: hidden; color: #506251; font-size: .66rem; text-overflow: ellipsis; white-space: nowrap; }
.proof-preview small { color: #8b958b; font-size: .61rem; }
.proof-preview button { width: 25px; height: 25px; border: 1px solid #e6ebe4; border-radius: 6px; background: #fff; color: #798579; font-size: 1rem; }
.editor-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px; }
.secondary-button, .save-button { min-height: 38px; padding: 7px 12px; border: 1px solid #e0e6de; border-radius: 8px; background: #fff; color: #5f705f; font-size: .72rem; font-weight: 650; }
.save-button { border-color: #496c4d; background: #496c4d; color: #fff; }
.editor-actions button:disabled,.proof-preview button:disabled { opacity: .7; cursor: wait; }
.progress-save-wrap { display: grid; gap: 7px; }
.progress-save-bar { height: 5px; overflow: hidden; border-radius: 999px; background: #e6eee4; }
.progress-save-bar > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #496c4d, #8aaa75); transform: scaleX(0); transform-origin: left; animation: progress-save-fill 1.1s ease-out forwards; }
.progress-save-wrap p { color: #527657; font-size: .68rem; font-weight: 650; }
.progress-save-spinner { display: inline-block; width: 13px; height: 13px; margin-left: 6px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: progress-save-spin .65s linear infinite; }
@keyframes progress-save-fill { to { transform: scaleX(1); } }
@keyframes progress-save-spin { to { transform: rotate(360deg); } }
.secondary-button:hover { background: #f7faf6; }.save-button:hover { background: #3e5f42; }
@media (max-width: 1000px) {
  .ticket-overview { grid-template-columns: 1fr 1fr 1fr 1fr; }
  .overview-note { grid-column: 1 / -1; border-top: 1px solid var(--maint-line); }
  .overview-metric:nth-of-type(3) { border-right: 0; }
}
@media (max-width: 760px) {
  .maintenance-dashboard { gap: 15px; }
  .dashboard-heading { align-items: flex-start; flex-direction: column; gap: 13px; }
  .attention-indicator { margin: 0; }
  .ticket-overview { grid-template-columns: 1fr 1fr; }
  .overview-total, .overview-metric { min-height: 65px; padding: 12px; border-bottom: 1px solid var(--maint-line); }
  .overview-total, .overview-metric:nth-of-type(2) { border-right: 1px solid var(--maint-line); }
  .overview-metric:nth-of-type(3), .overview-metric:nth-of-type(4) { border-right: 0; }
  .overview-note { grid-column: 1 / -1; }
  .work-heading { padding: 17px 15px 12px; }
  .work-tools { align-items: stretch; flex-direction: column; padding: 0 15px 12px; }
  .status-tabs { max-width: 100%; overflow-x: auto; }
  .status-tabs button { padding-inline: 8px; }
  .ticket-search { width: 100%; }
  .view-switch { align-self: flex-start; }
  .urgency-groups { padding: 13px 13px 17px; }
  .ticket-grid { grid-template-columns: 1fr; }
  .merged-compare-panels { grid-template-columns: 1fr; }
  .merged-difference-list article { grid-template-columns: minmax(0, 1fr) auto; }
  .merged-difference-list article > strong { grid-column: 1 / -1; }
  .merged-difference-list article > span { grid-column: 1 / -1; }
  .merged-difference-list article > b { grid-column: 2; grid-row: 1; }
}
@media (max-width: 460px) {
  .work-heading { align-items: flex-start; flex-direction: column; gap: 8px; }
  .maintenance-card { padding-inline: 11px; }
  .maintenance-card-top { align-items: flex-start; flex-direction: column; gap: 6px; }
  .reporter-severity { align-self: flex-end; margin-top: -22px; }
  .ticket-modal-actions { align-items: stretch; flex-direction: column; }
  .urgency-edit-button, .finish-button { width: 100%; }
  .editor-actions { flex-direction: column-reverse; }
  .secondary-button, .save-button { width: 100%; }
}
@media (prefers-reduced-motion: reduce) { .overview-metric, .status-tabs button, .maintenance-card, .quiet-action, .progress-action, .merge-action, .split-action { transition: none; } }
</style>
