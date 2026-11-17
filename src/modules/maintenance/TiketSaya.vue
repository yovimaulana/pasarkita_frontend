<script setup>
import { ref, computed, reactive } from 'vue'
import { db } from '@/services/store'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'

const { user } = useAuth()
const selectedTicket = ref(null)
const activePhotoIndex = ref(0)
const activeFilter = ref('SEMUA')
const ticketQuery = ref('')
const commentDrafts = reactive({})
const filterOptions = [
  { value: 'SEMUA', label: 'Semua tiket' },
  { value: 'KLASTER', label: 'Dalam verifikasi' },
  { value: 'AKTIF', label: 'Dalam penanganan' },
  { value: 'SELESAI', label: 'Selesai' }
]
const statusInfo = {
  KLASTER: { label: 'Dalam verifikasi', tone: 'review', caption: 'Laporan sedang diperiksa oleh petugas.' },
  BARU: { label: 'Diterima', tone: 'received', caption: 'Laporan sudah diterima dan menunggu pemeriksaan.' },
  PROSES: { label: 'Dalam penanganan', tone: 'progress', caption: 'Petugas sedang menangani laporan Anda.' },
  SELESAI: { label: 'Selesai', tone: 'done', caption: 'Penanganan laporan telah diselesaikan.' },
  DIGABUNG: { label: 'Digabung', tone: 'merged', caption: 'Laporan digabungkan dengan tiket serupa.' }
}
const normalizeName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const ticketTimestamp = ticket => {
  if (ticket.dibuatPada) return new Date(ticket.dibuatPada).getTime() || 0
  const parsed = Date.parse(ticket.progres?.at(-1)?.t || '')
  return Number.isNaN(parsed) ? 0 : parsed
}
const allTickets = computed(() => db.tiket
  .filter(ticket => normalizeName(ticket.pelapor) === normalizeName(user.value?.nama))
  .filter(ticket => {
    const query = ticketQuery.value.trim().toLocaleLowerCase('id')
    return !query || `${ticket.nomorTiket || ticket.id} ${ticket.judul} ${ticket.lok}`.toLocaleLowerCase('id').includes(query)
  })
  .slice()
  .sort((a, b) => ticketTimestamp(b) - ticketTimestamp(a)))
const visibleTickets = computed(() => activeFilter.value === 'SEMUA'
  ? allTickets.value
  : activeFilter.value === 'AKTIF'
    ? allTickets.value.filter(ticket => ['BARU', 'PROSES'].includes(ticket.status))
    : allTickets.value.filter(ticket => ticket.status === activeFilter.value))
const countStatus = status => allTickets.value.filter(ticket => ticket.status === status).length
const countActive = computed(() => allTickets.value.filter(ticket => ['BARU', 'PROSES', 'KLASTER'].includes(ticket.status)).length)
const status = ticket => statusInfo[ticket.status] || statusInfo.BARU
const urgencyClass = urgency => ({ Rendah: 'low', Sedang: 'medium', Tinggi: 'high' })[urgency] || 'medium'
const progressKey = (progress, index) => `${selectedTicket.value?.id}-${progress.id || index}`
const progressComments = (progress, index) => {
  if (!Array.isArray(progress.komentar)) progress.komentar = []
  return progress.komentar
}
const openTicket = ticket => {
  ticket.progres.forEach(progress => { if (!Array.isArray(progress.komentar)) progress.komentar = [] })
  activePhotoIndex.value = 0
  selectedTicket.value = ticket
}
const ticketPhotos = computed(() => {
  const ticket = selectedTicket.value
  if (!ticket) return []
  if (Array.isArray(ticket.fotos) && ticket.fotos.length) return ticket.fotos.filter(Boolean)
  return ticket.foto ? [ticket.foto] : []
})
const activePhoto = computed(() => ticketPhotos.value[activePhotoIndex.value] || '')
const activePhotoName = computed(() => {
  const ticket = selectedTicket.value
  if (!ticket) return 'Lampiran foto laporan'
  if (Array.isArray(ticket.namaFotos) && ticket.namaFotos[activePhotoIndex.value]) return ticket.namaFotos[activePhotoIndex.value]
  return activePhotoIndex.value === 0 ? (ticket.namaFoto || 'Lampiran foto laporan') : `Foto bukti ${activePhotoIndex.value + 1}`
})
const showPreviousPhoto = () => {
  if (ticketPhotos.value.length < 2) return
  activePhotoIndex.value = (activePhotoIndex.value - 1 + ticketPhotos.value.length) % ticketPhotos.value.length
}
const showNextPhoto = () => {
  if (ticketPhotos.value.length < 2) return
  activePhotoIndex.value = (activePhotoIndex.value + 1) % ticketPhotos.value.length
}
const formatDate = date => {
  if (!date) return ''
  const parsed = new Date(date)
  return Number.isNaN(parsed.getTime()) ? date : parsed.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
}
const latestUpdate = ticket => ticket.progres?.length ? ticket.progres[ticket.progres.length - 1] : null
const postComment = (progress, index) => {
  const key = progressKey(progress, index)
  const text = (commentDrafts[key] || '').trim()
  if (!text) return
  progressComments(progress, index).push({ id: Date.now(), oleh: user.value?.nama || 'Pedagang', txt: text, tgl: new Date().toISOString() })
  commentDrafts[key] = ''
  toast('Komentar berhasil ditambahkan pada progres ini.')
}
</script>

