<script setup>
import { reactive, computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { db } from '@/services/store'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'

const { user, login } = useAuth()
const showPassword = ref(false)
const showCurrentPassword = ref(false)
const formError = ref('')
const attempted = ref(false)
const saved = ref(false)
const activeSection = ref('profile-info')
let sectionObserver
const original = computed(() => user.value || {})
const form = reactive({ nama: original.value.nama || '', wa: original.value.wa || '', currentPassword: '', password: '' })
const roleLabel = computed(() => ({ PEDAGANG: 'Pedagang', UPT: 'Admin UPT Pasar', PETUGAS: 'Petugas lapangan' })[original.value.role] || 'Pengguna PasarKita')
const initial = computed(() => (form.nama || original.value.nama || 'P').trim().charAt(0).toUpperCase())
const normalizedWhatsApp = value => value.replace(/[\s()-]/g, '')
const normalizedName = value => (value || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const passwordValid = value => value.length >= 8 && /[^A-Za-z0-9]/.test(value)
const isDirty = computed(() => form.nama !== (original.value.nama || '') || form.wa !== (original.value.wa || '') || !!form.password)
const fieldErrors = computed(() => {
  if (!attempted.value) return {}
  const phone = normalizedWhatsApp(form.wa)
  return {
    nama: !form.nama.trim() ? 'Nama lengkap wajib diisi.' : '',
    wa: phone && !/^\+?\d{9,15}$/.test(phone) ? 'Masukkan nomor WhatsApp yang valid, termasuk kode negara bila diperlukan.' : '',
    currentPassword: form.password && !form.currentPassword
      ? 'Masukkan kata sandi lama untuk mengonfirmasi perubahan.'
      : form.password && form.currentPassword !== original.value.password
        ? 'Kata sandi lama yang Anda masukkan tidak sesuai.'
        : '',
    password: form.password && !passwordValid(form.password)
      ? 'Kata sandi harus minimal 8 karakter dan memuat karakter spesial.'
      : ''
  }
})

const save = () => {
  attempted.value = true
  formError.value = ''
  const name = form.nama.trim()
  const phone = normalizedWhatsApp(form.wa)
  if (fieldErrors.value.nama) {
    formError.value = fieldErrors.value.nama
    return toast(formError.value, 'err')
  }
  if (fieldErrors.value.wa) {
    formError.value = fieldErrors.value.wa
    return toast(formError.value, 'err')
  }
  if (fieldErrors.value.password) {
    formError.value = fieldErrors.value.password
    return toast(formError.value, 'err')
  }
  if (fieldErrors.value.currentPassword) {
    formError.value = fieldErrors.value.currentPassword
    return toast(formError.value, 'err')
  }

  const previousName = original.value.nama
  if (normalizedName(previousName) !== normalizedName(name)) {
    db.tiket.forEach(ticket => { if (normalizedName(ticket.pelapor) === normalizedName(previousName)) ticket.pelapor = name })
    db.pengajuan.forEach(application => { if (normalizedName(application.pemohon) === normalizedName(previousName)) application.pemohon = name })
    db.retribusiTagihan.forEach(invoice => { if (normalizedName(invoice.pemohon) === normalizedName(previousName)) invoice.pemohon = name })
    db.riwayatPembayaran.forEach(transaction => { if (normalizedName(transaction.pemohon) === normalizedName(previousName)) transaction.pemohon = name })
    db.milik.forEach(stall => {
      const belongsToPreviousUser = stall.pemilik
        ? normalizedName(stall.pemilik) === normalizedName(previousName)
        : normalizedName(previousName) === 'bu sri'
      if (belongsToPreviousUser) stall.pemilik = name
    })
  }
  const passwordChanged = Boolean(form.password)
  login({ ...original.value, nama: name, wa: phone, ...(passwordChanged ? { password: form.password } : {}) })
  form.nama = name
  form.wa = phone
  form.currentPassword = ''
  form.password = ''
  saved.value = true
  toast(passwordChanged ? 'Profil dan kata sandi berhasil diperbarui.' : 'Perubahan profil berhasil disimpan.')
}

onMounted(() => {
  const sectionIds = ['profile-info', 'contact-info', 'security-info']
  const initialSection = window.location.hash.slice(1)
  if (sectionIds.includes(initialSection)) activeSection.value = initialSection
  sectionObserver = new IntersectionObserver(entries => {
    const visibleSections = entries.filter(entry => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    if (visibleSections[0]) activeSection.value = visibleSections[0].target.id
  }, { rootMargin: '-15% 0px -65% 0px', threshold: 0 })
  sectionIds.forEach(id => {
    const section = document.getElementById(id)
    if (section) sectionObserver.observe(section)
  })
})

onBeforeUnmount(() => sectionObserver?.disconnect())
</script>

<template>
  <div class="account-page">
    <header class="account-heading">
      <div><p class="account-eyebrow"><span></span> PENGATURAN PRIBADI</p><h1>Akun saya</h1><p>Kelola informasi profil dan keamanan akun PasarKita Anda.</p></div>
    </header>

    <section class="account-hero" aria-label="Ringkasan akun">
      <div class="profile-avatar" aria-hidden="true">{{ initial }}</div>
      <div class="profile-identity"><span class="identity-kicker">PROFIL PENGGUNA</span><h2>{{ original.nama || 'Pengguna PasarKita' }}</h2><p>{{ roleLabel }} <span>·</span> NIK {{ original.nik || 'Belum terdaftar' }}</p></div>
      <span :class="['verification-badge', original.status === 'VERIFIED' ? 'verified' : 'pending']"><i></i>{{ original.status === 'VERIFIED' ? 'Terverifikasi' : 'Menunggu verifikasi' }}</span>
      <div class="hero-decoration" aria-hidden="true"><span></span><span></span><span></span></div>
    </section>

    <div class="account-layout">
      <nav class="settings-index" aria-label="Bagian pengaturan akun"><span class="settings-index-label">PENGATURAN</span><a href="#profile-info" :class="['settings-index-link', { active: activeSection === 'profile-info' }]" :aria-current="activeSection === 'profile-info' ? 'location' : undefined" @click="activeSection = 'profile-info'"><span class="index-number">01</span>Informasi profil</a><a href="#contact-info" :class="['settings-index-link', { active: activeSection === 'contact-info' }]" :aria-current="activeSection === 'contact-info' ? 'location' : undefined" @click="activeSection = 'contact-info'"><span class="index-number">02</span>Kontak</a><a href="#security-info" :class="['settings-index-link', { active: activeSection === 'security-info' }]" :aria-current="activeSection === 'security-info' ? 'location' : undefined" @click="activeSection = 'security-info'"><span class="index-number">03</span>Keamanan akun</a><div class="settings-help"><span aria-hidden="true">?</span><p>Ada yang perlu diperbarui?<small>Jaga informasi akun tetap akurat agar petugas mudah menghubungi Anda.</small></p></div></nav>

      <form class="account-form" @submit.prevent="save">
        <section id="profile-info" class="settings-section">
          <div class="section-intro"><span class="section-number">01</span><div><h2>Informasi profil</h2><p>Informasi dasar yang digunakan pada layanan pasar.</p></div></div>
          <div class="section-fields">
            <label class="account-field"><span>Nama lengkap <b>*</b></span><input v-model="form.nama" type="text" autocomplete="name" placeholder="Nama sesuai identitas" required :aria-invalid="Boolean(fieldErrors.nama)" aria-describedby="name-error"><small>Gunakan nama yang terdaftar pada identitas Anda.</small><span v-if="fieldErrors.nama" id="name-error" class="inline-error" role="alert">{{ fieldErrors.nama }}</span></label>
            <label class="account-field"><span>Nomor Induk Kependudukan</span><div class="readonly-input"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4" width="14" height="12" rx="2"></rect><circle cx="7" cy="9" r="1.5"></circle><path d="M5 13c.5-1.2 1.2-1.7 2-1.7s1.5.5 2 1.7m2-4h4m-4 3h4"></path></svg><span>{{ original.nik || 'Belum tersedia' }}</span><span class="readonly-tag">TERKUNCI</span></div><small>NIK tidak dapat diubah dari pengaturan profil.</small></label>
          </div>
        </section>

        <section id="contact-info" class="settings-section">
          <div class="section-intro"><span class="section-number">02</span><div><h2>Informasi kontak</h2><p>Kontak yang bisa dihubungi terkait kegiatan pasar.</p></div></div>
          <div class="section-fields">
            <label class="account-field"><span>Nomor WhatsApp</span><div class="input-with-icon"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16.5 9.7a6.7 6.7 0 0 1-9.9 5.9L3.5 16.5l.9-3a6.7 6.7 0 1 1 12.1-3.8Z"></path><path d="M7 7.3c.4 2.2 1.6 3.4 3.8 4"></path></svg><input v-model="form.wa" type="tel" inputmode="tel" autocomplete="tel" placeholder="Contoh: 081234567890" aria-label="Nomor WhatsApp" :aria-invalid="Boolean(fieldErrors.wa)" aria-describedby="wa-error"></div><small>Digunakan untuk informasi penting terkait akun dan lapak Anda.</small><span v-if="fieldErrors.wa" id="wa-error" class="inline-error" role="alert">{{ fieldErrors.wa }}</span></label>
          </div>
        </section>

        <section id="security-info" class="settings-section security-section">
          <div class="section-intro"><span class="section-number">03</span><div><h2>Keamanan akun</h2><p>Perbarui kata sandi untuk menjaga akun tetap aman.</p></div></div>
          <div class="section-fields">
            <label class="account-field"><span>Kata sandi lama <b v-if="form.password">*</b></span><div class="input-with-icon password-field"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8" width="12" height="9" rx="2"></rect><path d="M7 8V6a3 3 0 0 1 6 0v2"></path></svg><input v-model="form.currentPassword" :type="showCurrentPassword ? 'text' : 'password'" autocomplete="current-password" placeholder="Masukkan kata sandi lama" :required="Boolean(form.password)" :aria-invalid="Boolean(fieldErrors.currentPassword)" aria-describedby="current-password-error"><button type="button" class="password-toggle" :aria-label="showCurrentPassword ? 'Sembunyikan kata sandi lama' : 'Tampilkan kata sandi lama'" @click="showCurrentPassword = !showCurrentPassword">{{ showCurrentPassword ? 'Sembunyikan' : 'Tampilkan' }}</button></div><small>Wajib diisi hanya ketika Anda mengganti kata sandi.</small><span v-if="fieldErrors.currentPassword" id="current-password-error" class="inline-error" role="alert">{{ fieldErrors.currentPassword }}</span></label>
            <label class="account-field"><span>Kata sandi baru</span><div class="input-with-icon password-field"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="8" width="12" height="9" rx="2"></rect><path d="M7 8V6a3 3 0 0 1 6 0v2"></path></svg><input v-model="form.password" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" placeholder="Kosongkan jika tidak ingin mengganti" :aria-invalid="Boolean(fieldErrors.password)" aria-describedby="new-password-error"><button type="button" class="password-toggle" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'" @click="showPassword = !showPassword">{{ showPassword ? 'Sembunyikan' : 'Tampilkan' }}</button></div><small>Minimal 8 karakter dan harus memuat karakter spesial.</small><span v-if="fieldErrors.password" id="new-password-error" class="inline-error" role="alert">{{ fieldErrors.password }}</span><span v-else-if="form.password" class="password-valid">✓ Ketentuan kata sandi terpenuhi.</span></label>
          </div>
        </section>

        <footer class="form-footer"><p v-if="saved" class="saved-state"><span>✓</span>Perubahan tersimpan</p><span v-else class="form-footer-hint">Perubahan hanya tersimpan setelah Anda menekan tombol simpan.</span><button class="btn alt save-button" type="submit" :disabled="!isDirty">Simpan perubahan <span aria-hidden="true">→</span></button></footer>
        <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
      </form>
    </div>
    <p class="account-footnote"><span aria-hidden="true">i</span>Informasi akun Anda dikelola dengan aman dan hanya digunakan untuk layanan PasarKita.</p>
  </div>
</template>

<style scoped>
.account-page { --account-line: #e3e9e1; display: grid; gap: 20px; }
.account-heading { padding-top: 2px; }
.account-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .12em; }
.account-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.account-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.account-heading > div > p:last-child { margin-top: 6px; color: var(--ink2); font-size: .85rem; }
.account-hero { position: relative; display: flex; min-height: 120px; align-items: center; gap: 15px; overflow: hidden; padding: 18px 22px; border: 1px solid #dfe8dc; border-radius: 15px; background: linear-gradient(110deg, #f3f8f1 0%, #fbfcfa 68%); }
.profile-avatar { display: grid; width: 58px; height: 58px; flex: none; place-items: center; border: 1px solid #d9e5d6; border-radius: 18px; background: #e7f0e4; color: var(--daun-dark); font: 750 1.5rem var(--f-d); }
.profile-identity { position: relative; z-index: 1; min-width: 0; }
.identity-kicker { color: #7f8e7f; font-size: .58rem; font-weight: 700; letter-spacing: .11em; }
.profile-identity h2 { overflow: hidden; margin-top: 3px; font-size: 1.23rem; text-overflow: ellipsis; white-space: nowrap; }
.profile-identity p { margin-top: 3px; color: var(--ink2); font-size: .72rem; }
.profile-identity p span { padding-inline: 3px; color: #a0aaa0; }
.verification-badge { position: relative; z-index: 1; display: inline-flex; flex: none; align-items: center; gap: 6px; margin-left: auto; padding: 6px 9px; border: 1px solid transparent; border-radius: 999px; font-size: .66rem; font-weight: 650; }
.verification-badge i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.verification-badge.verified { border-color: #d7e8d6; background: #eaf4e9; color: #356a43; }
.verification-badge.pending { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.hero-decoration { position: absolute; right: 0; bottom: 0; display: flex; align-items: flex-end; gap: 7px; height: 76px; padding-right: 22px; opacity: .42; }
.hero-decoration span { width: 9px; border: 1px solid #dae7d7; border-bottom: 0; border-radius: 5px 5px 0 0; background: #e9f1e6; }
.hero-decoration span:nth-child(1) { height: 29px; }
.hero-decoration span:nth-child(2) { height: 47px; }
.hero-decoration span:nth-child(3) { height: 37px; }
.account-layout { display: grid; grid-template-columns: minmax(175px, .55fr) minmax(0, 1.45fr); align-items: start; gap: 18px; }
.settings-index { position: sticky; top: 18px; display: grid; gap: 4px; padding: 14px; border: 1px solid var(--account-line); border-radius: 13px; background: #fff; }
.settings-index-label { margin: 1px 8px 7px; color: #89948a; font-size: .57rem; font-weight: 700; letter-spacing: .1em; }
.settings-index-link { display: flex; min-height: 34px; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; color: #718071; font-size: .69rem; text-decoration: none; }
.settings-index-link.active { background: #f0f6ee; color: var(--daun-dark); font-weight: 650; }
.index-number { color: #9aa59a; font-size: .57rem; font-variant-numeric: tabular-nums; }
.settings-index-link.active .index-number { color: var(--daun); }
.settings-help { display: flex; align-items: flex-start; gap: 8px; margin-top: 13px; padding: 11px 8px 2px; border-top: 1px solid #edf0eb; }
.settings-help > span { display: grid; width: 17px; height: 17px; flex: none; place-items: center; border: 1px solid #dce5d9; border-radius: 50%; color: #718071; font-size: .59rem; font-weight: 700; }
.settings-help p { display: grid; gap: 3px; color: #586558; font-size: .64rem; font-weight: 650; }
.settings-help small { color: var(--ink2); font-size: .59rem; font-weight: 400; line-height: 1.45; }
.account-form { min-width: 0; overflow: hidden; border: 1px solid var(--account-line); border-radius: 14px; background: #fff; }
.settings-section { display: grid; grid-template-columns: minmax(145px, .65fr) minmax(0, 1.35fr); gap: 18px; padding: 18px 20px; border-bottom: 1px solid #edf0eb; scroll-margin-top: 18px; }
.section-intro { display: flex; align-items: flex-start; gap: 9px; }
.section-number { display: grid; width: 24px; height: 24px; flex: none; place-items: center; border: 1px solid #e3eae1; border-radius: 7px; background: #f6f9f4; color: #738373; font: 650 .59rem var(--f-d); font-variant-numeric: tabular-nums; }
.section-intro h2 { font-size: .83rem; letter-spacing: -.015em; }
.section-intro p { margin-top: 4px; color: var(--ink2); font-size: .63rem; line-height: 1.45; }
.section-fields { display: grid; gap: 14px; min-width: 0; }
.account-field { display: grid; min-width: 0; gap: 6px; }
.account-field > span:first-child { color: var(--ink); font-size: .69rem; font-weight: 650; }
.account-field > span:first-child b { color: var(--cabai); }
.account-field input { width: 100%; min-width: 0; height: 39px; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--ink-strong); font-size: .72rem; }
.account-field input::placeholder { color: #9aa49a; }
.account-field input:focus { border-color: #83a989; outline: 3px solid #e6f1e7; }
.account-field > small { color: #879287; font-size: .61rem; line-height: 1.4; }
.inline-error { display: block; color: var(--bad-ink); font-size: .62rem; line-height: 1.4; }
.account-field input[aria-invalid="true"], .input-with-icon:has(input[aria-invalid="true"]) { border-color: #c77b6c; }
.account-field input[aria-invalid="true"]:focus, .input-with-icon:has(input[aria-invalid="true"]):focus-within { outline-color: #f7e5e1; }
.readonly-input, .input-with-icon { display: flex; min-width: 0; height: 39px; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid var(--account-line); border-radius: 8px; background: #f7f9f6; }
.readonly-input > svg, .input-with-icon > svg { width: 16px; height: 16px; flex: none; fill: none; stroke: #7b897b; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.readonly-input > span:nth-child(2) { overflow: hidden; color: #687568; font-size: .72rem; text-overflow: ellipsis; white-space: nowrap; }
.readonly-tag { margin-left: auto; padding: 3px 5px; border-radius: 5px; background: #edf1eb; color: #828e82; font-size: .49rem; font-weight: 700; letter-spacing: .06em; }
.input-with-icon { background: #fff; }
.input-with-icon:focus-within { border-color: #83a989; outline: 3px solid #e6f1e7; }
.input-with-icon input { height: 100%; padding: 0; border: 0; outline: 0; background: transparent; }
.input-with-icon input:focus { border: 0; outline: 0; }
.password-toggle { flex: none; padding: 4px; border: 0; background: transparent; color: var(--daun-dark); font-size: .59rem; font-weight: 650; }
.password-hint { color: #8d5a40 !important; }
.password-valid { color: #426d47 !important; }
.demo-password-note { color: #8d7442 !important; }
.form-footer { display: flex; min-height: 61px; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 20px; background: #fbfcfa; }
.form-footer-hint { color: #89948a; font-size: .62rem; }
.saved-state { display: inline-flex; align-items: center; gap: 6px; color: #426d47; font-size: .65rem; font-weight: 600; }
.saved-state > span { display: grid; width: 17px; height: 17px; place-items: center; border-radius: 50%; background: #e8f2e7; font-size: .61rem; }
.save-button { min-height: 36px; padding: 7px 10px; font-size: .68rem; }
.save-button > span { margin-left: 3px; }
.save-button:disabled { opacity: .48; cursor: not-allowed; }
.form-error { padding: 0 20px 12px; color: var(--bad-ink); font-size: .67rem; }
.account-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .66rem; }
.account-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .58rem; font-weight: 700; }
@media (hover: hover) and (pointer: fine) {
  .renewal-link:hover { background: #f3f8f1; }
  .settings-index-link:not(.active):hover { background: #f8faf7; color: var(--ink-strong); }
  .password-toggle:hover { text-decoration: underline; text-underline-offset: 3px; }
}
@media (max-width: 850px) {
  .account-layout { grid-template-columns: minmax(0, 1fr); }
  .settings-index { position: static; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: center; gap: 5px; padding: 9px; }
  .settings-index-label, .settings-help { display: none; }
  .settings-index-link { justify-content: center; font-size: .65rem; }
  .settings-section { grid-template-columns: minmax(135px, .6fr) minmax(0, 1.4fr); }
}
@media (max-width: 560px) {
  .account-page { gap: 16px; }
  .account-heading h1 { font-size: 2rem; }
  .account-heading > div > p:last-child { font-size: .79rem; }
  .account-hero { min-height: 100px; gap: 10px; padding: 14px; }
  .profile-avatar { width: 47px; height: 47px; border-radius: 14px; font-size: 1.25rem; }
  .profile-identity h2 { max-width: 35vw; font-size: 1rem; }
  .profile-identity p { font-size: .64rem; }
  .verification-badge { gap: 4px; padding: 5px 7px; font-size: .57rem; }
  .hero-decoration { display: none; }
  .settings-index { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .settings-index-link { min-height: 36px; gap: 5px; padding-inline: 4px; font-size: .6rem; }
  .index-number { font-size: .52rem; }
  .settings-section { grid-template-columns: minmax(0, 1fr); gap: 13px; padding: 15px 14px; }
  .section-intro p { max-width: 45ch; }
  .section-fields { padding-left: 33px; }
  .form-footer { padding-inline: 14px; }
  .form-footer-hint { max-width: 25ch; line-height: 1.4; }
  .form-error { padding-inline: 14px; }
  .account-footnote { align-items: flex-start; line-height: 1.45; }
}
</style>