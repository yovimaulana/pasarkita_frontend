<script setup>
import { ref, computed } from 'vue'
import { db } from '@/services/store'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'

const { user } = useAuth()
const activeTab = ref('MENUNGGU')
const selectedRegistration = ref(null)
const approvalTarget = ref(null)
const approvalSubmitting = ref(false)
const rejectionTarget = ref(null)
const rejectionAction = ref('CORRECTION')
const rejectionReason = ref('')
const rejectionError = ref('')
const decisionSubmitting = ref(false)
const query = ref('')
const normalize = value => (value || '').trim().toLocaleLowerCase('id')
const roleName = role => ({ PEDAGANG: 'Pedagang', PETUGAS: 'Petugas lapangan', UPT: 'Admin UPT Pasar' })[role] || role
const pendingRegistrations = computed(() => db.registrasi.filter(registration => ['PENDING', 'KOREKSI'].includes(registration.status)))
const approvedRegistrations = computed(() => db.registrasi.filter(registration => registration.status === 'APPROVED'))
const rejectedRegistrations = computed(() => db.registrasi.filter(registration => registration.status === 'DITOLAK'))
const matchingRegistrations = list => {
  const search = normalize(query.value)
  return list.filter(registration => !search || [registration.nama, registration.nik, roleName(registration.role)].some(value => normalize(value).includes(search)))
}
const reviewList = computed(() => matchingRegistrations(pendingRegistrations.value))
const approvedList = computed(() => matchingRegistrations(approvedRegistrations.value))
const rejectedList = computed(() => matchingRegistrations(rejectedRegistrations.value))
const correctionCount = computed(() => pendingRegistrations.value.filter(registration => registration.status === 'KOREKSI').length)
const pendingCount = computed(() => pendingRegistrations.value.filter(registration => registration.status === 'PENDING').length)
const statusInfo = status => status === 'KOREKSI'
  ? { label: 'Menunggu koreksi', tone: 'correction' }
  : status === 'DITOLAK'
    ? { label: 'Ditolak', tone: 'rejected' }
    : status === 'APPROVED'
      ? { label: 'Disetujui', tone: 'approved' }
      : { label: 'Menunggu verifikasi', tone: 'pending' }
const submittedDate = registration => registration.diajukanPada
  ? new Date(registration.diajukanPada).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
  : 'Tanggal tidak tersedia'
const approve = registration => {
  approvalTarget.value = registration
  selectedRegistration.value = null
}
const closeApproval = () => {
  if (!approvalSubmitting.value) approvalTarget.value = null
}
const confirmApproval = async () => {
  if (!approvalTarget.value || approvalSubmitting.value) return
  const target = approvalTarget.value
  approvalSubmitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  Object.assign(target, {
    status: 'APPROVED', oleh: user.value?.nama || 'Petugas UPT',
    disetujuiPada: new Date().toISOString(), alasan: ''
  })
  approvalTarget.value = null
  approvalSubmitting.value = false
  toast(`Registrasi ${target.nama} berhasil disetujui.`)
}
const beginRejection = (registration, action = 'CORRECTION') => {
  rejectionTarget.value = registration
  rejectionAction.value = action
  selectedRegistration.value = null
  rejectionReason.value = ''
  rejectionError.value = ''
}
const closeRejection = () => {
  if (!decisionSubmitting.value) rejectionTarget.value = null
}
const submitDecision = async () => {
  if (decisionSubmitting.value) return
  if (!rejectionTarget.value) return
  const reason = rejectionReason.value.trim()
  if (reason.length < 8) {
    rejectionError.value = 'Tuliskan alasan minimal 8 karakter agar pemohon tahu apa yang perlu diperbaiki.'
    toast(rejectionError.value, 'err')
    return
  }
  const target = rejectionTarget.value
  const isRejection = rejectionAction.value === 'REJECT'
  decisionSubmitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  Object.assign(target, {
    status: isRejection ? 'DITOLAK' : 'KOREKSI', alasan: reason,
    oleh: user.value?.nama || 'Petugas UPT',
    ditolakPada: new Date().toISOString()
  })
  const name = target.nama
  rejectionTarget.value = null
  rejectionReason.value = ''
  rejectionError.value = ''
  selectedRegistration.value = null
  decisionSubmitting.value = false
  toast(isRejection ? `Registrasi ${name} ditolak.` : `Registrasi ${name} diajukan untuk koreksi.`)
}
const decisionTitle = computed(() => rejectionAction.value === 'REJECT' ? 'Tolak registrasi' : 'Ajukan koreksi')
const decisionDescription = computed(() => rejectionAction.value === 'REJECT'
  ? `${rejectionTarget.value?.nama || 'Pendaftar'} akan menerima keputusan penolakan ini.`
  : `${rejectionTarget.value?.nama || 'Pendaftar'} akan menerima alasan dan dapat memperbaiki datanya.`)
