<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { useAuth } from '@/composables/useAuth'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'

const { user } = useAuth()
const search = ref('')
const decision = ref(null)
const isProcessingDecision = ref(false)

const ticketById = id => db.tiket.find(ticket => ticket.id === id)
const ticketNumber = ticket => {
  const rawNumber = String(ticket?.nomorTiket || ticket?.id || '').replace(/[^a-z0-9]/gi, '').toUpperCase()
  if (!rawNumber) return '—'
  const paddedNumber = rawNumber.length < 10
    ? `${rawNumber[0]}${rawNumber.slice(1).padStart(9, '0')}`
    : rawNumber
  return `#${paddedNumber}`
}
const pendingPairs = computed(() => db.cluster
  .map(cluster => ({
    ...cluster,
    candidate: ticketById(cluster.baru),
    existing: ticketById(cluster.lama)
  }))
  .filter(pair => pair.candidate?.status === 'KLASTER' && pair.existing && ['BARU', 'PROSES'].includes(pair.existing.status)))
const visiblePairs = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('id')
  if (!term) return pendingPairs.value
  return pendingPairs.value.filter(({ candidate, existing }) => [
    ticketNumber(candidate), candidate.judul, candidate.kat, candidate.lok, candidate.desk, candidate.pelapor,
    ticketNumber(existing), existing.judul, existing.kat, existing.lok, existing.desk, existing.pelapor
  ].some(value => String(value || '').toLocaleLowerCase('id').includes(term)))
})
const modalTitle = computed(() => decision.value?.merge ? 'Konfirmasi penggabungan' : 'Konfirmasi pemisahan')
const urgencyTone = value => ({ Tinggi: 'high', Sedang: 'medium', Rendah: 'low' })[value] || 'medium'
const reportDate = ticket => {
  if (ticket.dibuatPada) {
    const date = new Date(ticket.dibuatPada)
    if (!Number.isNaN(date.getTime())) return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
  }
  return ticket.tgl || 'Tanggal tidak dicatat'
}
const latestProgress = ticket => ticket.progres?.at(-1) || null
const normalizedValue = value => String(value || '').trim().toLocaleLowerCase('id')
const locationParts = ticket => {
  const [area = '', ...details] = String(ticket.lok || '').split(' · ')
  return { area: area.trim() || 'Lokasi tidak dicatat', detail: details.join(' · ').trim() || 'Tidak ada detail tambahan' }
}
const comparisonFields = pair => {
  const newLocation = locationParts(pair.candidate)
  const activeLocation = locationParts(pair.existing)
  const same = (a, b) => normalizedValue(a) === normalizedValue(b)
  const field = (label, fresh, active) => ({ label, fresh, active, result: same(fresh, active) ? 'Sama' : 'Berbeda', tone: same(fresh, active) ? 'match' : 'different' })
  const bothHavePhotos = Boolean(pair.candidate.foto && pair.existing.foto)
  return [
    field('Kategori', pair.candidate.kat || 'Tidak dicatat', pair.existing.kat || 'Tidak dicatat'),
    field('Area kejadian', newLocation.area, activeLocation.area),
    field('Detail lokasi', newLocation.detail, activeLocation.detail),
    field('Urgensi pelapor', pair.candidate.urgUser || 'Sedang', pair.existing.urgUser || 'Sedang'),
    field('Urgensi sistem', pair.candidate.urgSistem || 'Sedang', pair.existing.urgSistem || 'Sedang'),
    {
      label: 'Foto bukti',
      fresh: pair.candidate.foto ? pair.candidate.namaFoto || 'Foto terlampir' : 'Tidak dilampirkan',
      active: pair.existing.foto ? pair.existing.namaFoto || 'Foto terlampir' : 'Tidak dilampirkan',
      result: bothHavePhotos ? 'Bandingkan foto' : 'Bukti belum lengkap',
      tone: bothHavePhotos ? 'review' : 'incomplete'
    }
  ]
}
const requestDecision = (pair, merge) => { decision.value = { pair, merge } }
const closeDecision = () => {
  if (!isProcessingDecision.value) decision.value = null
}
const resolveDecision = async () => {
  if (!decision.value || isProcessingDecision.value) return
  const { pair, merge } = decision.value
  const relation = db.cluster.find(item => item.id === pair.id)
  const candidate = ticketById(pair.baru)
  const existing = ticketById(pair.lama)
  if (!relation || !candidate || !existing || candidate.status !== 'KLASTER') {
    decision.value = null
    return toast('Laporan klaster ini sudah diproses atau tidak lagi tersedia.', 'err')
  }
  isProcessingDecision.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  if (!db.cluster.some(item => item.id === pair.id) || candidate.status !== 'KLASTER' || !['BARU', 'PROSES'].includes(existing.status)) {
    isProcessingDecision.value = false
    decision.value = null
    return toast('Laporan klaster ini sudah diproses atau tidak lagi tersedia.', 'err')
  }
  const now = new Date()
  const stamp = now.toISOString()
  const date = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  const reviewer = user.value?.nama || 'Petugas UPT'
  if (merge) {
    candidate.status = 'DIGABUNG'
    candidate.digabungKe = existing.id
    candidate.digabungPada = stamp
    candidate.keputusanKlaster = 'DIGABUNG'
    candidate.keputusanKlasterOleh = reviewer
    candidate.keputusanKlasterPada = stamp
    if (!Array.isArray(existing.progres)) existing.progres = []
    existing.progres.push({ id: Date.now(), t: date, dibuatPada: stamp, oleh: reviewer, txt: `Laporan “${candidate.judul}” digabung ke laporan ini setelah verifikasi klaster.`, komentar: [] })
    toast('Laporan baru digabung ke tiket aktif.')
  } else {
    candidate.status = 'BARU'
    candidate.keputusanKlaster = 'DIPISAH'
    candidate.keputusanKlasterOleh = reviewer
    candidate.keputusanKlasterPada = stamp
    toast('Laporan dipisahkan dan masuk antrean penanganan.')
  }
  db.cluster.splice(db.cluster.indexOf(relation), 1)
  decision.value = null
  isProcessingDecision.value = false
}
</script>