<template>
  <div class="my-tickets-page">
    <header class="tickets-heading">
      <div>
        <p class="tickets-eyebrow"><span></span> PUSAT PEMANTAUAN LAPORAN</p>
        <h1>Tiket saya</h1>
        <p>Pantau setiap langkah penanganan fasilitas pasar dan berdiskusi langsung pada pembaruan dari petugas.</p>
      </div>
      <router-link class="btn alt report-new-link" to="/lapor-kerusakan"><span aria-hidden="true">＋</span>Laporkan kerusakan</router-link>
    </header>

    <section class="ticket-overview" aria-label="Ringkasan tiket kerusakan">
      <div class="ticket-metric"><strong>{{ allTickets.length }}</strong><span>Total laporan</span></div>
      <div class="ticket-overview-divider"></div>
      <div class="ticket-metric"><strong>{{ countActive }}</strong><span>Perlu dipantau</span></div>
      <div class="ticket-overview-divider"></div>
      <div class="ticket-metric"><strong>{{ countStatus('SELESAI') }}</strong><span>Sudah selesai</span></div>
      <div class="overview-live-note"><i></i>Status mengikuti pembaruan UPT Pasar</div>
    </section>

    <section class="tickets-section" aria-label="Daftar laporan kerusakan">
      <header class="tickets-section-heading"><div><h2>Riwayat laporan</h2><p>Pilih tiket untuk melihat detail progres dan memberikan komentar.</p></div><div class="tickets-heading-actions"><label class="ticket-search"><span aria-hidden="true">⌕</span><input v-model="ticketQuery" type="search" placeholder="Cari nomor tiket" aria-label="Cari nomor tiket"></label><span class="tickets-count">{{ visibleTickets.length }} tiket</span></div></header>
      <nav class="ticket-filters" aria-label="Filter tiket berdasarkan status">
        <button v-for="filter in filterOptions" :key="filter.value" type="button" :class="['ticket-filter', { active: activeFilter === filter.value }]" :aria-pressed="activeFilter === filter.value" @click="activeFilter = filter.value">
          {{ filter.label }}<span v-if="filter.value === 'AKTIF' && countActive">{{ countActive }}</span>
        </button>
      </nav>

      <div v-if="visibleTickets.length" class="ticket-list">
        <button v-for="ticket in visibleTickets" :key="ticket.id" type="button" class="ticket-row" @click="openTicket(ticket)">
          <span :class="['ticket-kind-icon', status(ticket).tone]" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 20H3L12 3Z"></path><path d="M12 9v5m0 3h.01"></path></svg></span>
          <span class="ticket-row-content">
            <span class="ticket-row-title"><strong>{{ ticket.judul }}</strong><span :class="['ticket-state', status(ticket).tone]"><i></i>{{ status(ticket).label }}</span></span>
            <span class="ticket-row-meta"><span class="ticket-number">{{ ticket.nomorTiket || ticket.id }}</span><i></i><span>{{ ticket.kat }}</span><i></i><span>{{ ticket.lok }}</span><i></i><span :class="['urgency-label', urgencyClass(ticket.urgUser)]">{{ ticket.urgUser || 'Sedang' }} urgensi</span></span>
            <span class="ticket-row-latest"><span class="latest-mark" aria-hidden="true">↳</span>{{ latestUpdate(ticket)?.txt || status(ticket).caption }}</span>
          </span>
          <span class="ticket-row-trailing"><span v-if="ticket.foto" class="attachment-count" aria-label="Ada foto bukti"><svg viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="2"></rect><circle cx="7" cy="8" r="1.3"></circle><path d="m4 14 4-4 3 3 2-2 3 3"></path></svg></span><span class="ticket-updates">{{ ticket.progres?.length || 0 }} {{ ticket.progres?.length === 1 ? 'pembaruan' : 'pembaruan' }}</span><span class="row-chevron" aria-hidden="true">→</span></span>
        </button>
      </div>

      <div v-else class="tickets-empty">
        <span class="empty-ticket-art" aria-hidden="true"><svg viewBox="0 0 100 90"><path d="M15 74h70M22 74V37h56v37M18 37h64L75 22H25L18 37Z"></path><path d="M29 37v8h42v-8M34 45v29m16-29v29m16-29v29"></path><circle cx="50" cy="59" r="5"></circle></svg></span>
        <span class="empty-ticket-eyebrow">{{ activeFilter === 'SEMUA' ? 'SEMUA TERJAGA' : 'FILTER TIKET' }}</span>
        <h3>{{ activeFilter === 'SEMUA' ? 'Belum ada laporan kerusakan' : 'Tidak ada tiket pada status ini' }}</h3>
        <p>{{ activeFilter === 'SEMUA' ? 'Saat menemukan kerusakan fasilitas pasar, kirim laporan agar petugas dapat segera menindaklanjuti.' : 'Pilih filter lain untuk melihat tiket Anda.' }}</p>
        <router-link v-if="activeFilter === 'SEMUA'" class="btn alt" to="/lapor-kerusakan">Buat laporan pertama <span aria-hidden="true">→</span></router-link>
        <button v-else type="button" class="empty-reset" @click="activeFilter = 'SEMUA'">Lihat semua tiket</button>
      </div>
    </section>
    <p class="tickets-footnote"><span aria-hidden="true">i</span>Anda dapat membalas setiap pembaruan pada detail tiket agar petugas mendapat informasi tambahan.</p>
  </div>

  <Modal :open="!!selectedTicket" :title="selectedTicket?.judul" @close="selectedTicket = null">
    <article v-if="selectedTicket" class="ticket-detail">
      <header class="detail-status-banner" :class="status(selectedTicket).tone">
        <span class="detail-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 20H3L12 3Z"></path><path d="M12 9v5m0 3h.01"></path></svg></span>
        <div><strong>{{ status(selectedTicket).label }}</strong><p>{{ status(selectedTicket).caption }}</p></div>
        <span :class="['urgency-badge', urgencyClass(selectedTicket.urgUser)]">{{ selectedTicket.urgUser || 'Sedang' }}</span>
      </header>
      <section class="detail-overview">
        <div class="detail-badges"><span class="detail-category">{{ selectedTicket.kat }}</span><span class="detail-dot">·</span><span class="detail-location">⌖ {{ selectedTicket.lok }}</span></div>
        <p class="detail-description">{{ selectedTicket.desk }}</p>
        <p v-if="selectedTicket.dibuatPada" class="ticket-created">Dilaporkan {{ new Date(selectedTicket.dibuatPada).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' }) }}</p>
        <figure v-if="ticketPhotos.length" class="ticket-evidence">
          <div class="ticket-gallery-stage">
            <img :src="activePhoto" :alt="`Foto bukti ${activePhotoIndex + 1} laporan ${selectedTicket.judul}`">
            <template v-if="ticketPhotos.length > 1">
              <button type="button" class="gallery-arrow previous" aria-label="Lihat foto sebelumnya" @click="showPreviousPhoto">‹</button>
              <button type="button" class="gallery-arrow next" aria-label="Lihat foto berikutnya" @click="showNextPhoto">›</button>
              <span class="gallery-counter">{{ activePhotoIndex + 1 }} / {{ ticketPhotos.length }}</span>
            </template>
          </div>
          <div v-if="ticketPhotos.length > 1" class="gallery-thumbnails" aria-label="Pilih foto bukti">
            <button v-for="(photo, index) in ticketPhotos" :key="`${photo}-${index}`" type="button" :class="{ active: activePhotoIndex === index }" :aria-label="`Lihat foto ${index + 1}`" :aria-pressed="activePhotoIndex === index" @click="activePhotoIndex = index">
              <img :src="photo" :alt="`Miniatur foto bukti ${index + 1}`">
            </button>
          </div>
          <figcaption><strong>{{ ticketPhotos.length }} foto bukti</strong><span>{{ activePhotoName }}</span></figcaption>
        </figure>
      </section>

      <section class="progress-section">
        <header class="detail-section-heading"><div><span class="detail-section-kicker">PEMANTAUAN</span><h3>Progres penanganan</h3></div><span class="progress-count">{{ selectedTicket.progres?.length || 0 }} pembaruan</span></header>
        <div v-if="selectedTicket.progres?.length" class="progress-timeline">
          <article v-for="(progress, index) in selectedTicket.progres" :key="progress.id || `${progress.t}-${index}`" class="progress-entry">
            <span class="timeline-marker" :class="{ latest: index === selectedTicket.progres.length - 1 }"><span></span></span>
            <div class="progress-entry-content">
              <header class="progress-entry-header"><div><strong>{{ progress.oleh }}</strong><span class="staff-role">{{ /UPT/i.test(progress.oleh) ? 'UPT Pasar' : 'Petugas pasar' }}</span></div><time>{{ progress.t }}</time></header>
              <p class="progress-description">{{ progress.txt }}</p>
              <figure v-if="progress.foto" class="progress-photo"><img :src="progress.foto" alt="Foto bukti progres perbaikan"><figcaption>{{ progress.namaFoto || 'Foto progres perbaikan' }}</figcaption></figure>

              <div class="progress-comments">
                <span class="comment-heading"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4h14v10H9l-4 3v-3H3z"></path></svg>{{ progressComments(progress, index).length ? `Diskusi (${progressComments(progress, index).length})` : 'Diskusi progres' }}</span>
                <div v-if="progressComments(progress, index).length" class="comment-thread">
                  <article v-for="comment in progressComments(progress, index)" :key="comment.id" class="progress-comment"><span class="comment-avatar" aria-hidden="true">{{ (comment.oleh || 'P').charAt(0).toUpperCase() }}</span><div><header><strong>{{ comment.oleh }}</strong><time v-if="comment.tgl">{{ new Date(comment.tgl).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }}</time></header><p>{{ comment.txt }}</p></div></article>
                </div>
                <form class="comment-composer" @submit.prevent="postComment(progress, index)"><label class="visually-hidden" :for="`comment-${index}`">Komentar untuk progres {{ index + 1 }}</label><input :id="`comment-${index}`" v-model="commentDrafts[progressKey(progress, index)]" type="text" placeholder="Tanyakan atau tambahkan informasi..." maxlength="500"><button type="submit" :disabled="!(commentDrafts[progressKey(progress, index)] || '').trim()" :aria-label="`Kirim komentar untuk progres ${index + 1}`"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m3 10 14-7-4.5 14-2.5-5-7-2Z"></path><path d="m10 12 4-5"></path></svg></button></form>
              </div>
            </div>
          </article>
        </div>
        <div v-else class="progress-empty"><span aria-hidden="true">◷</span><div><strong>Menunggu pembaruan dari petugas</strong><p>Diskusi dan kolom komentar akan tersedia setelah UPT Pasar menambahkan progres penanganan.</p></div></div>
      </section>
    </article>
  </Modal>
</template>

<style scoped>
.my-tickets-page { --ticket-line: #e3e9e1; display: grid; gap: 20px; }
.tickets-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
.tickets-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .11em; }
.tickets-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.tickets-heading h1 { margin: 0; font-size: clamp(2rem, 3.1vw, 2.6rem); letter-spacing: -.04em; }
.tickets-heading > div > p:last-child { margin-top: 6px; color: var(--ink2); font-size: .84rem; }
.report-new-link { min-height: 39px; flex: none; padding: 7px 11px; font-size: .71rem; }
.report-new-link > span { margin-right: 2px; font-size: .9rem; }
.ticket-overview { display: flex; min-height: 70px; align-items: center; gap: 0; padding: 10px 16px; border: 1px solid var(--ticket-line); border-radius: 13px; background: #fff; }
.ticket-metric { display: grid; min-width: 133px; gap: 1px; padding: 0 16px; border-right: 1px solid var(--ticket-line); }
.ticket-metric:first-child { padding-left: 1px; }
.ticket-metric strong { color: var(--ink-strong); font: 700 1.1rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.ticket-metric span { color: var(--ink2); font-size: .67rem; }
.ticket-overview-divider { display: none; }
.overview-live-note { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; color: var(--ink2); font-size: .66rem; }
.overview-live-note i { width: 6px; height: 6px; border-radius: 50%; background: #649367; }
.tickets-section { overflow: hidden; border: 1px solid var(--ticket-line); border-radius: 15px; background: #fff; }
.tickets-section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 17px 19px 13px; }
.tickets-section-heading h2 { font-size: 1.05rem; }
.tickets-section-heading p { margin-top: 3px; color: var(--ink2); font-size: .7rem; }
.tickets-heading-actions { display: flex; align-items: center; gap: 9px; }
.ticket-search { display: flex; width: min(210px, 28vw); align-items: center; gap: 6px; padding: 0 9px; border: 1px solid var(--ticket-line); border-radius: 7px; color: #7d8b7d; background: #fff; }
.ticket-search > span { font-size: 1.1rem; }
.ticket-search input { width: 100%; min-width: 0; border: 0; outline: 0; padding: 8px 0; background: transparent; color: var(--ink); font: inherit; font-size: .68rem; }
.ticket-search input::placeholder { color: #9aa49a; }
.tickets-count { flex: none; padding: 5px 8px; border: 1px solid var(--ticket-line); border-radius: 999px; background: var(--paper); color: var(--ink2); font-size: .64rem; }
.ticket-filters { display: flex; gap: 17px; overflow-x: auto; padding: 0 19px; border-bottom: 1px solid var(--ticket-line); scrollbar-width: none; }
.ticket-filters::-webkit-scrollbar { display: none; }
.ticket-filter { position: relative; display: inline-flex; min-height: 41px; flex: none; align-items: center; gap: 6px; padding: 0 1px; border: 0; background: transparent; color: #78847a; font-size: .72rem; font-weight: 550; white-space: nowrap; }
.ticket-filter.active { color: var(--daun-dark); font-weight: 700; }
.ticket-filter.active::after { position: absolute; right: 0; bottom: -1px; left: 0; height: 2px; border-radius: 2px 2px 0 0; background: var(--daun); content: ''; }
.ticket-filter > span { display: grid; min-width: 18px; height: 18px; place-items: center; border-radius: 999px; background: #fff1d2; color: #745a1b; font-size: .61rem; font-weight: 700; }
.ticket-list { display: grid; }
.ticket-row { display: flex; width: 100%; min-width: 0; align-items: center; gap: 12px; padding: 15px 19px; border: 0; border-bottom: 1px solid #edf0eb; background: #fff; text-align: left; cursor: pointer; transition: background-color 140ms ease; }
.ticket-row:last-child { border-bottom: 0; }
.ticket-kind-icon { display: grid; width: 39px; height: 39px; flex: none; place-items: center; border: 1px solid #e4eae2; border-radius: 11px; background: #f7f9f6; color: #788778; }
.ticket-kind-icon svg { width: 19px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.ticket-kind-icon.review { border-color: #efe3c1; background: #fff9e9; color: #92733b; }
.ticket-kind-icon.progress { border-color: #dce8da; background: #f1f7ef; color: #547a55; }
.ticket-kind-icon.done { border-color: #dce8da; background: #f0f6ee; color: #426d47; }
.ticket-row-content { display: grid; min-width: 0; flex: 1; gap: 4px; }
.ticket-row-title { display: flex; min-width: 0; align-items: center; gap: 8px; }
.ticket-row-title > strong { overflow: hidden; color: var(--ink-strong); font-size: .79rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.ticket-state { display: inline-flex; flex: none; align-items: center; gap: 4px; padding: 3px 6px; border: 1px solid transparent; border-radius: 999px; font-size: .58rem; font-weight: 650; white-space: nowrap; }
.ticket-state > i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.ticket-state.review { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.ticket-state.received { border-color: #dfe7dd; background: #f4f7f2; color: #647064; }
.ticket-state.progress { border-color: #dce8da; background: #eff6ed; color: #426d47; }
.ticket-state.done { border-color: #d7e8d6; background: #eaf4e9; color: #356a43; }
.ticket-state.merged { border-color: #e1e5df; background: #f2f4f0; color: #69756a; }
.ticket-row-meta { display: flex; align-items: center; gap: 6px; overflow: hidden; color: var(--ink2); font-size: .64rem; white-space: nowrap; }
.ticket-row-meta > i { width: 3px; height: 3px; flex: none; border-radius: 50%; background: #a7b0a5; }
.ticket-number { color: var(--daun-dark); font-weight: 700; letter-spacing: .02em; }
.urgency-label { font-weight: 600; }
.urgency-label.low { color: #426d47; }
.urgency-label.medium { color: #785c1c; }
.urgency-label.high { color: #923d30; }
.ticket-row-latest { display: flex; min-width: 0; align-items: center; gap: 5px; overflow: hidden; color: #839083; font-size: .63rem; text-overflow: ellipsis; white-space: nowrap; }
.latest-mark { color: #9aa59a; font-size: .79rem; }
.ticket-row-trailing { display: flex; flex: none; align-items: center; gap: 9px; color: #8a958a; }
.attachment-count svg { display: block; width: 15px; fill: none; stroke: #7d8b7d; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.25; }
.ticket-updates { font-size: .62rem; white-space: nowrap; }
.row-chevron { color: #9ca69c; font-size: .83rem; transition: color 140ms ease, transform 140ms ease; }
.tickets-empty { display: grid; justify-items: center; padding: 39px 20px 43px; text-align: center; }
.empty-ticket-art { display: grid; width: 74px; height: 74px; place-items: center; margin-bottom: 15px; border: 1px solid #e2ebe0; border-radius: 21px; background: #f5f9f3; }
.empty-ticket-art svg { width: 51px; fill: none; stroke: #618064; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.45; }
.empty-ticket-eyebrow { color: var(--daun-dark); font-size: .59rem; font-weight: 700; letter-spacing: .12em; }
.tickets-empty h3 { margin-top: 5px; font-size: 1rem; }
.tickets-empty > p { max-width: 43ch; margin-top: 5px; color: var(--ink2); font-size: .73rem; }
.tickets-empty .btn { min-height: 36px; margin-top: 14px; padding: 7px 11px; font-size: .69rem; }
.tickets-empty .btn span { margin-left: 3px; }
.empty-reset { margin-top: 12px; padding: 6px; border: 0; background: transparent; color: var(--daun-dark); font-size: .69rem; font-weight: 650; }
.tickets-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .66rem; }
.tickets-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .58rem; font-weight: 700; }

.ticket-detail { display: grid; gap: 15px; }
.detail-status-banner { display: flex; align-items: center; gap: 9px; padding: 11px; border: 1px solid #e4e9e2; border-radius: 11px; background: #f8faf7; }
.detail-status-banner.review { border-color: #efe3c1; background: #fffaf0; }
.detail-status-banner.progress { border-color: #dce8da; background: #f4f9f2; }
.detail-status-banner.done { border-color: #d7e8d6; background: #f0f7ef; }
.detail-status-icon { display: grid; width: 31px; height: 31px; flex: none; place-items: center; border: 1px solid #e4e9e2; border-radius: 9px; background: #fff; }
.detail-status-icon svg { width: 18px; fill: none; stroke: #758475; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.detail-status-banner > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.detail-status-banner > div strong { color: var(--ink-strong); font-size: .72rem; }
.detail-status-banner > div p { color: var(--ink2); font-size: .63rem; line-height: 1.4; }
.urgency-badge { flex: none; padding: 4px 7px; border: 1px solid transparent; border-radius: 999px; font-size: .63rem; font-weight: 650; }
.urgency-badge.low { border-color: #dce8da; background: #f0f6ee; color: #426d47; }
.urgency-badge.medium { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.urgency-badge.high { border-color: #efd7d1; background: #fff1ed; color: #923d30; }
.detail-overview { display: grid; gap: 8px; }
.detail-badges { display: flex; align-items: center; gap: 7px; color: var(--ink2); font-size: .69rem; }
.detail-category { color: var(--daun-dark); font-weight: 650; }
.detail-dot { color: #a3ada2; }
.detail-location { overflow-wrap: anywhere; }
.detail-description { color: var(--ink-strong); font-size: .82rem; line-height: 1.55; white-space: pre-wrap; }
.ticket-created { color: var(--ink2); font-size: .64rem; }
.ticket-evidence { display: grid; gap: 6px; margin: 0; overflow: hidden; border: 1px solid var(--ticket-line); border-radius: 10px; background: #fafbf9; }
.ticket-gallery-stage { position: relative; display: grid; min-height: 180px; place-items: center; background: var(--raised); }
.ticket-gallery-stage > img { width: 100%; max-height: 220px; object-fit: cover; }
.gallery-arrow { position: absolute; top: 50%; display: grid; width: 30px; height: 30px; place-items: center; border: 1px solid rgba(255, 255, 255, .75); border-radius: 50%; background: rgba(31, 48, 34, .7); color: #fff; font-size: 1.45rem; line-height: 1; transform: translateY(-50%); }
.gallery-arrow.previous { left: 9px; }
.gallery-arrow.next { right: 9px; }
.gallery-counter { position: absolute; right: 9px; bottom: 8px; padding: 3px 7px; border-radius: 999px; background: rgba(31, 48, 34, .72); color: #fff; font-size: .6rem; font-variant-numeric: tabular-nums; }
.gallery-thumbnails { display: flex; gap: 6px; overflow-x: auto; padding: 2px 9px 0; }
.gallery-thumbnails button { width: 48px; height: 38px; flex: none; padding: 2px; border: 1px solid transparent; border-radius: 6px; background: transparent; opacity: .65; }
.gallery-thumbnails button.active { border-color: #6f9a70; opacity: 1; }
.gallery-thumbnails img { width: 100%; height: 100%; border-radius: 3px; object-fit: cover; }
.ticket-evidence figcaption { display: flex; justify-content: space-between; gap: 8px; padding: 0 9px 8px; color: var(--ink2); font-size: .64rem; }
.ticket-evidence figcaption strong { color: var(--ink-strong); }
.progress-section { padding-top: 13px; border-top: 1px solid var(--ticket-line); }
.detail-section-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; margin-bottom: 14px; }
.detail-section-kicker { color: #879287; font-size: .56rem; font-weight: 700; letter-spacing: .1em; }
.detail-section-heading h3 { margin-top: 3px; color: var(--ink-strong); font: 700 .98rem var(--f-d); }
.progress-count { flex: none; color: var(--ink2); font-size: .63rem; }
.progress-timeline { display: grid; gap: 0; }
.progress-entry { position: relative; display: grid; grid-template-columns: 19px minmax(0, 1fr); gap: 9px; }
.timeline-marker { position: relative; display: flex; justify-content: center; }
.timeline-marker::after { position: absolute; top: 16px; bottom: -1px; width: 1px; background: #e2e8e0; content: ''; }
.progress-entry:last-child .timeline-marker::after { display: none; }
.timeline-marker > span { z-index: 1; width: 9px; height: 9px; margin-top: 5px; border: 2px solid #aeb9ac; border-radius: 50%; background: #fff; }
.timeline-marker.latest > span { border-color: #55805a; background: #55805a; box-shadow: 0 0 0 3px #edf5eb; }
.progress-entry-content { min-width: 0; padding-bottom: 18px; }
.progress-entry-header { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
.progress-entry-header > div { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.progress-entry-header strong { color: var(--ink-strong); font-size: .72rem; }
.staff-role { padding: 2px 5px; border-radius: 999px; background: #f1f5ef; color: #738373; font-size: .56rem; }
.progress-entry-header time { flex: none; color: #89948a; font-size: .59rem; }
.progress-description { margin-top: 5px; color: #526053; font-size: .72rem; line-height: 1.5; }
.progress-photo { display: flex; align-items: center; gap: 8px; margin: 8px 0 0; padding: 6px; border: 1px solid #e5ebe3; border-radius: 8px; background: #fafbf9; }
.progress-photo img { width: 42px; height: 35px; border-radius: 5px; object-fit: cover; }
.progress-photo figcaption { color: var(--ink2); font-size: .61rem; }
.progress-comments { display: grid; gap: 8px; margin-top: 10px; padding: 9px; border: 1px solid #e9eee7; border-radius: 9px; background: #fbfcfa; }
.comment-heading { display: flex; align-items: center; gap: 5px; color: #788579; font-size: .62rem; font-weight: 650; }
.comment-heading svg { width: 14px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.comment-thread { display: grid; gap: 8px; }
.progress-comment { display: flex; align-items: flex-start; gap: 7px; }
.comment-avatar { display: grid; width: 22px; height: 22px; flex: none; place-items: center; border-radius: 50%; background: #e8efe5; color: #4a6b4c; font-size: .6rem; font-weight: 700; }
.progress-comment > div { min-width: 0; flex: 1; }
.progress-comment header { display: flex; justify-content: space-between; gap: 6px; }
.progress-comment header strong { color: #485749; font-size: .61rem; }
.progress-comment time { color: #929d92; font-size: .55rem; }
.progress-comment p { margin-top: 2px; color: #647064; font-size: .67rem; line-height: 1.45; overflow-wrap: anywhere; }
.comment-composer { display: flex; min-height: 34px; gap: 5px; padding: 3px; border: 1px solid #e0e7de; border-radius: 8px; background: #fff; }
.comment-composer:focus-within { border-color: #9fbea0; box-shadow: 0 0 0 2px #edf5eb; }
.comment-composer input { width: 100%; min-width: 0; padding: 0 6px; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: .66rem; }
.comment-composer input::placeholder { color: #9aa49a; }
.comment-composer button { display: grid; width: 28px; height: 27px; flex: none; place-items: center; border: 0; border-radius: 6px; background: var(--daun); color: #fff; }
.comment-composer button:disabled { background: #e9eee7; color: #a6b0a4; cursor: not-allowed; }
.comment-composer button svg { width: 15px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.progress-empty { display: flex; align-items: flex-start; gap: 10px; padding: 13px; border: 1px dashed #dfe7dc; border-radius: 10px; background: #fafcf9; }
.progress-empty > span { color: #829083; font-size: 1.05rem; }
.progress-empty strong { color: var(--ink-strong); font-size: .7rem; }
.progress-empty p { margin-top: 3px; color: var(--ink2); font-size: .64rem; line-height: 1.45; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }
@media (hover: hover) and (pointer: fine) {
  .report-new-link:hover { filter: brightness(.95); }
  .ticket-row:hover { background: #fbfdfb; }
  .ticket-row:hover .row-chevron { transform: translateX(2px); color: var(--daun-dark); }
  .comment-composer button:not(:disabled):hover { background: var(--daun-dark); }
  .empty-reset:hover { text-decoration: underline; text-underline-offset: 3px; }
}
@media (max-width: 800px) {
  .ticket-overview { flex-wrap: wrap; row-gap: 10px; }
  .ticket-metric { min-width: 120px; flex: 1; padding-inline: 10px; }
  .overview-live-note { width: 100%; margin: 0; padding-top: 8px; border-top: 1px solid var(--ticket-line); }
}
@media (max-width: 560px) {
  .my-tickets-page { gap: 16px; }
  .tickets-heading { align-items: flex-start; flex-direction: column; }
  .tickets-heading h1 { font-size: 2rem; }
  .tickets-heading > div > p:last-child { font-size: .78rem; }
  .tickets-section-heading { padding-inline: 13px; }
  .tickets-heading-actions { align-items: stretch; flex-direction: column-reverse; }
  .ticket-search { width: 100%; box-sizing: border-box; }
  .ticket-filters { gap: 13px; padding-inline: 13px; }
  .ticket-row { align-items: flex-start; gap: 8px; padding: 13px; }
  .ticket-kind-icon { width: 32px; height: 32px; }
  .ticket-kind-icon svg { width: 16px; }
  .ticket-row-title { align-items: flex-start; flex-direction: column; gap: 4px; }
  .ticket-row-title > strong { max-width: 100%; white-space: normal; }
  .ticket-row-meta { flex-wrap: wrap; white-space: normal; }
  .ticket-row-latest { max-width: 100%; }
  .ticket-row-trailing { align-items: flex-end; flex-direction: column; gap: 5px; }
  .ticket-updates { font-size: .56rem; }
  .row-chevron { display: none; }
  .ticket-detail { gap: 12px; }
  .detail-status-banner { align-items: flex-start; flex-wrap: wrap; }
  .detail-status-banner > div { min-width: calc(100% - 50px); }
  .detail-status-banner .urgency-badge { margin-left: 40px; }
  .progress-entry-header { align-items: flex-start; flex-direction: column; gap: 3px; }
  .tickets-footnote { align-items: flex-start; line-height: 1.45; }
}
</style>