const decisionLabel = computed(() => rejectionAction.value === 'REJECT' ? 'Alasan penolakan' : 'Alasan koreksi')
const decisionButtonLabel = computed(() => rejectionAction.value === 'REJECT' ? 'Tolak registrasi' : 'Ajukan koreksi')
const dismissDetails = () => { selectedRegistration.value = null }
</script>

<template>
  <div class="verification-page">
    <header class="verification-heading">
      <div><p class="verification-eyebrow"><span></span> PUSAT VERIFIKASI AKUN</p><h1>Verifikasi registrasi</h1><p>Tinjau data pendaftar, berikan keputusan yang jelas, dan kelola akun yang telah disetujui.</p></div>
      <span class="reviewer-badge"><span class="reviewer-avatar">{{ (user?.nama || 'U').charAt(0) }}</span><span><small>Petugas peninjau</small><strong>{{ user?.nama || 'UPT Pasar' }}</strong></span></span>
    </header>

    <section class="verification-summary" aria-label="Ringkasan registrasi">
      <div class="summary-stat"><span class="summary-indicator pending-indicator"></span><div><strong>{{ pendingCount }}</strong><span>Menunggu verifikasi</span></div></div>
      <div class="summary-divider"></div>
      <div class="summary-stat"><span class="summary-indicator correction-indicator"></span><div><strong>{{ correctionCount }}</strong><span>Menunggu koreksi</span></div></div>
      <div class="summary-divider"></div>
      <div class="summary-stat"><span class="summary-indicator approved-indicator"></span><div><strong>{{ approvedRegistrations.length }}</strong><span>Sudah disetujui</span></div></div>
      <div class="summary-note"><span aria-hidden="true">✓</span>Setiap keputusan tercatat</div>
    </section>

    <section class="registrations-panel" aria-label="Permintaan registrasi">
      <header class="registrations-heading"><div><h2>Permintaan registrasi</h2><p>Periksa data pendaftar sebelum memberikan keputusan.</p></div><label class="registration-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"></circle><path d="m12.5 12.5 4 4"></path></svg><input v-model="query" type="search" placeholder="Cari nama, NIK, atau peran" aria-label="Cari pendaftar"></label></header>
      <nav class="registration-tabs" aria-label="Filter status registrasi">
        <button type="button" :class="{ active: activeTab === 'MENUNGGU' }" :aria-pressed="activeTab === 'MENUNGGU'" @click="activeTab = 'MENUNGGU'">Perlu diproses <span v-if="pendingRegistrations.length">{{ pendingRegistrations.length }}</span></button>
        <button type="button" :class="{ active: activeTab === 'DISETUJUI' }" :aria-pressed="activeTab === 'DISETUJUI'" @click="activeTab = 'DISETUJUI'">Sudah disetujui <span v-if="approvedRegistrations.length">{{ approvedRegistrations.length }}</span></button>
        <button type="button" :class="{ active: activeTab === 'DITOLAK' }" :aria-pressed="activeTab === 'DITOLAK'" @click="activeTab = 'DITOLAK'">Ditolak <span v-if="rejectedRegistrations.length">{{ rejectedRegistrations.length }}</span></button>
      </nav>

      <div v-if="activeTab === 'MENUNGGU' && reviewList.length" class="registration-list">
        <article v-for="registration in reviewList" :key="registration.id" class="registration-card">
          <div class="applicant-avatar" aria-hidden="true">{{ registration.nama?.trim().charAt(0).toUpperCase() || 'P' }}</div>
          <div class="applicant-main">
            <header class="applicant-heading"><div><span class="applicant-id">PENDAFTARAN <b>#{{ registration.id }}</b></span><h3>{{ registration.nama }}</h3></div><span :class="['registration-status', statusInfo(registration.status).tone]"><i></i>{{ statusInfo(registration.status).label }}</span></header>
            <div class="applicant-meta"><span class="role-pill">{{ roleName(registration.role) }}</span><span><b>NIK</b>{{ registration.nik }}</span><span><b>Diajukan</b>{{ submittedDate(registration) }}</span></div>
            <div v-if="registration.status === 'KOREKSI'" class="correction-note"><span aria-hidden="true">!</span><div><strong>Alasan perlu koreksi</strong><p>{{ registration.alasan }}</p></div></div>
            <footer class="applicant-actions"><button type="button" class="details-button" @click="selectedRegistration = registration">Tinjau detail <span aria-hidden="true">↗</span></button><button type="button" class="correction-button" @click="beginRejection(registration, 'CORRECTION')">Ajukan koreksi</button><button type="button" class="reject-button" @click="beginRejection(registration, 'REJECT')">Tolak registrasi</button><button type="button" class="approve-button" @click="approve(registration)"><span aria-hidden="true">✓</span>Setujui registrasi</button></footer>
          </div>
        </article>
      </div>
      <div v-else-if="activeTab === 'DISETUJUI' && approvedList.length" class="approved-table-wrap">
        <table class="approved-table"><thead><tr><th>PENDAFTAR</th><th>PERAN</th><th>DISETUJUI OLEH</th><th>TANGGAL PERSETUJUAN</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody><tr v-for="registration in approvedList" :key="registration.id"><td><button class="approved-person" type="button" @click="selectedRegistration = registration"><span>{{ registration.nama?.charAt(0).toUpperCase() || 'P' }}</span><strong>{{ registration.nama }}</strong></button></td><td>{{ roleName(registration.role) }}</td><td>{{ registration.oleh || '—' }}</td><td>{{ registration.disetujuiPada ? new Date(registration.disetujuiPada).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Tanggal tidak tersedia' }}</td><td><span class="approved-table-status"><i></i>Aktif</span></td><td><button class="table-detail-button" type="button" @click="selectedRegistration = registration">Lihat detail</button></td></tr></tbody></table>
      </div>
      <div v-else-if="activeTab === 'DITOLAK' && rejectedList.length" class="approved-table-wrap">
        <table class="approved-table rejected-table"><thead><tr><th>PENDAFTAR</th><th>PERAN</th><th>DITOLAK OLEH</th><th>TANGGAL PENOLAKAN</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody><tr v-for="registration in rejectedList" :key="registration.id"><td><button class="approved-person" type="button" @click="selectedRegistration = registration"><span>{{ registration.nama?.charAt(0).toUpperCase() || 'P' }}</span><strong>{{ registration.nama }}</strong></button></td><td>{{ roleName(registration.role) }}</td><td>{{ registration.oleh || '—' }}</td><td>{{ registration.ditolakPada ? new Date(registration.ditolakPada).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Tanggal tidak tersedia' }}</td><td><span class="rejected-table-status"><i></i>Ditolak</span></td><td><button class="table-detail-button" type="button" @click="selectedRegistration = registration">Lihat detail</button></td></tr></tbody></table>
      </div>
      <div v-else class="registration-empty"><span class="empty-state-icon" aria-hidden="true">{{ activeTab === 'MENUNGGU' ? '✓' : '◎' }}</span><h3>{{ query ? 'Pendaftar tidak ditemukan' : activeTab === 'MENUNGGU' ? 'Semua permintaan sudah ditinjau' : activeTab === 'DISETUJUI' ? 'Belum ada akun yang disetujui' : 'Belum ada registrasi yang ditolak' }}</h3><p>{{ query ? 'Coba kata kunci lain.' : activeTab === 'MENUNGGU' ? 'Permintaan baru dan yang menunggu koreksi akan muncul di sini.' : activeTab === 'DISETUJUI' ? 'Akun yang telah disetujui akan tercatat di daftar ini.' : 'Registrasi yang ditolak akan tercatat di daftar ini.' }}</p><button v-if="query" type="button" class="clear-search" @click="query = ''">Hapus pencarian</button></div>
      <footer class="panel-footnote"><span aria-hidden="true">i</span>Permintaan berstatus menunggu koreksi dapat ditinjau kembali setelah pemohon memperbaiki datanya.</footer>
    </section>
  </div>

  <Modal :open="!!selectedRegistration" :title="selectedRegistration ? `Detail registrasi · ${selectedRegistration.nama}` : 'Detail registrasi'" @close="dismissDetails">
    <article v-if="selectedRegistration" class="registration-detail">
      <div class="detail-applicant-banner"><span class="detail-avatar">{{ selectedRegistration.nama?.charAt(0).toUpperCase() || 'P' }}</span><div><span class="detail-kicker">PENDAFTAR <b>#{{ selectedRegistration.id }}</b></span><h3>{{ selectedRegistration.nama }}</h3><span>{{ roleName(selectedRegistration.role) }}</span></div><span :class="['registration-status', statusInfo(selectedRegistration.status).tone]"><i></i>{{ statusInfo(selectedRegistration.status).label }}</span></div>
      <div class="registration-facts"><div><span>NIK</span><strong>{{ selectedRegistration.nik }}</strong></div><div><span>Nomor WhatsApp</span><strong>{{ selectedRegistration.wa || 'Belum diisi' }}</strong></div><div class="fact-wide"><span>Alamat</span><strong>{{ selectedRegistration.alamat || 'Belum diisi' }}</strong></div><div><span>Tanggal pendaftaran</span><strong>{{ submittedDate(selectedRegistration) }}</strong></div><div v-if="selectedRegistration.oleh"><span>Ditinjau oleh</span><strong>{{ selectedRegistration.oleh }}</strong></div><div v-if="selectedRegistration.disetujuiPada"><span>Disetujui pada</span><strong>{{ new Date(selectedRegistration.disetujuiPada).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) }}</strong></div></div>
      <div class="document-section"><div><span class="detail-kicker">DOKUMEN</span><h4>Foto identitas pendaftar</h4></div><div v-if="selectedRegistration.fotoKtp" class="document-preview"><img :src="selectedRegistration.fotoKtp" :alt="`Foto KTP ${selectedRegistration.nama}`"></div><div class="document-row"><span class="document-icon" aria-hidden="true">▤</span><div><strong>Nomor Induk Kependudukan</strong><span>{{ selectedRegistration.nik }}</span></div><span class="document-status">{{ selectedRegistration.fotoKtp ? 'Foto tersedia' : 'Foto belum tersedia' }}</span></div><p v-if="!selectedRegistration.fotoKtp">Belum ada foto KTP pada data ini. Cocokkan nomor identitas dengan dokumen asli sesuai prosedur UPT.</p></div>
      <div v-if="selectedRegistration.alasan" class="detail-correction"><strong>Alasan menunggu koreksi</strong><p>{{ selectedRegistration.alasan }}</p></div>
      <div v-if="selectedRegistration.status !== 'APPROVED'" class="detail-actions"><button class="correction-button" type="button" @click="beginRejection(selectedRegistration, 'CORRECTION')">Ajukan koreksi</button><button class="reject-button" type="button" @click="beginRejection(selectedRegistration, 'REJECT')">Tolak registrasi</button><button class="approve-button" type="button" @click="approve(selectedRegistration)"><span aria-hidden="true">✓</span>Setujui registrasi</button></div>
    </article>
  </Modal>

  <Modal :open="!!approvalTarget" title="Konfirmasi persetujuan" @close="closeApproval">
    <section v-if="approvalTarget" class="approval-confirmation">
      <div class="approval-intro"><span class="approval-icon" aria-hidden="true">✓</span><div><h3>Setujui registrasi ini?</h3><p>{{ approvalTarget.nama }} akan mendapat akses sebagai {{ roleName(approvalTarget.role) }} setelah registrasi disetujui.</p></div></div>
      <div class="approval-summary"><span>Pendaftar</span><strong>{{ approvalTarget.nama }}</strong><span>Peran akun</span><strong>{{ roleName(approvalTarget.role) }}</strong></div>
      <p class="approval-note">Pastikan data dan dokumen pendaftar sudah sesuai sebelum memberikan persetujuan.</p>
      <div v-if="approvalSubmitting" class="approval-progress" role="status" aria-label="Sedang menyetujui registrasi"><span></span></div>
      <p v-if="approvalSubmitting" class="approval-progress-label">Memproses persetujuan registrasi…</p>
      <footer class="approval-actions"><button class="btn ghost" type="button" :disabled="approvalSubmitting" @click="closeApproval">Periksa lagi</button><button class="approval-confirm-button" type="button" :disabled="approvalSubmitting" :aria-busy="approvalSubmitting" @click="confirmApproval"><span>{{ approvalSubmitting ? 'Memproses…' : 'Ya, setujui' }}</span><span v-if="approvalSubmitting" class="approval-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">✓</span></button></footer>
    </section>
  </Modal>

  <Modal :open="!!rejectionTarget" :title="decisionTitle" @close="closeRejection">
    <div v-if="rejectionTarget" class="rejection-dialog">
      <div class="rejection-intro"><span class="rejection-icon" aria-hidden="true">!</span><div><h3>{{ decisionTitle }}</h3><p>{{ decisionDescription }}</p></div></div>
      <label class="reason-field"><span>{{ decisionLabel }} <b>*</b></span><textarea v-model="rejectionReason" :disabled="decisionSubmitting" rows="4" maxlength="500" :placeholder="rejectionAction === 'REJECT' ? 'Contoh: Dokumen tidak sesuai atau data tidak dapat diverifikasi.' : 'Contoh: Foto KTP belum jelas, mohon unggah ulang dengan tulisan terbaca.'" aria-describedby="reason-help reason-error" @input="rejectionError = ''"></textarea><span class="reason-hint-row"><small id="reason-help">Jelaskan keputusan secara spesifik agar mudah dipahami pemohon.</small><small>{{ rejectionReason.length }}/500</small></span><span v-if="rejectionError" id="reason-error" class="report-error" role="alert">{{ rejectionError }}</span></label>
      <div v-if="decisionSubmitting" class="decision-progress" role="status" aria-label="Sedang memproses keputusan"><span></span></div>
      <p v-if="decisionSubmitting" class="decision-progress-label">{{ rejectionAction === 'REJECT' ? 'Memproses penolakan registrasi…' : 'Mengirim permintaan koreksi…' }}</p>
      <div class="rejection-actions"><button class="btn ghost" type="button" :disabled="decisionSubmitting" @click="closeRejection">Kembali</button><button :class="rejectionAction === 'REJECT' ? 'reject-confirm-button' : 'request-correction-button'" type="button" :disabled="decisionSubmitting" :aria-busy="decisionSubmitting" @click="submitDecision"><span>{{ decisionSubmitting ? 'Memproses…' : decisionButtonLabel }}</span><span v-if="decisionSubmitting" class="decision-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">→</span></button></div>
    </div>
  </Modal>
</template>

<style scoped>
.verification-page { --verification-line: #e3e9e1; display: grid; gap: 20px; }
.verification-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
.verification-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .12em; }
.verification-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.verification-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.verification-heading > div > p:last-child { margin-top: 6px; color: var(--ink2); font-size: .82rem; }
.reviewer-badge { display: flex; flex: none; align-items: center; gap: 8px; padding: 6px 10px 6px 6px; border: 1px solid var(--verification-line); border-radius: 999px; background: #fff; }
.reviewer-avatar { display: grid; width: 29px; height: 29px; place-items: center; border-radius: 50%; background: #eaf2e7; color: var(--daun-dark); font: 700 .77rem var(--f-d); }
.reviewer-badge > span:last-child { display: grid; gap: 1px; }
.reviewer-badge small { color: #89948a; font-size: .56rem; }
.reviewer-badge strong { color: var(--ink-strong); font-size: .65rem; font-weight: 650; }
.verification-summary { display: flex; min-height: 73px; align-items: center; padding: 11px 16px; border: 1px solid var(--verification-line); border-radius: 13px; background: #fff; }
.summary-stat { display: flex; min-width: 154px; align-items: center; gap: 9px; padding: 0 16px; border-right: 1px solid var(--verification-line); }
.summary-stat:first-child { padding-left: 1px; }
.summary-stat > div { display: grid; gap: 1px; }
.summary-stat strong { color: var(--ink-strong); font: 700 1.12rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.summary-stat span:last-child { color: var(--ink2); font-size: .67rem; white-space: nowrap; }
.summary-indicator { width: 7px; height: 7px; flex: none; border-radius: 50%; }
.pending-indicator { background: #c49336; }
.correction-indicator { background: #b95d48; }
.approved-indicator { background: #55845a; }
.summary-note { display: flex; align-items: center; gap: 6px; margin-left: auto; color: #728172; font-size: .65rem; }
.summary-note > span { display: grid; width: 16px; height: 16px; place-items: center; border-radius: 50%; background: #eaf4e9; color: #356a43; font-size: .6rem; font-weight: 700; }
.registrations-panel { overflow: hidden; border: 1px solid var(--verification-line); border-radius: 15px; background: #fff; }
.registrations-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 18px 20px 14px; }
.registrations-heading h2 { font-size: 1.08rem; }
.registrations-heading p { margin-top: 3px; color: var(--ink2); font-size: .7rem; }
.registration-search { display: flex; width: min(280px, 42%); height: 36px; align-items: center; gap: 7px; padding: 0 9px; border: 1px solid var(--verification-line); border-radius: 8px; background: #fbfcfa; }
.registration-search svg { width: 15px; flex: none; fill: none; stroke: #829083; stroke-linecap: round; stroke-width: 1.5; }
.registration-search input { width: 100%; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--ink); font-size: .67rem; }
.registration-search input::placeholder { color: #929d92; }
.registration-search input::-webkit-search-cancel-button { display: none; }
.registration-tabs { display: flex; gap: 20px; padding: 0 20px; border-bottom: 1px solid var(--verification-line); }
.registration-tabs button { position: relative; display: inline-flex; min-height: 42px; align-items: center; gap: 6px; padding: 0 1px; border: 0; background: transparent; color: #778277; font-size: .72rem; font-weight: 550; }
.registration-tabs button.active { color: var(--daun-dark); font-weight: 700; }
.registration-tabs button.active::after { position: absolute; right: 0; bottom: -1px; left: 0; height: 2px; background: var(--daun); content: ''; }
.registration-tabs button > span { display: grid; min-width: 18px; height: 18px; place-items: center; border-radius: 999px; background: #fff1d2; color: #745a1b; font-size: .6rem; font-weight: 700; }
.registration-list { display: grid; }
.registration-card { display: grid; grid-template-columns: 39px minmax(0, 1fr); gap: 11px; padding: 16px 20px; border-bottom: 1px solid #edf0eb; }
.registration-card:last-child { border-bottom: 0; }
.applicant-avatar { display: grid; width: 38px; height: 38px; place-items: center; border: 1px solid #e1e9df; border-radius: 11px; background: #f3f7f1; color: #527153; font: 700 .84rem var(--f-d); }
.applicant-main { min-width: 0; }
.applicant-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.applicant-id { color: #89948a; font-size: .55rem; font-weight: 700; letter-spacing: .075em; }
.applicant-id b { color: #728072; letter-spacing: 0; }
.applicant-heading h3 { margin-top: 2px; font-size: .88rem; font-weight: 700; }
.registration-status { display: inline-flex; min-height: 24px; flex: none; align-items: center; gap: 5px; padding: 4px 7px; border: 1px solid transparent; border-radius: 999px; font-size: .59rem; font-weight: 650; white-space: nowrap; }
.registration-status i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.registration-status.pending { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.registration-status.correction { border-color: #efd7d1; background: #fff1ed; color: #923d30; }
.registration-status.rejected { border-color: #e8c9c2; background: #fbe9e4; color: #923d30; }
.registration-status.approved { border-color: #d7e8d6; background: #eaf4e9; color: #356a43; }
.applicant-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-top: 8px; color: #667368; font-size: .65rem; }
.applicant-meta > span:not(.role-pill) { display: inline-flex; align-items: baseline; gap: 4px; }
.applicant-meta > span > b { color: #89948a; font-size: .57rem; font-weight: 500; }
.role-pill { padding: 3px 6px; border: 1px solid #e2e8e0; border-radius: 999px; background: #f8faf7; color: #617061; font-size: .59rem; font-weight: 600; }
.correction-note { display: flex; align-items: flex-start; gap: 7px; margin-top: 9px; padding: 8px 9px; border: 1px solid #f0dfda; border-radius: 8px; background: #fff9f6; }
.correction-note > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border-radius: 50%; background: #f4e4df; color: #934638; font-size: .59rem; font-weight: 700; }
.correction-note strong { color: #854638; font-size: .61rem; }
.correction-note p { margin-top: 2px; color: #795a52; font-size: .66rem; line-height: 1.4; }
.applicant-actions { display: flex; align-items: center; gap: 7px; margin-top: 11px; }
.applicant-actions button { min-height: 31px; padding: 6px 8px; border-radius: 7px; font-size: .63rem; font-weight: 650; }
.details-button { margin-right: auto; border: 1px solid var(--verification-line); background: #fff; color: #617061; }
.details-button span { margin-left: 3px; }
.reject-button { border: 1px solid #eadbd7; background: #fff; color: #8d5245; }
.correction-button { border: 1px solid #e1e8df; background: #f6f9f4; color: #4d7050; }
.approve-button { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--daun); background: var(--daun); color: #fff; }
.approve-button > span { font-size: .68rem; }
.approved-table-wrap { overflow-x: auto; }
.approved-table { width: 100%; min-width: 650px; border-collapse: collapse; text-align: left; }
.approved-table th { padding: 10px 13px; border-bottom: 1px solid var(--verification-line); background: #fafbf9; color: #849084; font-size: .55rem; font-weight: 700; letter-spacing: .07em; }
.approved-table td { padding: 11px 13px; border-bottom: 1px solid #edf0eb; color: #586558; font-size: .66rem; }
.approved-table tr:last-child td { border-bottom: 0; }
.approved-person { display: inline-flex; align-items: center; gap: 7px; padding: 0; border: 0; background: transparent; color: var(--ink-strong); font-size: .67rem; font-weight: 650; text-align: left; }
.approved-person > span { display: grid; width: 27px; height: 27px; place-items: center; border-radius: 8px; background: #eef4eb; color: #527153; font: 700 .68rem var(--f-d); }
.approved-table-status { display: inline-flex; align-items: center; gap: 5px; color: #426d47; font-size: .63rem; font-weight: 600; }
.approved-table-status i { width: 5px; height: 5px; border-radius: 50%; background: #55845a; }
.rejected-table-status { display: inline-flex; align-items: center; gap: 5px; color: #923d30; font-size: .63rem; font-weight: 600; }
.rejected-table-status i { width: 5px; height: 5px; border-radius: 50%; background: #b95d48; }
.table-detail-button { min-height: 28px; padding: 5px 8px; border: 1px solid var(--verification-line); border-radius: 7px; background: #fff; color: var(--daun-dark); font-size: .61rem; font-weight: 650; white-space: nowrap; }
.table-detail-button:hover { background: #f0f6ee; }
.registration-empty { display: grid; justify-items: center; padding: 34px 18px 38px; text-align: center; }
.empty-state-icon { display: grid; width: 43px; height: 43px; place-items: center; margin-bottom: 9px; border: 1px solid #e0e9de; border-radius: 14px; background: #f4f8f2; color: #5e805f; font-size: 1rem; }
.registration-empty h3 { font-size: .86rem; }
.registration-empty p { margin-top: 4px; color: var(--ink2); font-size: .68rem; }
.clear-search { margin-top: 9px; padding: 5px; border: 0; background: transparent; color: var(--daun-dark); font-size: .66rem; font-weight: 650; }
.panel-footnote { display: flex; align-items: center; gap: 6px; padding: 10px 19px; border-top: 1px solid #edf0eb; background: #fbfcfa; color: #818d81; font-size: .61rem; }
.panel-footnote > span { display: grid; width: 14px; height: 14px; flex: none; place-items: center; border: 1px solid #d5dfd2; border-radius: 50%; font-size: .54rem; font-weight: 700; }
.registration-detail { display: grid; gap: 17px; }
.detail-applicant-banner { display: flex; align-items: center; gap: 10px; padding: 12px; border: 1px solid #e3eae1; border-radius: 11px; background: #f7faf6; }
.detail-avatar { display: grid; width: 41px; height: 41px; flex: none; place-items: center; border: 1px solid #dce8da; border-radius: 12px; background: #eaf2e7; color: var(--daun-dark); font: 700 .93rem var(--f-d); }
.detail-applicant-banner > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.detail-applicant-banner h3 { overflow: hidden; font-size: .9rem; text-overflow: ellipsis; white-space: nowrap; }
.detail-applicant-banner > div > span:last-child { color: var(--ink2); font-size: .65rem; }
.detail-kicker { color: #879287; font-size: .53rem; font-weight: 700; letter-spacing: .08em; }
.detail-kicker b { color: #657365; }
.registration-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.registration-facts > div { display: grid; gap: 3px; }
.registration-facts > div > span { color: var(--ink2); font-size: .62rem; }
.registration-facts > div > strong { color: var(--ink-strong); font-size: .72rem; font-weight: 650; overflow-wrap: anywhere; }
.registration-facts .fact-wide { grid-column: 1 / -1; }
.document-section { display: grid; gap: 9px; padding-top: 13px; border-top: 1px solid var(--verification-line); }
.document-section h4 { margin-top: 3px; font-size: .78rem; }
.document-preview { overflow: hidden; max-height: 230px; border-radius: 9px; background: #eef3ec; text-align: center; }
.document-preview img { display: block; width: 100%; max-height: 230px; object-fit: contain; }
.document-row { display: flex; align-items: center; gap: 8px; padding: 9px; border: 1px solid #e7ece5; border-radius: 9px; background: #fbfcfa; }
.document-icon { display: grid; width: 28px; height: 28px; flex: none; place-items: center; border-radius: 8px; background: #f0f4ee; color: #6b7b6a; }
.document-row > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.document-row > div strong { color: var(--ink-strong); font-size: .67rem; }
.document-row > div span { color: var(--ink2); font-size: .62rem; }
.document-status { flex: none; color: #718071; font-size: .58rem; }
.document-section > p { color: #89948a; font-size: .62rem; line-height: 1.45; }
.detail-correction { padding: 10px; border: 1px solid #f0dfda; border-radius: 9px; background: #fff9f6; }
.detail-correction strong { color: #854638; font-size: .67rem; }
.detail-correction p { margin-top: 4px; color: #795a52; font-size: .69rem; }
.detail-actions { display: flex; justify-content: flex-end; gap: 7px; padding-top: 12px; border-top: 1px solid var(--verification-line); }
.detail-actions button { min-height: 34px; padding: 6px 9px; border-radius: 8px; font-size: .65rem; font-weight: 650; }
.detail-actions .reject-button { border: 1px solid #eadbd7; background: #fff; color: #8d5245; }
.approval-confirmation { display: grid; gap: 16px; }
.approval-intro { display: flex; align-items: flex-start; gap: 10px; }
.approval-icon { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border: 1px solid #d8e7d5; border-radius: 10px; background: #f0f7ed; color: var(--daun-dark); font-weight: 800; }
.approval-intro h3 { font-size: .88rem; }
.approval-intro p,.approval-note { margin-top: 4px; color: var(--ink2); font-size: .69rem; line-height: 1.5; }
.approval-summary { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 12px; padding: 11px 12px; border: 1px solid #e3eae1; border-radius: 9px; background: #fafcf9; }
.approval-summary span { color: var(--ink2); font-size: .62rem; }
.approval-summary strong { color: var(--ink-strong); font-size: .72rem; }
.approval-note { margin: 0; }
.approval-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6eee4; }
.approval-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #39744f, #8aaa75); transform: scaleX(0); transform-origin: left; animation: approval-submit-progress 1.2s ease-out forwards; }
.approval-progress-label { margin-top: -9px; color: var(--daun-dark); font-size: .68rem; font-weight: 650; }
.approval-actions { display: flex; justify-content: flex-end; gap: 7px; }
.approval-actions button { min-height: 35px; padding: 6px 10px; border-radius: 8px; font-size: .67rem; font-weight: 650; }
.approval-actions button:disabled { opacity: .7; cursor: wait; }
.approval-actions .btn.ghost { border: 1px solid var(--verification-line); }
.approval-confirm-button { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--daun); background: var(--daun); color: #fff; }
.approval-spinner { display: inline-block; width: 13px; height: 13px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: approval-submit-spin .65s linear infinite; }
@keyframes approval-submit-progress { to { transform: scaleX(1); } }
@keyframes approval-submit-spin { to { transform: rotate(360deg); } }
.rejection-dialog { display: grid; gap: 17px; }
.rejection-intro { display: flex; align-items: flex-start; gap: 10px; }
.rejection-icon { display: grid; width: 33px; height: 33px; flex: none; place-items: center; border: 1px solid #f0d9d3; border-radius: 10px; background: #fff4f1; color: #9a493b; font: 750 .9rem var(--f-d); }
.rejection-intro h3 { font-size: .88rem; }
.rejection-intro p { margin-top: 4px; color: var(--ink2); font-size: .69rem; line-height: 1.45; }
.reason-field { display: grid; gap: 6px; }
.reason-field > span:first-child { color: var(--ink); font-size: .69rem; font-weight: 650; }
.reason-field > span:first-child b { color: var(--cabai); }
.reason-field textarea { width: 100%; padding: 9px 10px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--ink); font-size: .71rem; line-height: 1.5; resize: vertical; }
.reason-field textarea:focus { border-color: #83a989; outline: 3px solid #e6f1e7; }
.reason-field textarea::placeholder { color: #9aa49a; }
.reason-hint-row { display: flex; justify-content: space-between; gap: 8px; color: var(--ink2); font-size: .59rem; }
.rejection-actions { display: flex; justify-content: flex-end; gap: 7px; }
.rejection-actions button { min-height: 35px; padding: 6px 9px; border-radius: 8px; font-size: .65rem; font-weight: 650; }
.rejection-actions .btn.ghost { border: 1px solid var(--verification-line); }
.rejection-actions button:disabled { opacity: .7; cursor: wait; }
.decision-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #f2e6e2; }
.decision-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #a95040, #d18470); transform: scaleX(0); transform-origin: left; animation: decision-submit-progress 1.2s ease-out forwards; }
.decision-progress-label { margin-top: -9px; color: #93493d; font-size: .68rem; font-weight: 650; }
.decision-spinner { display: inline-block; width: 13px; height: 13px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: decision-submit-spin .65s linear infinite; }
.request-correction-button { border: 1px solid #a95040; background: #a95040; color: #fff; }
.request-correction-button > span { margin-left: 3px; }
.reject-confirm-button { border: 1px solid #923d30; background: #923d30; color: #fff; }
.reject-confirm-button > span { margin-left: 3px; }
@keyframes decision-submit-progress { to { transform: scaleX(1); } }
@keyframes decision-submit-spin { to { transform: rotate(360deg); } }
@media (hover: hover) and (pointer: fine) {
  .details-button:hover, .reject-button:hover { background: #fbf8f6; }
  .correction-button:hover { background: #eaf2e7; }
  .approve-button:hover { border-color: var(--daun-dark); background: var(--daun-dark); }
  .clear-search:hover { text-decoration: underline; text-underline-offset: 3px; }
  .request-correction-button:hover { border-color: #913f33; background: #913f33; }
  .reject-confirm-button:hover { border-color: #7d3026; background: #7d3026; }
}
@media (max-width: 720px) {
  .verification-summary { flex-wrap: wrap; row-gap: 10px; }
  .summary-stat { min-width: 31%; flex: 1; padding-inline: 9px; }
  .summary-note { width: 100%; margin: 0; padding: 8px 0 0; border-top: 1px solid var(--verification-line); }
}
@media (max-width: 560px) {
  .verification-page { gap: 16px; }
  .verification-heading { align-items: flex-start; flex-direction: column; }
  .verification-heading h1 { font-size: 2rem; }
  .verification-heading > div > p:last-child { font-size: .78rem; }
  .registrations-heading { align-items: stretch; flex-direction: column; padding: 15px 13px 12px; }
  .registration-search { width: 100%; }
  .registration-tabs { gap: 15px; padding-inline: 13px; }
  .registration-card { grid-template-columns: 32px minmax(0, 1fr); gap: 8px; padding: 13px; }
  .applicant-avatar { width: 32px; height: 32px; border-radius: 9px; }
  .applicant-heading { align-items: flex-start; flex-direction: column; gap: 7px; }
  .applicant-actions { flex-wrap: wrap; }
  .details-button { margin-right: 0; }
  .applicant-actions .approve-button { margin-left: auto; }
  .panel-footnote { align-items: flex-start; padding-inline: 13px; line-height: 1.45; }
  .approved-table { min-width: 650px; }
  .registration-facts { grid-template-columns: minmax(0, 1fr); }
  .detail-applicant-banner { align-items: flex-start; flex-wrap: wrap; }
  .detail-applicant-banner .registration-status { margin-left: 51px; }
  .detail-actions, .rejection-actions, .approval-actions { flex-direction: column-reverse; }
  .detail-actions button, .rejection-actions button, .approval-actions button { width: 100%; }
}
</style>