<template>
  <main class="clustering-page">
    <header class="clustering-heading">
      <div><p class="clustering-eyebrow"><span></span> VERIFIKASI LAPORAN</p><h1>Clustering tiket</h1><p>Tinjau laporan baru yang terdeteksi mirip dengan laporan aktif sebelum menentukan tindak lanjut.</p></div>
      <div class="review-counter"><span class="counter-pulse"></span><strong>{{ pendingPairs.length }}</strong><span>pasangan perlu keputusan</span></div>
    </header>

    <section class="clustering-guide" aria-label="Panduan keputusan klaster">
      <div class="guide-item"><span class="guide-number">01</span><p>Bandingkan deskripsi, lokasi, foto, dan progres kedua laporan.</p></div>
      <div class="guide-divider" aria-hidden="true"></div>
      <div class="guide-item"><span class="guide-number">02</span><p>Gabungkan jika kerusakan dan lokasinya sama.</p></div>
      <div class="guide-divider" aria-hidden="true"></div>
      <div class="guide-item"><span class="guide-number">03</span><p>Pisahkan jika laporan memerlukan penanganan berbeda.</p></div>
    </section>

    <section class="comparison-section" aria-labelledby="comparison-heading">
      <header class="comparison-heading">
        <div><p class="section-kicker">ANTREAN VERIFIKASI</p><h2 id="comparison-heading">Pasangan laporan yang disarankan</h2><p>Keputusan berlaku untuk setiap pasangan secara terpisah.</p></div>
        <span class="pair-count">{{ visiblePairs.length }} dari {{ pendingPairs.length }} pasangan</span>
      </header>
      <div class="comparison-tools">
        <label class="cluster-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="search" type="search" placeholder="Cari judul, pelapor, atau lokasi…" aria-label="Cari pasangan laporan klaster"></label>
        <span class="comparison-note"><i></i>Hanya laporan baru dan tiket aktif ditampilkan</span>
      </div>

      <div v-if="visiblePairs.length" class="pair-list">
        <article v-for="pair in visiblePairs" :key="pair.id" class="pair-card">
          <header class="pair-card-heading"><div><span class="similarity-mark" aria-hidden="true">≈</span><div><span class="pair-label">REKOMENDASI KEMIRIPAN</span><strong>{{ pair.skor }}% cocok</strong></div></div><span class="pair-reference">{{ ticketNumber(pair.candidate) }} <i>↔</i> {{ ticketNumber(pair.existing) }}</span></header>
          <div class="report-comparison">
            <section class="report-panel candidate-panel" aria-label="Laporan baru">
              <header class="report-panel-heading"><span class="report-type-label candidate-label"><i></i>LAPORAN BARU</span><span class="report-status-label pending-label">Menunggu keputusan</span></header>
              <h3>{{ pair.candidate.judul }}</h3>
              <div class="report-meta"><span>{{ pair.candidate.kat }}</span><i>·</i><span>{{ pair.candidate.lok }}</span></div>
              <p class="report-description">{{ pair.candidate.desk || 'Tidak ada deskripsi laporan.' }}</p>
              <figure v-if="pair.candidate.foto" class="report-image"><img :src="pair.candidate.foto" :alt="`Foto bukti laporan ${pair.candidate.judul}`"><figcaption><span aria-hidden="true">▧</span>{{ pair.candidate.namaFoto || 'Foto bukti laporan' }}</figcaption></figure>
              <div v-else class="no-photo"><span aria-hidden="true">▧</span><p>Foto bukti tidak dilampirkan</p></div>
              <div class="report-facts"><div><span>PELAPOR</span><strong>{{ pair.candidate.pelapor || 'Pedagang' }}</strong></div><div><span>DILAPORKAN</span><strong>{{ reportDate(pair.candidate) }}</strong></div><div><span>URGENSI SISTEM</span><strong :class="['urgency-text', urgencyTone(pair.candidate.urgSistem)]">{{ pair.candidate.urgSistem || 'Sedang' }}</strong></div><div><span>URGENSI PELAPOR</span><strong :class="['urgency-text', urgencyTone(pair.candidate.urgUser)]">{{ pair.candidate.urgUser || 'Sedang' }}</strong></div></div>
              <div class="report-progress"><span class="progress-mark" aria-hidden="true">↳</span><div><small>RIWAYAT PENANGANAN</small><p>{{ latestProgress(pair.candidate)?.txt || 'Belum ada progres perbaikan.' }}</p></div><b>{{ pair.candidate.progres?.length || 0 }}</b></div>
            </section>

            <div class="compare-connector" aria-hidden="true"><span>VS</span></div>

            <section class="report-panel existing-panel" aria-label="Laporan aktif pembanding">
              <header class="report-panel-heading"><span class="report-type-label existing-label"><i></i>LAPORAN AKTIF</span><span class="report-status-label active-label">{{ pair.existing.status === 'PROSES' ? 'Dalam perbaikan' : 'Menunggu penanganan' }}</span></header>
              <h3>{{ pair.existing.judul }}</h3>
              <div class="report-meta"><span>{{ pair.existing.kat }}</span><i>·</i><span>{{ pair.existing.lok }}</span></div>
              <p class="report-description">{{ pair.existing.desk || 'Tidak ada deskripsi laporan.' }}</p>
              <figure v-if="pair.existing.foto" class="report-image"><img :src="pair.existing.foto" :alt="`Foto bukti laporan ${pair.existing.judul}`"><figcaption><span aria-hidden="true">▧</span>{{ pair.existing.namaFoto || 'Foto bukti laporan' }}</figcaption></figure>
              <div v-else class="no-photo"><span aria-hidden="true">▧</span><p>Foto bukti tidak dilampirkan</p></div>
              <div class="report-facts"><div><span>PELAPOR</span><strong>{{ pair.existing.pelapor || 'Pedagang' }}</strong></div><div><span>DILAPORKAN</span><strong>{{ reportDate(pair.existing) }}</strong></div><div><span>URGENSI SISTEM</span><strong :class="['urgency-text', urgencyTone(pair.existing.urgSistem)]">{{ pair.existing.urgSistem || 'Sedang' }}</strong></div><div><span>URGENSI PELAPOR</span><strong :class="['urgency-text', urgencyTone(pair.existing.urgUser)]">{{ pair.existing.urgUser || 'Sedang' }}</strong></div></div>
              <div class="report-progress"><span class="progress-mark" aria-hidden="true">↳</span><div><small>PROGRES TERAKHIR</small><p>{{ latestProgress(pair.existing)?.txt || 'Belum ada progres perbaikan.' }}</p></div><b>{{ pair.existing.progres?.length || 0 }}</b></div>
            </section>
          </div>

          <section class="comparison-matrix" aria-label="Perbandingan informasi dari form laporan">
            <header class="matrix-heading"><div><span>PERBANDINGAN FORM LAPORAN</span><p>Ringkasan input pedagang untuk membantu memeriksa kemiripan.</p></div><span class="matrix-source">DATA LAPORAN</span></header>
            <div class="matrix-scroll">
              <table>
                <thead><tr><th scope="col">Aspek</th><th scope="col">Laporan baru</th><th scope="col">Tiket aktif</th><th scope="col">Perbandingan</th></tr></thead>
                <tbody>
                  <tr v-for="item in comparisonFields(pair)" :key="item.label">
                    <th scope="row">{{ item.label }}</th>
                    <td>{{ item.fresh }}</td>
                    <td>{{ item.active }}</td>
                    <td><span :class="['comparison-result', item.tone]">{{ item.result }}</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <footer class="pair-decision"><p>Apakah kedua laporan ini membahas kerusakan yang sama?</p><div><button class="split-button" type="button" @click="requestDecision(pair, false)"><span aria-hidden="true">↗</span> Pisahkan laporan</button><button class="merge-button" type="button" @click="requestDecision(pair, true)"><span aria-hidden="true">⤴</span> Gabungkan laporan</button></div></footer>
        </article>
      </div>

      <div v-else class="cluster-empty"><span class="empty-icon" aria-hidden="true"><svg viewBox="0 0 60 60"><path d="M17 11h26v38H17zM23 20h14m-14 7h14m-14 7h9"></path><path d="m23 41 4 4 10-10"></path></svg></span><span class="empty-kicker">ANTREAN KLASTER</span><h3>{{ search ? 'Tidak ada pasangan yang cocok' : 'Tidak ada laporan yang perlu diverifikasi' }}</h3><p>{{ search ? 'Coba kata kunci lain untuk menemukan pasangan laporan.' : 'Laporan baru yang terdeteksi mirip dengan tiket aktif akan muncul di sini.' }}</p><button v-if="search" type="button" @click="search = ''">Hapus pencarian</button></div>
      <p class="comparison-footnote"><span aria-hidden="true">i</span> Laporan yang digabung akan tetap tercatat pada tiket aktif sebagai riwayat. Laporan yang dipisahkan masuk ke antrean penanganan baru.</p>
    </section>
  </main>

  <Modal :open="!!decision" :title="modalTitle" @close="closeDecision">
    <div v-if="decision" class="decision-modal">
      <div class="decision-summary" :class="decision.merge ? 'merge-summary' : 'split-summary'"><span class="decision-icon" aria-hidden="true">{{ decision.merge ? '⤴' : '↗' }}</span><div><strong>{{ decision.merge ? 'Gabungkan ke laporan aktif?' : 'Pisahkan sebagai tiket sendiri?' }}</strong><p>{{ decision.merge ? 'Laporan baru akan ditandai sebagai duplikat. Riwayatnya dicatat pada tiket aktif.' : 'Laporan baru akan masuk ke antrean penanganan dan ditangani terpisah.' }}</p></div></div>
      <div class="decision-pair-summary"><div><span>LAPORAN BARU · {{ ticketNumber(decision.pair.candidate) }}</span><strong>{{ decision.pair.candidate.judul }}</strong><small>{{ decision.pair.candidate.lok }} · {{ decision.pair.candidate.pelapor || 'Pedagang' }}</small></div><span class="decision-arrow" aria-hidden="true">{{ decision.merge ? '→' : '≠' }}</span><div><span>{{ decision.merge ? 'TIKET UTAMA' : 'LAPORAN PEMBANDING' }} · {{ ticketNumber(decision.pair.existing) }}</span><strong>{{ decision.pair.existing.judul }}</strong><small>{{ decision.pair.existing.lok }} · {{ decision.pair.existing.pelapor || 'Pedagang' }}</small></div></div>
      <div v-if="isProcessingDecision" class="split-progress-wrap"><div class="split-progress" role="status" :aria-label="decision.merge ? 'Sedang menggabungkan laporan' : 'Sedang memisahkan laporan'"><span></span></div><p>{{ decision.merge ? 'Menggabungkan laporan dan mencatat riwayat…' : 'Memisahkan laporan ke antrean penanganan…' }}</p></div>
      <div class="decision-actions"><button class="cancel-decision" type="button" :disabled="isProcessingDecision" @click="closeDecision">Kembali membandingkan</button><button :class="decision.merge ? 'confirm-merge' : 'confirm-split'" type="button" :disabled="isProcessingDecision" :aria-busy="isProcessingDecision" @click="resolveDecision"><span>{{ isProcessingDecision ? 'Memproses…' : decision.merge ? 'Ya, gabungkan' : 'Ya, pisahkan' }}</span><span v-if="isProcessingDecision" class="split-spinner" aria-hidden="true"></span></button></div>
    </div>
  </Modal>
