<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { db } from '@/services/store'
import { rupiah } from '@/services/mock'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'

const route = useRoute()
const { user } = useAuth()
const tipe = computed(() => route.meta.tipe || 'baru')
const cancelTarget = ref(null)
const activeFilter = ref('SEMUA')
const normalizedName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const filters = [
  { value: 'SEMUA', label: 'Semua' },
  { value: 'MENUNGGU', label: 'Diproses' },
  { value: 'DISETUJUI', label: 'Disetujui & menunggu pembayaran' },
  { value: 'SELESAI', label: 'Selesai' },
  { value: 'DITOLAK', label: 'Ditolak' },
  { value: 'GAGAL_DIBAYAR', label: 'Gagal dibayar' },
  { value: 'DIBATALKAN', label: 'Dibatalkan' }
]
const allApplications = computed(() => db.pengajuan
  .filter(application => application.tipe === tipe.value && (!user.value?.nama || normalizedName(application.pemohon) === normalizedName(user.value.nama)))
  .slice()
  .reverse())
const activeStatuses = ['MENUNGGU', 'DISETUJUI']
onMounted(() => {
  const activeApplication = allApplications.value.find(application => activeStatuses.includes(application.status))
  if (activeApplication) activeFilter.value = activeApplication.status
})
const applications = computed(() => activeFilter.value === 'SEMUA'
  ? allApplications.value
  : allApplications.value.filter(application => application.status === activeFilter.value))
const count = status => allApplications.value.filter(application => application.status === status).length
const pageTitle = computed(() => tipe.value === 'baru' ? 'Riwayat pengajuan lapak' : 'Riwayat perpanjangan lapak')
const paymentDeadline = application => {
  const invoice = db.retribusiTagihan.find(item => item.pengajuanId === application.id)
  if (invoice?.batasPembayaran) return invoice.batasPembayaran
  const approvedAt = application.ditinjauPada || application.disetujuiPada
  if (!approvedAt) return ''
  const deadline = new Date(approvedAt)
  deadline.setDate(deadline.getDate() + 3)
  return deadline.toISOString()
}
const paymentDeadlineLabel = application => {
  const deadline = paymentDeadline(application)
  return deadline
    ? new Date(deadline).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'maksimal 3 hari setelah disetujui'
}
const statusInfo = status => ({
  MENUNGGU: { label: 'Sedang diverifikasi', tone: 'pending', short: 'Diproses' },
  DISETUJUI: { label: 'Pengajuan disetujui', tone: 'approved', short: 'Disetujui' },
  SELESAI: { label: 'Sewa berhasil dibayar', tone: 'approved', short: 'Selesai' },
  DITOLAK: { label: 'Perlu diperhatikan', tone: 'rejected', short: 'Ditolak' },
  GAGAL_DIBAYAR: { label: 'Tagihan kedaluwarsa', tone: 'rejected', short: 'Gagal dibayar' },
  DIBATALKAN: { label: 'Pengajuan dibatalkan', tone: 'cancelled', short: 'Dibatalkan' }
})[status] || { label: status, tone: 'pending', short: status }
const timeline = application => {
  const steps = [{ label: 'Pengajuan dikirim', done: true, date: application.tgl }]
  if (application.status === 'DIBATALKAN') {
    steps.push({ label: 'Dibatalkan oleh Anda', done: true, date: '' })
    return steps
  }
  steps.push({ label: 'Verifikasi UPT Pasar', done: ['DISETUJUI', 'DITOLAK', 'SELESAI', 'GAGAL_DIBAYAR'].includes(application.status), date: '' })
  if (application.status === 'DISETUJUI') steps.push({ label: 'Menunggu pembayaran sewa', done: false, date: '' })
  else if (application.status === 'SELESAI') steps.push({ label: 'Pembayaran berhasil', done: true, date: application.dibayarPada ? new Date(application.dibayarPada).toLocaleDateString('id-ID') : '' })
  else if (application.status === 'GAGAL_DIBAYAR') steps.push({ label: 'Batas pembayaran terlewati', done: true, date: '' })
  else if (application.status === 'DITOLAK') steps.push({ label: 'Pengajuan ditolak', done: true, date: '' })
  else steps.push({ label: 'Keputusan UPT Pasar', done: false, date: '' })
  return steps
}
const cancel = () => {
  if (!cancelTarget.value || cancelTarget.value.status !== 'MENUNGGU') return
  cancelTarget.value.status = 'DIBATALKAN'
  cancelTarget.value.dibatalkanPada = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  cancelTarget.value = null
  toast('Pengajuan berhasil dibatalkan.')
}
</script>

<template>
  <div class="application-history">
    <header class="history-heading">
      <div>
        <p class="history-eyebrow"><span></span> RUANG USAHA ANDA</p>
        <h1>{{ pageTitle }}</h1>
        <p class="history-intro">Pantau proses pengajuan lapak Anda, lihat keputusan verifikasi, dan lanjutkan ke pembayaran saat disetujui.</p>
      </div>
      <router-link class="new-application-link" :to="tipe === 'baru' ? '/pengajuan-lapak' : '/perpanjangan'">
        <span aria-hidden="true">＋</span>{{ tipe === 'baru' ? 'Ajukan lapak' : 'Ajukan perpanjangan' }}
      </router-link>
    </header>

    <section class="history-summary" aria-label="Ringkasan status pengajuan">
      <div class="summary-intro"><span class="summary-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4.5h14v16H5zM8 8h8M8 12h8m-8 4h5"></path></svg></span><div><strong>{{ allApplications.length }}</strong><span>Total pengajuan</span></div></div>
      <div class="summary-stat"><span class="summary-dot pending-dot"></span><div><strong>{{ count('MENUNGGU') }}</strong><span>Dalam proses</span></div></div>
      <div class="summary-stat"><span class="summary-dot approved-dot"></span><div><strong>{{ count('DISETUJUI') + count('SELESAI') }}</strong><span>Disetujui &amp; menunggu pembayaran</span></div></div>
      <div class="summary-stat"><span class="summary-dot rejected-dot"></span><div><strong>{{ count('DITOLAK') }}</strong><span>Ditolak</span></div></div>
      <div class="summary-note"><span class="online-dot"></span>Data pengajuan Anda</div>
    </section>

    <section class="application-flow" aria-labelledby="history-flow-title">
      <div class="flow-heading">
        <div><p class="history-section-eyebrow">PANDUAN PROSES</p><h2 id="history-flow-title">Alur pengajuan lapak</h2></div>
        <p>Gunakan panduan ini untuk mengetahui langkah berikutnya.</p>
      </div>
      <ol class="flow-steps">
        <li><span class="flow-step-number">1</span><div><strong>Pilih lapak dan isi form</strong><p>Pilih lapak kosong, lalu lengkapi nama usaha dan barang yang dijual.</p></div></li>
        <li><span class="flow-step-number">2</span><div><strong>Tunggu verifikasi UPT Pasar</strong><p>UPT Pasar memeriksa data dan dokumen pengajuan Anda.</p></div></li>
        <li><span class="flow-step-number">3</span><div><strong>Bayar maksimal 3 hari</strong><p>Jika disetujui, lakukan pembayaran. Jika lewat, lapak dilepas kembali ke publik.</p></div></li>
        <li><span class="flow-step-number">4</span><div><strong>Lapak menjadi milik Anda</strong><p>Lapak resmi tercatat setelah pembayaran berhasil diverifikasi.</p></div></li>
        <li class="flow-step-rejected"><span class="flow-step-number">5</span><div><strong>Jika ditolak, ajukan ulang</strong><p>Periksa alasan penolakan dan pastikan form diisi dengan benar.</p></div></li>
      </ol>
    </section>

    <section class="history-list-section" aria-label="Daftar pengajuan">
      <header class="list-heading">
        <div><h2>Daftar pengajuan</h2><p>Riwayat pribadi Anda, dari yang terbaru.</p></div>
        <span class="list-count">{{ applications.length }} pengajuan</span>
      </header>
      <nav class="history-filters" aria-label="Filter status">
        <button v-for="filter in filters" :key="filter.value" type="button" :class="['history-filter', { active: activeFilter === filter.value }]" :aria-pressed="activeFilter === filter.value" @click="activeFilter = filter.value">
          {{ filter.label }}<span v-if="filter.value === 'MENUNGGU' && count('MENUNGGU')">{{ count('MENUNGGU') }}</span>
        </button>
      </nav>

      <div v-if="applications.length" class="application-list">
        <article v-for="application in applications" :key="application.id" :class="['application-card', `card-${statusInfo(application.status).tone}`]">
          <div class="application-card-main">
            <header class="application-card-header">
              <div class="application-identity">
                <span class="stall-monogram" aria-hidden="true">{{ application.kode?.split('-')[0] }}</span>
                <div><span class="application-kicker">{{ tipe === 'baru' ? 'PENGAJUAN LAPAK' : 'PERPANJANGAN LAPAK' }} <span>·</span> {{ application.kode }}</span><h3>{{ application.nama }}</h3></div>
              </div>
              <span :class="['application-status', statusInfo(application.status).tone]"><i></i>{{ statusInfo(application.status).label }}</span>
            </header>

            <div class="application-meta">
              <span><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2"></rect><path d="M6.5 3v3m7-3v3M3 8h14"></path></svg>Diajukan {{ application.tgl }}</span>
              <span v-if="application.barang?.length" class="meta-separator" aria-hidden="true"></span>
              <span v-if="application.barang?.length"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14v11H3zM6 3.5v4m8-4v4M3 9h14"></path></svg>{{ application.barang.length }} jenis barang</span>
              <span class="meta-separator" aria-hidden="true"></span>
              <strong>{{ rupiah(application.harga) }} <small>/ 6 bulan</small></strong>
            </div>

            <div v-if="application.barang?.length" class="application-goods"><span v-for="good in application.barang" :key="good">{{ good }}</span></div>

            <div class="progress-track" :class="`progress-${statusInfo(application.status).tone}`" aria-label="Progres pengajuan">
              <div v-for="(step, index) in timeline(application)" :key="step.label" class="progress-step" :class="{ complete: step.done, current: !step.done && index === timeline(application).findIndex(item => !item.done) }">
                <span class="step-marker"><svg v-if="step.done" viewBox="0 0 12 12" aria-hidden="true"><path d="m2 6 2.5 2.5L10 3"></path></svg><span v-else>{{ index + 1 }}</span></span>
                <span class="step-copy"><strong>{{ step.label }}</strong><small v-if="step.date">{{ step.date }}</small></span>
                <span v-if="index < timeline(application).length - 1" class="step-connector" :class="{ filled: step.done }"></span>
              </div>
            </div>

            <div v-if="application.status === 'DITOLAK' && application.alasan" class="rejection-reason">
              <span class="reason-icon" aria-hidden="true">!</span><div><strong>Catatan dari UPT Pasar</strong><p>{{ application.alasan }}</p></div>
            </div>
            <div v-else-if="application.status === 'MENUNGGU'" class="pending-note"><span class="pending-note-dot"></span>Pengajuan Anda sedang ditinjau. Anda masih dapat membatalkannya sebelum diproses.</div>
            <div v-else-if="application.status === 'DISETUJUI'" class="approved-note payment-deadline-note"><span aria-hidden="true">✓</span><div><strong>Pengajuan disetujui. Selesaikan pembayaran sebelum {{ paymentDeadlineLabel(application) }}.</strong><p>Batas pembayaran adalah 3 hari. Jika lewat, lapak akan dilepas kembali ke publik.</p></div></div>
            <div v-else-if="application.status === 'SELESAI'" class="approved-note"><span aria-hidden="true">✓</span>Pembayaran berhasil{{ application.dibayarPada ? ` pada ${new Date(application.dibayarPada).toLocaleDateString('id-ID')}` : '' }}. Lapak Anda sudah tercatat di Profil Usaha.</div>
            <div v-else-if="application.status === 'GAGAL_DIBAYAR'" class="rejection-reason"><span class="reason-icon" aria-hidden="true">!</span><div><strong>Tagihan tidak dibayar tepat waktu</strong><p>Batas pembayaran 3 hari telah terlewati. Hold lapak dilepas dan lapak dapat diajukan pedagang lain.</p></div></div>
            <div v-else-if="application.status === 'DIBATALKAN'" class="cancelled-note">Pengajuan ini telah dibatalkan{{ application.dibatalkanPada ? ` pada ${application.dibatalkanPada}` : '' }}.</div>

            <footer class="application-actions">
              <span class="application-id">ID PENGAJUAN <strong>#{{ application.id }}</strong></span>
              <button v-if="application.status === 'MENUNGGU'" class="cancel-action" type="button" @click="cancelTarget = application">Batalkan pengajuan</button>
              <router-link v-if="application.status === 'DISETUJUI'" class="payment-action" :to="{ path: '/pembayaran', query: { pengajuan: application.id } }">Lanjutkan ke pembayaran <span aria-hidden="true">→</span></router-link>
              <router-link v-if="application.status === 'SELESAI'" class="payment-action" :to="{ path: '/pembayaran', query: { tab: 'RIWAYAT' } }">Lihat bukti pembayaran <span aria-hidden="true">→</span></router-link>
              <router-link v-if="application.status === 'GAGAL_DIBAYAR'" class="retry-action" :to="tipe === 'baru' ? '/pengajuan-lapak' : '/perpanjangan'">{{ tipe === 'baru' ? 'Cari lapak lain' : 'Ajukan perpanjangan' }} <span aria-hidden="true">→</span></router-link>
              <router-link v-if="application.status === 'DITOLAK'" class="retry-action" :to="tipe === 'baru' ? '/pengajuan-lapak' : '/perpanjangan'">Ajukan kembali <span aria-hidden="true">→</span></router-link>
            </footer>
          </div>
        </article>
      </div>

      <div v-else class="history-empty">
        <div class="empty-illustration" aria-hidden="true"><svg viewBox="0 0 100 90"><path d="M15 74h70M22 74V37h56v37M18 37h64L75 22H25L18 37Z"></path><path d="M29 37v8h42v-8M34 45v29m16-29v29m16-29v29"></path><circle cx="50" cy="59" r="5"></circle></svg></div>
        <span class="empty-eyebrow">{{ activeFilter === 'SEMUA' ? 'MULAI LANGKAH BARU' : 'FILTER PENGAJUAN' }}</span>
        <h3>{{ activeFilter === 'SEMUA' ? 'Belum ada riwayat pengajuan' : 'Tidak ada pengajuan di status ini' }}</h3>
        <p>{{ activeFilter === 'SEMUA' ? 'Pengajuan lapak Anda akan tercatat di sini. Temukan lokasi yang cocok untuk memulai usaha di pasar.' : 'Coba pilih status lain untuk melihat riwayat pengajuan Anda.' }}</p>
        <router-link v-if="activeFilter === 'SEMUA'" class="btn alt" :to="tipe === 'baru' ? '/pengajuan-lapak' : '/perpanjangan'">{{ tipe === 'baru' ? 'Jelajahi lapak' : 'Lihat lapak saya' }} <span aria-hidden="true">→</span></router-link>
        <button v-else class="empty-reset" type="button" @click="activeFilter = 'SEMUA'">Lihat semua pengajuan</button>
      </div>
    </section>
    <p class="history-footnote"><span aria-hidden="true">i</span> Status pengajuan diperbarui oleh UPT Pasar. Hubungi petugas pasar jika Anda membutuhkan bantuan.</p>
  </div>

  <Modal :open="!!cancelTarget" title="Batalkan pengajuan?" @close="cancelTarget = null">
    <div v-if="cancelTarget" class="cancel-confirmation">
      <div class="cancel-warning-icon" aria-hidden="true">!</div>
      <h3>Anda yakin ingin membatalkan?</h3>
      <p>Pengajuan <strong>{{ cancelTarget.nama }}</strong> untuk lapak <strong>{{ cancelTarget.kode }}</strong> akan dihentikan. Tindakan ini tidak dapat dibatalkan.</p>
      <div class="cancel-confirm-actions"><button class="btn ghost" type="button" @click="cancelTarget = null">Kembali</button><button class="confirm-cancel-button" type="button" @click="cancel">Ya, batalkan pengajuan</button></div>
    </div>
  </Modal>