</template>

<style scoped>
.clustering-page { --cluster-ink: #263b2d; --cluster-line: #e3e9e1; --cluster-muted: #7b877d; display: grid; gap: 19px; width: 100%; max-width: 1240px; margin: 0 auto; }
.clustering-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 22px; }
.clustering-eyebrow, .section-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 8px; color: #6d806e; font-size: .65rem; font-weight: 750; letter-spacing: .12em; }
.clustering-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: #6e966d; }
.clustering-heading h1 { margin: 0; color: var(--cluster-ink); font-size: clamp(1.9rem, 3vw, 2.5rem); }
.clustering-heading > div > p:last-child { max-width: 72ch; margin-top: 7px; color: var(--cluster-muted); font-size: .83rem; }
.review-counter { display: flex; flex: none; align-items: center; gap: 9px; margin-bottom: 4px; padding: 8px 11px; border: 1px solid #eee5d3; border-radius: 9px; background: #fcfaf5; }
.counter-pulse { width: 8px; height: 8px; border-radius: 50%; background: #bd9450; box-shadow: 0 0 0 4px #f7efdf; }
.review-counter strong { color: #775f34; font-size: .9rem; }
.review-counter > span:last-child { color: #91815f; font-size: .66rem; }
.clustering-guide { display: flex; align-items: center; gap: 0; padding: 13px 16px; border: 1px solid var(--cluster-line); border-radius: 12px; background: #fff; }
.guide-item { display: flex; flex: 1; align-items: flex-start; gap: 9px; padding-inline: 8px; }
.guide-number { display: grid; width: 22px; height: 22px; flex: none; place-items: center; border: 1px solid #e1e8df; border-radius: 7px; background: #f6f9f4; color: #718671; font-size: .59rem; font-weight: 750; }
.guide-item p { max-width: 31ch; color: #6f7b70; font-size: .68rem; line-height: 1.45; }
.guide-divider { width: 1px; height: 27px; flex: none; background: #e8ede6; }
.comparison-section { overflow: hidden; border: 1px solid var(--cluster-line); border-radius: 15px; background: #fff; }
.comparison-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 15px; padding: 21px 22px 13px; }
.section-kicker { margin-bottom: 5px; font-size: .58rem; }
.comparison-heading h2 { color: var(--cluster-ink); font-size: 1.2rem; }
.comparison-heading > div > p:last-child { margin-top: 4px; color: #879187; font-size: .71rem; }
.pair-count { padding: 5px 8px; border-radius: 6px; background: #f2f5f0; color: #718071; font-size: .66rem; font-weight: 650; white-space: nowrap; }
.comparison-tools { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 22px 14px; border-bottom: 1px solid #edf0eb; }
.cluster-search { display: flex; width: min(100%, 340px); height: 37px; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid #e1e6df; border-radius: 8px; background: #fff; }
.cluster-search:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.cluster-search svg { width: 16px; height: 16px; flex: none; fill: none; stroke: #879187; stroke-width: 1.6; stroke-linecap: round; }
.cluster-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: #3b4d3d; font-size: .72rem; }
.cluster-search input::placeholder { color: #9ba49b; }
.comparison-note { display: inline-flex; align-items: center; gap: 6px; color: #899389; font-size: .65rem; }
.comparison-note i { width: 6px; height: 6px; border-radius: 50%; background: #779676; }
.pair-list { display: grid; gap: 14px; padding: 17px 18px; }
.pair-card { overflow: hidden; border: 1px solid #e5ebe3; border-radius: 12px; background: #fff; }
.pair-card-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 11px 14px; border-bottom: 1px solid #edf0eb; background: #fafbf9; }
.pair-card-heading > div { display: flex; align-items: center; gap: 8px; }
.similarity-mark { display: grid; width: 30px; height: 30px; flex: none; place-items: center; border: 1px solid #eee4ce; border-radius: 8px; background: #fbf6e9; color: #977a42; font-size: 1.15rem; }
.pair-card-heading > div > div { display: grid; gap: 2px; }
.pair-label { color: #9b8a63; font-size: .54rem; font-weight: 750; letter-spacing: .08em; }
.pair-card-heading strong { color: #725d34; font-size: .75rem; }
.pair-reference { color: #929b92; font-size: .63rem; font-variant-numeric: tabular-nums; white-space: nowrap; }
.pair-reference i { padding-inline: 3px; color: #b3bbb2; font-style: normal; }
.report-comparison { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; padding: 13px; }
.report-panel { min-width: 0; padding: 12px; border: 1px solid #e8ede6; border-radius: 10px; background: #fff; }
.candidate-panel { border-color: #e6ece3; background: #fdfefd; }
.existing-panel { border-color: #e5e9e3; background: #fcfdfb; }
.report-panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 9px; }
.report-type-label { display: inline-flex; align-items: center; gap: 6px; font-size: .56rem; font-weight: 750; letter-spacing: .07em; white-space: nowrap; }
.report-type-label i { width: 6px; height: 6px; border-radius: 50%; background: #6f946c; }
.candidate-label { color: #5b7e5d; }.existing-label { color: #728072; }.existing-label i { background: #909b90; }
.report-status-label { padding: 4px 6px; border-radius: 5px; font-size: .57rem; white-space: nowrap; }
.pending-label { background: #faf4e6; color: #92743c; }.active-label { background: #edf4eb; color: #587a59; }
.report-panel h3 { overflow: hidden; color: #344839; font-size: .87rem; text-overflow: ellipsis; white-space: nowrap; }
.report-meta { display: flex; overflow: hidden; align-items: center; gap: 4px; margin-top: 4px; color: #899389; font-size: .62rem; white-space: nowrap; }
.report-meta span { overflow: hidden; text-overflow: ellipsis; }
.report-meta i { flex: none; color: #b1b9b0; font-style: normal; }
.report-description { display: -webkit-box; overflow: hidden; min-height: 4.2em; margin-top: 9px; color: #657266; font-size: .69rem; line-height: 1.5; white-space: pre-wrap; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
.report-image, .no-photo { overflow: hidden; height: 142px; margin: 10px 0; border: 1px solid #e6ebe4; border-radius: 8px; background: #f5f7f3; }
.report-image img { display: block; width: 100%; height: 111px; object-fit: cover; }
.report-image figcaption { display: flex; align-items: center; gap: 5px; height: 30px; padding: 0 8px; color: #839084; font-size: .59rem; }
.report-image figcaption span { color: #789078; }
.no-photo { display: grid; align-content: center; justify-items: center; gap: 4px; color: #a2aaa1; }
.no-photo > span { font-size: 1.3rem; }
.no-photo p { font-size: .61rem; }
.report-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 9px 10px; padding: 10px 0; border-top: 1px solid #edf0eb; border-bottom: 1px solid #edf0eb; }
.report-facts > div { display: grid; min-width: 0; gap: 3px; }
.report-facts span { color: #99a198; font-size: .52rem; font-weight: 750; letter-spacing: .06em; }
.report-facts strong { overflow: hidden; color: #5a695b; font-size: .64rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.urgency-text.high { color: #9a5c4d; }.urgency-text.medium { color: #94743a; }.urgency-text.low { color: #577b59; }
.report-progress { display: flex; align-items: flex-start; gap: 7px; min-height: 48px; padding-top: 9px; }
.progress-mark { color: #789078; font-size: .84rem; }
.report-progress > div { display: grid; min-width: 0; flex: 1; gap: 3px; }
.report-progress small { color: #99a198; font-size: .52rem; font-weight: 750; letter-spacing: .06em; }
.report-progress p { display: -webkit-box; overflow: hidden; color: #768277; font-size: .63rem; line-height: 1.4; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.report-progress > b { display: grid; min-width: 18px; height: 18px; place-items: center; border-radius: 5px; background: #f1f4ef; color: #728073; font-size: .57rem; }
.compare-connector { position: absolute; z-index: 1; top: 50%; left: 50%; display: grid; width: 29px; height: 29px; place-items: center; border: 1px solid #e5eae3; border-radius: 50%; background: #fff; color: #8b958b; font-size: .56rem; font-weight: 750; transform: translate(-50%, -50%); }
.comparison-matrix { margin: 0 13px 13px; overflow: hidden; border: 1px solid #e5ebe3; border-radius: 9px; background: #fff; }
.matrix-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-bottom: 1px solid #edf0eb; background: #fafbf9; }
.matrix-heading > div { display: grid; gap: 3px; }
.matrix-heading > div > span { color: #718171; font-size: .56rem; font-weight: 750; letter-spacing: .08em; }
.matrix-heading p { color: #8a948a; font-size: .64rem; }
.matrix-source { padding: 4px 6px; border: 1px solid #e5ebe3; border-radius: 5px; color: #859185; font-size: .52rem; font-weight: 700; white-space: nowrap; }
.matrix-scroll { overflow-x: auto; }
.comparison-matrix table { width: 100%; min-width: 620px; border-collapse: collapse; text-align: left; }
.comparison-matrix th, .comparison-matrix td { padding: 8px 10px; border-bottom: 1px solid #f0f2ee; color: #677468; font-size: .63rem; vertical-align: middle; }
.comparison-matrix thead th { background: #fff; color: #929b92; font-size: .53rem; font-weight: 750; letter-spacing: .045em; }
.comparison-matrix tbody th { width: 19%; color: #566657; font-weight: 650; }
.comparison-matrix tbody tr:last-child th, .comparison-matrix tbody tr:last-child td { border-bottom: 0; }
.comparison-result { display: inline-flex; align-items: center; padding: 3px 6px; border-radius: 5px; font-size: .56rem; font-weight: 650; white-space: nowrap; }
.comparison-result.match { background: #edf5eb; color: #557b58; }
.comparison-result.different { background: #f4f2ed; color: #85775a; }
.comparison-result.review { background: #edf3f6; color: #607e8b; }
.comparison-result.incomplete { background: #f7f1e8; color: #947747; }
.pair-decision { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 11px 14px; border-top: 1px solid #edf0eb; background: #fbfcfa; }
.pair-decision > p { color: #737f74; font-size: .67rem; }
.pair-decision > div { display: flex; flex: none; gap: 7px; }
.split-button, .merge-button { display: inline-flex; min-height: 34px; align-items: center; gap: 6px; padding: 6px 10px; border: 1px solid #dfe6dd; border-radius: 7px; background: #fff; color: #677568; font-size: .67rem; font-weight: 650; transition: background .14s ease, border-color .14s ease; }
.split-button:hover { border-color: #d2ddd0; background: #f6f8f5; }
.merge-button { border-color: #496c4d; background: #496c4d; color: #fff; }
.merge-button:hover { border-color: #3f6043; background: #3f6043; }
.cluster-empty { display: grid; justify-items: center; padding: 47px 20px; text-align: center; }
.empty-icon { display: grid; width: 54px; height: 54px; place-items: center; margin-bottom: 12px; border: 1px solid #e3ebe0; border-radius: 16px; background: #f5f8f3; }
.empty-icon svg { width: 34px; fill: none; stroke: #648366; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.empty-kicker { color: #829282; font-size: .56rem; font-weight: 750; letter-spacing: .12em; }
.cluster-empty h3 { margin-top: 5px; color: #344839; font-size: .95rem; }
.cluster-empty > p { max-width: 42ch; margin-top: 5px; color: #879187; font-size: .69rem; }
.cluster-empty button { margin-top: 9px; padding: 6px 9px; border: 0; border-radius: 6px; background: #f1f5ef; color: #527557; font-size: .67rem; font-weight: 650; }
.comparison-footnote { display: flex; gap: 7px; padding: 0 22px 14px; color: #8a948a; font-size: .64rem; }
.comparison-footnote span { color: #728a72; font-weight: 750; }
.decision-modal { display: grid; gap: 14px; }
.decision-summary { display: flex; align-items: flex-start; gap: 10px; padding: 12px; border: 1px solid #e6ebe4; border-radius: 9px; background: #f8faf7; }
.decision-summary.merge-summary { border-color: #dce8da; background: #f5f9f3; }.decision-summary.split-summary { border-color: #e7eae4; background: #fafbf9; }
.decision-icon { display: grid; width: 30px; height: 30px; flex: none; place-items: center; border: 1px solid #dce8da; border-radius: 8px; background: #fff; color: #557a58; font-size: .95rem; }
.decision-summary > div { display: grid; gap: 3px; }
.decision-summary strong { color: #415443; font-size: .8rem; }
.decision-summary p { color: #758176; font-size: .69rem; line-height: 1.45; }
.decision-pair-summary { display: grid; grid-template-columns: 1fr 25px 1fr; align-items: center; gap: 8px; padding: 12px; border: 1px solid #e9ede7; border-radius: 9px; }
.decision-pair-summary > div { display: grid; min-width: 0; gap: 4px; }
.decision-pair-summary > div > span { color: #929c92; font-size: .54rem; font-weight: 750; letter-spacing: .06em; }
.decision-pair-summary strong { overflow: hidden; color: #405243; font-size: .7rem; text-overflow: ellipsis; white-space: nowrap; }
.decision-pair-summary small { overflow: hidden; color: #899389; font-size: .62rem; text-overflow: ellipsis; white-space: nowrap; }
.decision-arrow { display: grid; width: 25px; height: 25px; place-items: center; border-radius: 50%; background: #f2f5f0; color: #7b8c7c; font-size: .72rem; }
.decision-actions { display: flex; justify-content: flex-end; gap: 8px; }
.decision-actions button:disabled { opacity: .7; cursor: wait; }
.split-progress-wrap { display: grid; gap: 7px; }
.split-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6ece4; }
.split-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #557a58, #91b282); transform: scaleX(0); transform-origin: left; animation: cluster-split-progress 1.1s ease-out forwards; }
.split-progress-wrap p { color: #557a58; font-size: .68rem; font-weight: 650; }
.split-spinner { display: inline-block; width: 13px; height: 13px; margin-left: 6px; border: 2px solid rgb(75 105 76 / 25%); border-top-color: #557a58; border-radius: 50%; vertical-align: middle; animation: cluster-split-spin .65s linear infinite; }
.confirm-merge .split-spinner { border-color: rgb(255 255 255 / 45%); border-top-color: #fff; }
.confirm-split:disabled { cursor: wait; opacity: .75; }
@keyframes cluster-split-progress { to { transform: scaleX(1); } }
@keyframes cluster-split-spin { to { transform: rotate(360deg); } }
.cancel-decision, .confirm-merge, .confirm-split { min-height: 37px; padding: 7px 11px; border: 1px solid #e0e6de; border-radius: 8px; background: #fff; color: #637264; font-size: .7rem; font-weight: 650; }
.cancel-decision:hover { background: #f7faf6; }
.confirm-merge { border-color: #496c4d; background: #496c4d; color: #fff; }.confirm-merge:hover { background: #3f6043; }
.confirm-split { border-color: #dce5da; background: #f7faf6; color: #4e6e51; }.confirm-split:hover { background: #edf4eb; }
@media (max-width: 900px) {
  .clustering-guide { align-items: flex-start; flex-direction: column; gap: 9px; }
  .guide-item { padding: 0; }
  .guide-divider { width: 100%; height: 1px; }
}
@media (max-width: 700px) {
  .clustering-page { gap: 15px; }
  .clustering-heading { align-items: flex-start; flex-direction: column; gap: 13px; }
  .review-counter { margin: 0; }
  .comparison-heading { align-items: flex-start; flex-direction: column; gap: 8px; padding: 17px 14px 12px; }
  .comparison-tools { align-items: flex-start; flex-direction: column; padding-inline: 14px; }
  .cluster-search { width: 100%; }
  .pair-list { padding: 12px; }
  .comparison-matrix { margin: 0 10px 10px; }
  .report-comparison { grid-template-columns: 1fr; gap: 9px; padding: 10px; }
  .compare-connector { top: 50%; }
  .report-image, .no-photo { height: 126px; }
  .report-image img { height: 95px; }
  .pair-decision { align-items: flex-start; flex-direction: column; padding-inline: 11px; }
  .pair-decision > div { width: 100%; }
  .pair-decision button { flex: 1; justify-content: center; padding-inline: 6px; font-size: .62rem; }
  .comparison-footnote { padding-inline: 14px; }
}
@media (max-width: 430px) {
  .pair-card-heading { align-items: flex-start; }
  .report-panel-heading { align-items: flex-start; flex-direction: column; gap: 6px; }
  .report-facts { gap: 8px; }
  .decision-pair-summary { grid-template-columns: 1fr; }
  .decision-arrow { justify-self: center; transform: rotate(90deg); }
  .decision-actions { flex-direction: column-reverse; }
  .decision-actions button { width: 100%; }
}
@media (prefers-reduced-motion: reduce) { .split-button, .merge-button, .view-switch button { transition: none; } }
</style>