</template>

<style scoped>
.application-history { --history-line: #e4eae2; display: grid; gap: 20px; }
.history-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding-top: 2px; }
.history-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; color: var(--daun-dark); font-size: .67rem; font-weight: 700; letter-spacing: .12em; }
.history-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.history-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.history-intro { max-width: 67ch; margin-top: 7px; color: var(--ink2); font-size: .89rem; }
.application-flow { padding: 17px 19px 18px; border: 1px solid #dfe9dc; border-radius: 15px; background: #f7faf6; }
.flow-heading { display: flex; align-items: end; justify-content: space-between; gap: 14px; }
.history-section-eyebrow { color: var(--daun-dark); font-size: .62rem; font-weight: 700; letter-spacing: .1em; }
.flow-heading h2 { margin-top: 4px; font-size: 1rem; }
.flow-heading > p { max-width: 30ch; color: var(--ink2); font-size: .74rem; text-align: right; }
.flow-steps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0; margin: 16px 0 0; padding: 0; list-style: none; }
.flow-steps li { position: relative; display: grid; grid-template-rows: auto 1fr; gap: 8px; min-width: 0; padding: 0 14px; }
.flow-steps li:first-child { padding-left: 0; }
.flow-steps li:last-child { padding-right: 0; }
.flow-steps li:not(:last-child)::after { position: absolute; top: 12px; right: -1px; left: 37px; height: 1px; background: #d3e2d0; content: ''; }
.flow-step-number { position: relative; z-index: 1; display: grid; width: 25px; height: 25px; place-items: center; border: 1px solid #c9ddc7; border-radius: 50%; background: #e8f2e6; color: var(--daun-dark); font: 700 .68rem var(--f-d); }
.flow-steps strong { display: block; max-width: 19ch; color: var(--ink-strong); font-size: .72rem; line-height: 1.3; }
.flow-steps p { max-width: 23ch; margin-top: 4px; color: var(--ink2); font-size: .64rem; line-height: 1.45; }
.flow-step-rejected .flow-step-number { border-color: #e7d4ca; background: #fff3ee; color: #9a5743; }
.flow-step-rejected strong { color: #71483d; }
.new-application-link { display: inline-flex; min-height: 41px; flex: none; align-items: center; gap: 7px; padding: 8px 13px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--daun-dark); font-size: .77rem; font-weight: 650; text-decoration: none; transition: background 150ms ease, border-color 150ms ease; }
.new-application-link > span { font-size: 1.05rem; }
.history-summary { display: flex; min-height: 77px; align-items: center; padding: 12px 17px; border: 1px solid var(--history-line); border-radius: 14px; background: #fff; }
.summary-intro, .summary-stat { display: flex; min-width: 145px; align-items: center; gap: 10px; padding: 0 18px; border-right: 1px solid var(--history-line); }
.summary-intro { padding-left: 2px; }
.summary-icon { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border: 1px solid #e1e9df; border-radius: 10px; background: #f3f8f2; }
.summary-icon svg { width: 18px; fill: none; stroke: #557357; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.summary-intro > div, .summary-stat > div { display: grid; gap: 1px; }
.summary-intro strong, .summary-stat strong { color: var(--ink-strong); font: 700 1.08rem/1.15 var(--f-d); font-variant-numeric: tabular-nums; }
.summary-intro div span, .summary-stat div span { color: var(--ink2); font-size: .71rem; white-space: nowrap; }
.summary-stat { min-width: 134px; }
.summary-dot, .online-dot { width: 8px; height: 8px; flex: none; border-radius: 50%; }
.pending-dot { background: #c49336; }
.approved-dot { background: #4c8757; }
.rejected-dot { background: #b94e3d; }
.summary-note { display: flex; align-items: center; gap: 7px; margin-left: auto; padding-left: 14px; color: var(--ink2); font-size: .72rem; white-space: nowrap; }
.online-dot { width: 6px; height: 6px; background: #639568; }
.history-list-section { overflow: hidden; border: 1px solid var(--history-line); border-radius: 15px; background: #fff; }
.list-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 19px 21px 14px; }
.list-heading h2 { font-size: 1.13rem; }
.list-heading p { margin-top: 3px; color: var(--ink2); font-size: .77rem; }
.list-count { flex: none; padding: 5px 9px; border: 1px solid var(--history-line); border-radius: 999px; background: var(--paper); color: var(--ink2); font-size: .69rem; }
.history-filters { display: flex; gap: 18px; overflow-x: auto; padding: 0 21px; border-bottom: 1px solid var(--history-line); scrollbar-width: none; }
.history-filters::-webkit-scrollbar { display: none; }
.history-filter { position: relative; display: inline-flex; min-height: 42px; flex: none; align-items: center; gap: 6px; padding: 0 1px; border: 0; background: transparent; color: #78847a; font-size: .77rem; font-weight: 550; white-space: nowrap; }
.history-filter.active { color: var(--daun-dark); font-weight: 700; }
.history-filter.active::after { position: absolute; right: 0; bottom: -1px; left: 0; height: 2px; border-radius: 3px 3px 0 0; background: var(--daun); content: ''; }
.history-filter > span { display: grid; min-width: 18px; height: 18px; place-items: center; border-radius: 999px; background: #fff2d6; color: #765a19; font-size: .65rem; font-weight: 700; }
.application-list { display: grid; gap: 0; }
.application-card { padding: 20px 21px 17px; border-bottom: 1px solid var(--history-line); }
.application-card:last-child { border-bottom: 0; }
.application-card-main { max-width: 1000px; }
.application-card-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.application-identity { display: flex; min-width: 0; align-items: center; gap: 12px; }
.stall-monogram { display: grid; width: 42px; height: 42px; flex: none; place-items: center; border: 1px solid #dfe8dc; border-radius: 12px; background: #f3f7f1; color: var(--daun-dark); font: 700 .83rem var(--f-d); }
.application-kicker { color: #89948a; font-size: .61rem; font-weight: 700; letter-spacing: .075em; }
.application-kicker > span { padding-inline: 3px; color: #a7b0a5; }
.application-identity h3 { margin-top: 3px; overflow-wrap: anywhere; font-size: 1.04rem; letter-spacing: -.015em; }
.application-status { display: inline-flex; min-height: 27px; flex: none; align-items: center; gap: 6px; padding: 5px 9px; border: 1px solid transparent; border-radius: 999px; font-size: .68rem; font-weight: 650; white-space: nowrap; }
.application-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.application-status.pending { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.application-status.approved { border-color: #d7e8d6; background: #eaf4e9; color: #356a43; }
.application-status.rejected { border-color: #efd7d1; background: #fff1ed; color: #923d30; }
.application-status.cancelled { border-color: #e0e5df; background: #f2f4f0; color: #6b776c; }
.application-meta { display: flex; align-items: center; gap: 9px; flex-wrap: wrap; margin: 12px 0 0 54px; color: var(--ink2); font-size: .71rem; }
.application-meta > span:not(.meta-separator) { display: inline-flex; align-items: center; gap: 5px; }
.application-meta svg { width: 14px; height: 14px; fill: none; stroke: #8d998e; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.25; }
.application-meta strong { color: var(--ink-strong); font-size: .73rem; font-weight: 650; font-variant-numeric: tabular-nums; }
.application-meta strong small { color: var(--ink2); font-size: .67rem; font-weight: 450; }
.meta-separator { width: 3px; height: 3px; border-radius: 50%; background: #b3bcb1; }
.application-goods { display: flex; flex-wrap: wrap; gap: 5px; margin: 10px 0 0 54px; }
.application-goods span { padding: 4px 8px; border: 1px solid #e4eae2; border-radius: 999px; background: #fafbf9; color: #58665a; font-size: .66rem; }
.progress-track { display: flex; max-width: 680px; align-items: flex-start; margin: 20px 0 0 54px; }
.progress-step { position: relative; display: flex; min-width: 0; flex: 1; align-items: flex-start; gap: 7px; }
.step-marker { z-index: 1; display: grid; width: 19px; height: 19px; flex: none; place-items: center; border: 1px solid #dce3da; border-radius: 50%; background: #fff; color: #88948a; font-size: .61rem; font-weight: 650; }
.step-marker svg { width: 11px; fill: none; stroke: #fff; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.progress-step.complete .step-marker { border-color: #58835b; background: #58835b; }
.progress-step.current .step-marker { border-color: #aeb8ac; background: #fff; color: #6a796b; box-shadow: 0 0 0 3px #f1f5ef; }
.step-copy { display: grid; gap: 2px; padding-top: 2px; }
.step-copy strong { color: #7d897e; font-size: .67rem; font-weight: 550; line-height: 1.3; }
.progress-step.complete .step-copy strong { color: #506151; }
.progress-step.current .step-copy strong { color: var(--ink-strong); font-weight: 650; }
.step-copy small { color: #929d92; font-size: .62rem; }
.step-connector { position: absolute; top: 9px; right: 6px; left: 20px; height: 1px; transform: translateX(5px); background: #e3e8e1; }
.step-connector.filled { background: #9cbd9b; }
.rejection-reason { display: flex; max-width: 680px; align-items: flex-start; gap: 9px; margin: 14px 0 0 54px; padding: 11px 12px; border: 1px solid #f0d8d1; border-radius: 10px; background: #fff8f5; }
.reason-icon { display: grid; width: 18px; height: 18px; flex: none; place-items: center; border-radius: 50%; background: #f5e1dc; color: #923d30; font-size: .7rem; font-weight: 750; }
.rejection-reason strong { color: #7d3e33; font-size: .7rem; }
.rejection-reason p { margin-top: 3px; color: #78564f; font-size: .73rem; line-height: 1.45; }
.pending-note, .approved-note, .cancelled-note { display: flex; max-width: 680px; align-items: center; gap: 7px; margin: 12px 0 0 54px; color: #7b7768; font-size: .69rem; }
.pending-note-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: #c49336; }
.approved-note { color: #426d47; }
.approved-note > span { display: grid; width: 16px; height: 16px; flex: none; place-items: center; border-radius: 50%; background: #e6f1e5; color: #356a43; font-size: .64rem; font-weight: 700; }
.payment-deadline-note { align-items: flex-start; }
.payment-deadline-note strong { color: #356a43; font-size: .7rem; font-weight: 700; }
.payment-deadline-note p { margin-top: 3px; color: #6d806e; font-size: .67rem; line-height: 1.4; }
.cancelled-note { color: #7c877d; }
.application-actions { display: flex; max-width: 1000px; min-height: 31px; align-items: center; gap: 12px; margin: 12px 0 0 54px; }
.application-id { color: #9aa49a; font-size: .58rem; font-weight: 650; letter-spacing: .06em; }
.application-id strong { margin-left: 3px; color: #778478; font-size: .65rem; font-variant-numeric: tabular-nums; letter-spacing: 0; }
.cancel-action, .retry-action, .payment-action { margin-left: auto; }
.cancel-action { padding: 7px 10px; border: 1px solid #e5e9e3; border-radius: 8px; background: #fff; color: #657165; font-size: .69rem; font-weight: 600; }
.retry-action { color: #8d4a3e; font-size: .72rem; font-weight: 650; text-decoration: none; }
.payment-action { display: inline-flex; min-height: 35px; align-items: center; gap: 5px; padding: 7px 11px; border: 1px solid var(--daun); border-radius: 8px; background: var(--daun); color: #fff; font-size: .7rem; font-weight: 650; text-decoration: none; transition: background 150ms ease; }
.history-empty { display: grid; justify-items: center; padding: 43px 20px 48px; text-align: center; }
.empty-illustration { display: grid; width: 80px; height: 80px; place-items: center; margin-bottom: 17px; border: 1px solid #e2ebe0; border-radius: 23px; background: #f5f9f3; }
.empty-illustration svg { width: 54px; fill: none; stroke: #618064; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.45; }
.empty-eyebrow { color: var(--daun-dark); font-size: .6rem; font-weight: 700; letter-spacing: .12em; }
.history-empty h3 { margin-top: 6px; font-size: 1.12rem; }
.history-empty > p { max-width: 45ch; margin-top: 6px; color: var(--ink2); font-size: .78rem; }
.history-empty .btn { min-height: 37px; margin-top: 17px; padding: 7px 12px; font-size: .72rem; }
.empty-reset { margin-top: 13px; padding: 7px 10px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--daun-dark); font-size: .74rem; font-weight: 650; }
.history-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .7rem; }
.history-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .6rem; font-weight: 700; }
.cancel-confirmation { display: grid; justify-items: center; padding: 5px 3px 1px; text-align: center; }
.cancel-warning-icon { display: grid; width: 47px; height: 47px; place-items: center; margin-bottom: 13px; border: 1px solid #f0d9d3; border-radius: 15px; background: #fff4f1; color: #9a493b; font: 750 1.2rem var(--f-d); }
.cancel-confirmation h3 { font-size: 1.07rem; }
.cancel-confirmation > p { max-width: 45ch; margin-top: 6px; color: var(--ink2); font-size: .8rem; }
.cancel-confirmation > p strong { color: var(--ink); }
.cancel-confirm-actions { display: flex; width: 100%; justify-content: center; gap: 8px; margin-top: 21px; }
.cancel-confirm-actions .btn { min-height: 39px; padding: 8px 12px; font-size: .74rem; }
.confirm-cancel-button { min-height: 39px; padding: 8px 12px; border: 1px solid #b65344; border-radius: 9px; background: #b65344; color: #fff; font-size: .74rem; font-weight: 650; }
@media (hover: hover) and (pointer: fine) {
  .new-application-link:hover, .cancel-action:hover, .empty-reset:hover { border-color: #c8d8c6; background: #f5f9f3; }
  .payment-action:hover { border-color: var(--daun-dark); background: var(--daun-dark); }
  .retry-action:hover { text-decoration: underline; text-underline-offset: 3px; }
  .confirm-cancel-button:hover { border-color: #963f33; background: #963f33; }
}
@media (max-width: 1000px) {
  .summary-intro, .summary-stat { min-width: 120px; padding-inline: 12px; }
  .summary-note { display: none; }
}
@media (max-width: 640px) {
  .application-history { gap: 16px; }
  .flow-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 18px; }
  .flow-steps li:nth-child(3)::after { display: none; }
  .history-heading { align-items: flex-start; flex-direction: column; gap: 13px; }
  .flow-heading { display: block; }
  .flow-heading > p { margin-top: 5px; text-align: left; }
  .flow-steps { grid-template-columns: 1fr; gap: 0; margin-top: 15px; }
  .flow-steps li, .flow-steps li:first-child, .flow-steps li:last-child { grid-template-columns: auto 1fr; grid-template-rows: auto; gap: 10px; padding: 0 0 15px; }
  .flow-steps li:not(:last-child)::after { top: 25px; right: auto; bottom: 0; left: 12px; width: 1px; height: auto; }
  .flow-steps strong, .flow-steps p { max-width: none; }
  .history-heading h1 { font-size: 2rem; }
  .history-intro { font-size: .82rem; }
  .history-summary { min-height: 0; flex-wrap: wrap; row-gap: 13px; padding: 13px 10px; }
  .summary-intro, .summary-stat { min-width: 50%; flex: 1 1 50%; padding: 0 8px; border-right: 0; }
  .summary-intro, .summary-stat:nth-child(3) { border-right: 1px solid var(--history-line); }
  .summary-intro { padding-left: 4px; }
  .list-heading { padding: 16px 14px 12px; }
  .history-filters { gap: 15px; padding-inline: 14px; }
  .application-card { padding: 16px 14px; }
  .application-card-header { flex-direction: column; gap: 10px; }
  .application-status { align-self: flex-start; margin-left: 54px; }
  .application-meta, .application-goods, .progress-track, .rejection-reason, .pending-note, .approved-note, .cancelled-note, .application-actions { margin-left: 0; }
  .application-meta { gap: 7px; }
  .progress-track { flex-direction: column; gap: 7px; margin-top: 17px; }
  .progress-step { min-height: 24px; flex: none; align-items: center; }
  .step-copy { padding-top: 0; }
  .step-connector { top: 17px; bottom: -8px; left: 8px; width: 1px; height: auto; transform: none; }
  .application-actions { flex-wrap: wrap; margin-top: 14px; }
  .history-footnote { align-items: flex-start; line-height: 1.45; }
  .cancel-confirm-actions { flex-direction: column-reverse; }
  .cancel-confirm-actions .btn, .confirm-cancel-button { width: 100%; }
}
</style>