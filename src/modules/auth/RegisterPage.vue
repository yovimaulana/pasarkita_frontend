<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import { db } from '@/services/store'

const form = reactive({ nama: '', nik: '', alamat: '', wa: '', pw: '', role: 'PEDAGANG' })
const router = useRouter()
const { login } = useAuth()
const documents = reactive({ ktp: null, roleDocument: null })
const done = ref(false)
const tried = ref(false)
const confirmOpen = ref(false)
const isProcessing = ref(false)
const showPassword = ref(false)
const termsAccepted = ref(false)
const ktpInput = ref(null)
const roleDocumentInput = ref(null)

const roles = [
  { value: 'PEDAGANG', label: 'Pedagang', description: 'Kelola usaha dan lapak', icon: 'store' },
  { value: 'PETUGAS', label: 'Petugas lapangan', description: 'Dukung layanan di pasar', icon: 'field' },
  { value: 'UPT', label: 'UPT Pasar', description: 'Kelola operasional pasar', icon: 'office' }
]
const roleLabel = computed(() => roles.find(role => role.value === form.role)?.label || 'Pedagang')
const roleDocumentLabel = computed(() => ({
  PEDAGANG: 'Kartu identitas pedagang atau formulir usul identitas',
  PETUGAS: 'Kartu petugas resmi UPT Pasar',
  UPT: 'Surat tugas admin UPT Pasar'
})[form.role])
const errors = computed(() => ({
  nama: !form.nama.trim() ? 'Nama lengkap wajib diisi.' : '',
  nik: !/^\d{16}$/.test(form.nik) ? 'NIK harus terdiri dari 16 digit.' : '',
  alamat: form.alamat.trim().length < 10 ? 'Alamat lengkap wajib diisi (minimal 10 karakter).' : '',
  wa: !/^08\d{8,12}$/.test(form.wa) ? 'Masukkan nomor WhatsApp aktif, diawali 08.' : '',
  pw: !(form.pw.length >= 8 && /[^A-Za-z0-9]/.test(form.pw)) ? 'Gunakan minimal 8 karakter dan satu karakter spesial.' : '',
  ktp: !documents.ktp ? 'Foto KTP wajib dilampirkan.' : '',
  roleDocument: !documents.roleDocument ? 'Dokumen ' + roleLabel.value.toLowerCase() + ' wajib dilampirkan.' : ''
}))
const invalid = computed(() => Object.values(errors.value).some(Boolean))
const passwordChecks = computed(() => [
  { label: 'Minimal 8 karakter', valid: form.pw.length >= 8 },
  { label: 'Memuat karakter spesial', valid: /[^A-Za-z0-9]/.test(form.pw) }
])
const documentAccept = 'image/*,.pdf'
const submit = () => {
  if (confirmOpen.value || isProcessing.value) return
  tried.value = true
  if (!termsAccepted.value) {
    toast('Anda harus menyetujui syarat dan ketentuan terlebih dahulu.', 'err')
    return
  }
  if (invalid.value) return
  confirmOpen.value = true
}

const confirmRegistration = async () => {
  if (isProcessing.value) return
  isProcessing.value = true
  await new Promise((resolve) => setTimeout(resolve, 1300))
  const registration = {
    id: Date.now(),
    nama: form.nama.trim(),
    nik: form.nik,
    alamat: form.alamat.trim(),
    wa: form.wa,
    role: form.role,
    password: form.pw,
    status: 'PENDING',
    alasan: '',
    oleh: '',
    diajukanPada: new Date().toISOString(),
    fotoKtp: documents.ktp?.type?.startsWith('image/') ? URL.createObjectURL(documents.ktp) : '',
    dokumenPendukung: documents.roleDocument?.name || '',
    fotoDokumenPendukung: documents.roleDocument?.type?.startsWith('image/') ? URL.createObjectURL(documents.roleDocument) : ''
  }
  db.registrasi.unshift(registration)
  login(registration)
  isProcessing.value = false
  confirmOpen.value = false
  toast('Pendaftaran berhasil. Akun Anda sedang menunggu verifikasi UPT.')
  router.push('/status-verifikasi')
}
const updateDigits = (key, event, maxLength) => {
  form[key] = event.target.value.replace(/\D/g, '').slice(0, maxLength)
}
const setDocument = (key, event) => {
  const file = event.target.files?.[0]
  if (file) documents[key] = file
}
const clearDocument = (key, inputRef) => {
  documents[key] = null
  if (inputRef.value) inputRef.value.value = ''
}
watch(() => form.role, () => {
  documents.roleDocument = null
  if (roleDocumentInput.value) roleDocumentInput.value.value = ''
})
</script>

<template>
  <main class="register-screen">
    <header class="register-topbar">
      <RouterLink to="/" class="register-brand" aria-label="PasarKita, kembali ke beranda">
        <svg class="register-brand-symbol" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 16.5 8.4 7h23.2l3.4 9.5v2.1a4.4 4.4 0 0 1-4.4 4.4 4.2 4.2 0 0 1-3.7-2.1 4.3 4.3 0 0 1-7.4 0 4.3 4.3 0 0 1-7.4 0 4.2 4.2 0 0 1-3.7 2.1A4.4 4.4 0 0 1 4 18.6v-2.1Z" fill="currentColor"/><path d="M8 23.5v10h24v-10a6 6 0 0 1-5.4-2.6 6.1 6.1 0 0 1-9.2 0 6.1 6.1 0 0 1-9.4 2.6Z" fill="currentColor" opacity=".72"/><path d="M16 27h8v6h-8z" fill="#f4d98d"/></svg>
        <span>Pasar<i>Kita</i></span>
      </RouterLink>
      <p>Sudah memiliki akun? <RouterLink to="/masuk">Masuk</RouterLink></p>
    </header>

    <section class="register-ticket" aria-label="Pendaftaran akun PasarKita">
      <aside class="register-story">
        <div class="story-copy"><span class="story-dot"></span><h1>Jadi bagian<br>dari pasar.</h1><p>Daftarkan akun dan temukan layanan PasarKita sesuai peran Anda.</p></div>
        <svg class="register-market-art" viewBox="0 0 460 300" role="img" aria-label="Ilustrasi pedagang dan kios di pasar">
          <path d="M0 254h460v46H0z" fill="#285c3c"/><path d="M42 105h166v149H42z" fill="#f7f2df"/><path d="M31 103 57 40h138l26 63H31Z" fill="#f4d98d"/><path d="m56 40 33 63H48l9-63Zm70 0 4 63H89l-32-63Zm69 0 25 63h-61l-3-63Z" fill="#e5a95e"/><path d="M49 114h152v12H49z" fill="#d8a64d"/><path d="M61 139h53v49H61z" fill="#d8e7d0"/><path d="M129 139h63v105h-63z" fill="#416e4b"/><path d="M138 148h45v9h-45zM138 164h45v8h-45z" fill="#dce9d5"/><path d="M74 188h28v18H74z" fill="#e6a64e"/><path d="M67 206h42v25H67z" fill="#c9853e"/><path d="M75 202c0-12 8-19 13-19s13 7 13 19" fill="#8aa96c"/><path d="M248 154h171v100H248z" fill="#efe5c9"/><path d="m235 154 24-49h150l24 49H235Z" fill="#b94e3d"/><path d="m259 105 25 49h-48l23-49Zm75 0 8 49h-58l25-49Zm75 0 24 49h-47l-18-49Z" fill="#f0c875"/><path d="M258 167h55v42h-55z" fill="#dce9d5"/><path d="M324 167h81v11h-81zM324 185h81v8h-81z" fill="#6a816d"/><path d="M270 214h136v40H270z" fill="#6b8e57"/><path d="M279 220h26v15h-26zM313 220h26v15h-26zM347 220h26v15h-26zM381 220h17v15h-17z" fill="#f4d98d"/><circle cx="226" cy="211" r="15" fill="#d9a078"/><path d="M214 205c1-15 23-18 28-1l-5 2-7-8-8 9z" fill="#314d37"/><path d="M212 228h29l11 43h-50z" fill="#527b55"/><path d="m214 268-10 24h12l12-19 12 19h12l-9-24z" fill="#26372d"/><path d="m209 236-16 25 8 5 21-20m15-10 16 17-7 7-19-13" fill="none" stroke="#d9a078" stroke-width="8" stroke-linecap="round"/><path d="M22 254h416" stroke="#e5c77f" stroke-width="3" stroke-linecap="round" opacity=".55"/>
        </svg>
        <div class="story-note"><strong>{{ roleLabel }}</strong><span>Dokumen Anda akan ditinjau sebelum akun digunakan.</span></div>
      </aside>

      <span class="register-perforation" aria-hidden="true"><i v-for="dot in 13" :key="dot"></i></span>

      <section class="register-form-side">
        <template v-if="!done">
          <header class="register-heading"><h2>Buat akun PasarKita</h2><p>Lengkapi data berikut untuk memulai pendaftaran.</p></header>
          <form class="register-form" novalidate @submit.prevent="submit">
            <fieldset class="role-picker">
              <legend>Daftar sebagai <span>*</span></legend>
              <div class="role-options">
                <label v-for="role in roles" :key="role.value" class="role-option" :class="{ selected: form.role === role.value }">
                  <input v-model="form.role" type="radio" name="role" :value="role.value">
                  <svg v-if="role.icon === 'store'" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 2-6h14l2 6v2a3 3 0 0 1-5 2 3 3 0 0 1-4 0 3 3 0 0 1-4 0 3 3 0 0 1-5-2v-2Z"/><path d="M5 14v6h14v-6M9 20v-4h6v4"/></svg>
                  <svg v-else-if="role.icon === 'field'" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7" r="3"/><path d="M6 20v-2a6 6 0 0 1 12 0v2M4 10l-2 2 2 2m16-4 2 2-2 2"/></svg>
                  <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V7l8-4 8 4v13M2 20h20M8 10h2m4 0h2m-8 4h2m4 0h2m-5 6v-4h3v4"/></svg>
                  <span><strong>{{ role.label }}</strong><small>{{ role.description }}</small></span>
                  <i class="role-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg></i>
                </label>
              </div>
            </fieldset>

            <div class="register-fields">
              <label class="register-field name-field" for="reg-name"><span>Nama lengkap <b>*</b></span><input id="reg-name" v-model="form.nama" type="text" autocomplete="name" placeholder="Sesuai identitas" :aria-invalid="Boolean(tried && errors.nama)" aria-describedby="name-error"><small v-if="tried && errors.nama" id="name-error" class="field-error" role="alert">{{ errors.nama }}</small></label>
              <label class="register-field" for="reg-nik"><span>NIK <b>*</b></span><input id="reg-nik" :value="form.nik" type="text" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="16 digit NIK" :aria-invalid="Boolean(tried && errors.nik)" aria-describedby="nik-hint nik-error" @input="updateDigits('nik', $event, 16)"><small id="nik-hint">{{ form.nik.length }}/16 digit</small><small v-if="tried && errors.nik" id="nik-error" class="field-error" role="alert">{{ errors.nik }}</small></label>
              <label class="register-field address-field" for="reg-address"><span>Alamat lengkap <b>*</b></span><textarea id="reg-address" v-model="form.alamat" autocomplete="street-address" rows="2" placeholder="Jalan, nomor rumah, kelurahan, kecamatan, kota" :aria-invalid="Boolean(tried && errors.alamat)" aria-describedby="address-hint address-error"></textarea><small id="address-hint">Gunakan alamat tempat tinggal saat ini.</small><small v-if="tried && errors.alamat" id="address-error" class="field-error" role="alert">{{ errors.alamat }}</small></label>
              <label class="register-field" for="reg-wa"><span>Nomor WhatsApp <b>*</b></span><input id="reg-wa" :value="form.wa" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="08xxxxxxxxxx" :aria-invalid="Boolean(tried && errors.wa)" aria-describedby="wa-error" @input="updateDigits('wa', $event, 14)"><small v-if="tried && errors.wa" id="wa-error" class="field-error" role="alert">{{ errors.wa }}</small></label>
              <div class="register-field password-field"><label for="reg-password">Kata sandi <b>*</b></label><div class="password-input"><input id="reg-password" v-model="form.pw" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" placeholder="Buat kata sandi" :aria-invalid="Boolean(tried && errors.pw)" aria-describedby="password-rules password-error"><button type="button" class="password-visibility" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><svg v-if="!showPassword" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.2 0 9.5 6 9.5 6a14.5 14.5 0 0 1-3.1 3.8M6.2 6.3C3.8 8 2.5 12 2.5 12s3.3 6 9.5 6c1.2 0 2.2-.2 3.2-.6"/></svg></button></div><span id="password-rules" class="password-checks"><small v-for="check in passwordChecks" :key="check.label" :class="{ valid: check.valid }"><i aria-hidden="true"><svg v-if="check.valid" viewBox="0 0 12 12"><path d="m2 6 2.5 2.5L10 3"/></svg><span v-else></span></i>{{ check.label }}</small></span><small v-if="tried && errors.pw" id="password-error" class="field-error" role="alert">{{ errors.pw }}</small></div>
            </div>

            <fieldset class="document-section">
              <legend>Dokumen verifikasi <span>2 berkas wajib</span></legend>
              <p>Unggah dokumen yang jelas agar tim pasar dapat memverifikasi pendaftaran.</p>
              <div class="document-grid">
                <div class="document-field"><span class="document-label">Foto KTP <b>*</b></span><input ref="ktpInput" class="file-input" type="file" accept="image/*" aria-label="Unggah foto KTP" @change="setDocument('ktp', $event)"><button v-if="!documents.ktp" class="upload-trigger" type="button" @click="ktpInput?.click()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg><span><strong>Pilih foto KTP</strong><small>JPG, PNG atau HEIC</small></span><b>+</b></button><div v-else class="selected-file"><span class="file-kind">IMG</span><span><strong>{{ documents.ktp.name }}</strong><small>{{ (documents.ktp.size / 1024 / 1024).toFixed(2) }} MB</small></span><button type="button" aria-label="Hapus foto KTP" @click="clearDocument('ktp', ktpInput)">×</button></div><small v-if="tried && errors.ktp" class="field-error" role="alert">{{ errors.ktp }}</small></div>
                <div class="document-field"><span class="document-label">{{ roleDocumentLabel }} <b>*</b></span><input ref="roleDocumentInput" class="file-input" type="file" :accept="documentAccept" :aria-label="'Unggah ' + roleDocumentLabel" @change="setDocument('roleDocument', $event)"><button v-if="!documents.roleDocument" class="upload-trigger" type="button" @click="roleDocumentInput?.click()"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m-4 4 4-4 4 4M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/></svg><span><strong>Pilih dokumen</strong><small>Foto atau PDF</small></span><b>+</b></button><div v-else class="selected-file"><span class="file-kind">{{ documents.roleDocument.type === 'application/pdf' ? 'PDF' : 'IMG' }}</span><span><strong>{{ documents.roleDocument.name }}</strong><small>{{ (documents.roleDocument.size / 1024 / 1024).toFixed(2) }} MB</small></span><button type="button" aria-label="Hapus dokumen verifikasi" @click="clearDocument('roleDocument', roleDocumentInput)">×</button></div><small v-if="tried && errors.roleDocument" class="field-error" role="alert">{{ errors.roleDocument }}</small></div>
              </div>
            </fieldset>

            <div v-if="tried && invalid" class="form-alert" role="alert"><span>!</span><p>Periksa kembali data dan dokumen yang bertanda merah sebelum mengirim.</p></div>
            <div class="terms-consent" :class="{ invalid: tried && !termsAccepted }">
              <label class="terms-check" for="reg-terms">
                <input id="reg-terms" v-model="termsAccepted" type="checkbox" :aria-invalid="Boolean(tried && !termsAccepted)" aria-describedby="terms-description terms-error">
                <span class="custom-checkbox" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg></span>
                <span id="terms-description">Saya menyetujui <strong>syarat dan ketentuan</strong> pendaftaran PasarKita.</span>
              </label>
              <details class="terms-details">
                <summary>Baca syarat dan ketentuan</summary>
                <ul>
                  <li>Data yang diberikan harus benar dan sesuai dengan identitas pemohon.</li>
                  <li>Dokumen digunakan hanya untuk proses verifikasi akun oleh UPT Pasar.</li>
                  <li>Akun dapat ditolak atau diminta diperbaiki jika data tidak sesuai.</li>
                  <li>Pemohon bertanggung jawab menjaga kerahasiaan akun setelah disetujui.</li>
                </ul>
              </details>
              <small v-if="tried && !termsAccepted" id="terms-error" class="field-error" role="alert">Persetujuan syarat dan ketentuan wajib dilakukan.</small>
            </div>
            <button class="register-submit" type="submit" :disabled="isProcessing"><span>Kirim pendaftaran</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
            <p class="form-privacy">Data dan dokumen digunakan untuk proses verifikasi akun PasarKita.</p>
          </form>
        </template>

        <section v-else class="registration-success" role="status">
          <div class="success-mark"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="m8 16 5 5L24 10"/></svg></div>
          <h2>Terima kasih,<br>{{ form.nama }}.</h2>
          <p>Permintaan akun <strong>{{ roleLabel }}</strong> Anda siap ditinjau. Masuk kembali setelah proses verifikasi selesai.</p>
          <div class="success-summary"><span>Nomor WhatsApp</span><strong>{{ form.wa }}</strong><span>Peran</span><strong>{{ roleLabel }}</strong></div>
          <RouterLink class="success-login" to="/masuk">Kembali ke halaman masuk <span aria-hidden="true">→</span></RouterLink>
        </section>
      </section>
    </section>

    <footer class="register-footer"><span>© 2026 PasarKita</span><span>Ruang bersama untuk pasar Indonesia</span><RouterLink to="/">Kembali ke beranda <b aria-hidden="true">↗</b></RouterLink></footer>

    <div v-if="confirmOpen" class="confirm-overlay" @click.self="!isProcessing && (confirmOpen = false)">
      <section class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
        <span class="confirm-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.5 20 7v5.2c0 4.1-2.8 7.1-8 8.8-5.2-1.7-8-4.7-8-8.8V7l8-3.5Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></svg></span>
        <h2 id="confirm-title">Kirim pendaftaran?</h2>
        <p id="confirm-description">Pastikan data dan dokumen yang Anda isi sudah benar. Pendaftaran sebagai <strong>{{ roleLabel }}</strong> akan dikirim untuk ditinjau oleh UPT Pasar.</p>
        <div v-if="isProcessing" class="confirm-progress" role="status" aria-label="Sedang memproses pendaftaran"><span></span></div>
        <p v-if="isProcessing" class="processing-copy">Mengirim pendaftaran…</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" :disabled="isProcessing" @click="confirmOpen = false">Periksa lagi</button>
          <button type="button" class="confirm-submit" :disabled="isProcessing" :aria-busy="isProcessing" @click="confirmRegistration"><span>{{ isProcessing ? 'Memproses…' : 'Ya, kirim' }}</span><span v-if="isProcessing" class="confirm-spinner" aria-hidden="true"></span><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.register-screen { --page-dot-pattern:var(--page-dot-pattern-light); min-height:100svh; display:flex; flex-direction:column; padding:0 clamp(16px,4vw,62px); background-color:#edf1e9; background-image:var(--page-dot-pattern); background-size:24px 24px; color:#203128; }
.register-topbar { display:flex; width:min(1240px,100%); align-items:center; justify-content:space-between; gap:15px; margin:0 auto; padding:18px 0 14px; }
.register-brand { display:inline-flex; align-items:center; gap:9px; color:#21362a; font:800 21px/1 var(--f-d); letter-spacing:-.055em; text-decoration:none; }
.register-brand i { color:#438251; font-style:normal; }
.register-brand-symbol { width:34px; height:34px; color:#3c744b; }
.register-topbar > p { color:#536457; font-size:13px; }
.register-topbar > p a { color:#39734a; font-weight:700; text-decoration:none; }
.register-topbar > p a:hover { text-decoration:underline; }
.register-ticket { position:relative; display:grid; grid-template-columns:minmax(280px,.74fr) minmax(0,1.26fr); width:min(1240px,100%); min-height:720px; flex:1; align-self:center; overflow:hidden; margin:0 auto 14px; border-radius:17px; background:#fff; }
.register-story { position:relative; display:flex; flex-direction:column; overflow:hidden; padding:35px clamp(24px,3vw,46px) 19px; color:#f8f6ed; background:#315d3f; }
.story-copy { position:relative; z-index:1; }
.story-dot { display:block; width:8px; height:8px; margin-bottom:17px; border-radius:50%; background:#f4d98d; }
.story-copy h1 { color:#fff; font-size:clamp(36px,4.1vw,50px); letter-spacing:-.055em; line-height:.99; }
.story-copy p { max-width:330px; margin-top:13px; color:#e1e9dc; font-size:14px; line-height:1.55; }
.register-market-art { position:absolute; right:-5%; bottom:74px; left:-3%; width:108%; max-height:245px; }
.story-note { position:relative; z-index:1; display:grid; gap:4px; margin-top:auto; border-radius:8px; padding:10px 12px; color:#34553c; background:#e7efde; }
.story-note strong { font-size:13px; }
.story-note span { color:#536b55; font-size:12px; line-height:1.35; }
.register-perforation { position:absolute; z-index:2; top:50%; left:calc(37% - 3px); display:flex; flex-direction:column; justify-content:space-between; width:6px; height:78%; transform:translateY(-50%); }
.register-perforation i { width:6px; height:6px; border-radius:50%; background:#e7ede4; }
.register-form-side { min-width:0; align-self:center; padding:26px clamp(25px,4vw,58px); }
.register-heading h2 { color:#26392c; font-size:27px; letter-spacing:-.045em; }
.register-heading p { margin-top:5px; color:#68776a; font-size:13px; }
.register-form { display:grid; gap:16px; margin-top:19px; }
.role-picker,.document-section { min-width:0; margin:0; border:0; padding:0; }
.role-picker legend,.document-section legend { margin-bottom:8px; color:#435446; font-size:13px; font-weight:700; }
.role-picker legend > span,.register-field b,.document-label b { color:#b45343; font-style:normal; }
.role-options { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; }
.role-option { position:relative; display:grid; grid-template-columns:22px minmax(0,1fr); align-items:start; gap:7px; min-height:69px; border-radius:8px; padding:9px 8px; color:#5a695b; background:#f5f7f3; cursor:pointer; transition:background .16s,color .16s,transform .16s; }
.role-option:hover { transform:translateY(-1px); background:#eff5ec; }
.role-option.selected { color:#315f3b; background:#eaf2e7; }
.role-option input { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.role-option input:focus-visible + svg { outline:3px solid #8eaf88; outline-offset:2px; }
.role-option > svg { width:20px; height:20px; fill:none; stroke:currentColor; stroke-width:1.55; stroke-linecap:round; stroke-linejoin:round; }
.role-option > span { display:grid; gap:3px; min-width:0; }
.role-option strong { color:#415544; font-size:12px; line-height:1.2; }
.role-option small { color:#536456; font-size:11px; line-height:1.3; }
.role-check { position:absolute; top:7px; right:7px; display:none; width:15px; height:15px; place-items:center; border-radius:50%; color:#fff; background:#4e7954; font-style:normal; }
.role-check svg { width:10px; height:10px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.role-option.selected .role-check { display:grid; }
.register-fields { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 14px; }
.register-field { display:grid; align-content:start; gap:5px; min-width:0; color:#435446; font-size:12px; }
.register-field > span,.password-field > label { color:#435446; font-size:13px; font-weight:700; }
.register-field input,.register-field textarea,.password-input { width:100%; min-width:0; height:42px; border:1px solid #dce4d9; border-radius:7px; padding:0 10px; color:#304234; background:#fff; font:inherit; font-size:13px; transition:border-color .16s,outline-color .16s; }
.register-field textarea { height:auto; min-height:58px; padding:9px 10px; resize:vertical; line-height:1.45; }
.register-field input::placeholder,.register-field textarea::placeholder,.password-input input::placeholder { color:#929e93; }
.register-field input:focus,.register-field textarea:focus,.password-input:focus-within { border-color:#79a17b; outline:3px solid #e9f2e7; }
.register-field input[aria-invalid="true"],.register-field textarea[aria-invalid="true"],.password-field:has([aria-invalid="true"]) .password-input { border-color:#bd7564; }
.register-field > small { color:#68776a; font-size:11px; }
.name-field { grid-column:1/-1; }
.address-field { grid-column:1/-1; }
.password-field { display:grid; align-content:start; gap:5px; min-width:0; }
.password-input { display:flex; align-items:center; gap:7px; padding-right:5px; }
.password-input input { height:38px; border:0; outline:0; padding:0; }
.password-visibility { display:grid; width:32px; height:32px; flex:none; place-items:center; border:0; border-radius:6px; color:#758477; background:transparent; }
.password-visibility:hover { color:#315d3f; background:#f1f5ef; }
.password-visibility svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.password-checks { display:flex; flex-wrap:wrap; gap:9px; }
.password-checks small { display:inline-flex; align-items:center; gap:3px; color:#596a5a; font-size:11px; }
.password-checks i { display:grid; width:12px; height:12px; flex:none; place-items:center; color:#4f7954; font-style:normal; }
.password-checks i > span { width:5px; height:5px; border-radius:50%; background:#aab3aa; }
.password-checks i svg { width:11px; height:11px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.password-checks .valid { color:#4f7954; }
.password-checks .valid i { color:#4f7954; }
.field-error { color:#a54636 !important; font-size:11px !important; font-weight:600; }
.document-section legend { display:flex; align-items:center; justify-content:space-between; width:100%; }
.document-section legend > span { color:#536456; font-size:11px; font-weight:500; }
.document-section > p { margin:-3px 0 9px; color:#68776a; font-size:12px; }
.document-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
.document-field { display:grid; align-content:start; gap:6px; min-width:0; }
.document-label { overflow-wrap:anywhere; color:#435446; font-size:12px; font-weight:700; }
.file-input { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.upload-trigger,.selected-file { display:flex; min-width:0; min-height:59px; align-items:center; gap:8px; border:1px dashed #bdcdb9; border-radius:8px; padding:8px 9px; color:#547156; background:#f8faf7; text-align:left; }
.upload-trigger { width:100%; cursor:pointer; transition:background .15s,border-color .15s; }
.upload-trigger:hover { border-color:#76a179; background:#f0f6ee; }
.upload-trigger:focus-visible,.selected-file button:focus-visible { outline:3px solid #8eaf88; outline-offset:2px; }
.upload-trigger svg { width:19px; height:19px; flex:none; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.upload-trigger > span,.selected-file > span:nth-child(2) { display:grid; flex:1; gap:3px; min-width:0; }
.upload-trigger strong,.selected-file strong { overflow:hidden; color:#466148; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
.upload-trigger small,.selected-file small { color:#596a5a; font-size:11px; }
.upload-trigger > b { display:grid; width:20px; height:20px; flex:none; place-items:center; border-radius:50%; color:#4e7954; background:#e8f0e5; font-size:15px; font-weight:500; }
.selected-file { border-style:solid; border-color:#dce8da; background:#f3f7f1; }
.file-kind { display:grid; width:28px; height:30px; flex:none; place-items:center; border-radius:5px; color:#4f7451; background:#e4eee1; font-size:8px; font-weight:800; }
.selected-file button { display:grid; width:26px; height:26px; flex:none; place-items:center; border:0; border-radius:50%; color:#8b6157; background:#f8ece8; font-size:17px; }
.form-alert { display:flex; align-items:center; gap:9px; border-radius:7px; padding:9px 10px; color:#874536; background:#fbefeb; }
.form-alert > span { display:grid; width:19px; height:19px; flex:none; place-items:center; border-radius:50%; color:#fff; background:#aa604d; font-size:12px; font-weight:700; }
.form-alert p { font-size:12px; line-height:1.4; }
.terms-consent { display:grid; gap:7px; color:#536456; }
.terms-consent.invalid { color:#8f493d; }
.terms-check { display:flex; align-items:flex-start; gap:9px; cursor:pointer; font-size:12px; line-height:1.45; }
.terms-check input { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.custom-checkbox { display:grid; width:18px; height:18px; flex:none; place-items:center; margin-top:1px; border-radius:4px; background:#e8f0e5; color:#fff; }
.custom-checkbox svg { width:13px; height:13px; fill:none; stroke:currentColor; stroke-linecap:round; stroke-linejoin:round; stroke-width:2; }
.terms-check input:checked + .custom-checkbox { border-color:#39734a; background:#39734a; }
.terms-check input:focus-visible + .custom-checkbox { outline:3px solid #e9f2e7; outline-offset:2px; }
.terms-check strong { color:#315f3b; font-weight:700; }
.terms-consent.invalid .custom-checkbox { background:#f8e8e3; }
.terms-details { margin-left:27px; color:#68776a; font-size:11px; }
.terms-details summary { width:max-content; color:#39734a; font-weight:700; cursor:pointer; }
.terms-details ul { display:grid; gap:4px; margin:7px 0 0; padding-left:17px; line-height:1.45; }
.terms-details li::marker { color:#8ba48a; }
.register-submit { display:flex; width:100%; min-height:46px; align-items:center; justify-content:center; gap:9px; border:0; border-radius:7px; color:#fff; background:#39734a; font-size:14px; font-weight:700; transition:background .16s,transform .16s; }
.register-submit:hover { transform:translateY(-1px); background:#285d3a; }
.register-submit:active { transform:translateY(0) scale(.99); }
.register-submit:disabled { cursor:wait; opacity:.75; }
.register-submit svg { width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.confirm-overlay { position:fixed; z-index:40; inset:0; display:grid; place-items:center; padding:20px; background:rgb(27 42 32 / 48%); backdrop-filter:blur(4px); animation:confirm-fade .18s ease-out both; }
.confirm-dialog { width:min(420px,100%); border:1px solid #e4e9e1; border-radius:16px; padding:26px; background:#fff; box-shadow:0 24px 70px rgb(24 39 28 / 22%); animation:confirm-rise .22s ease-out both; }
.confirm-mark { display:grid; width:44px; height:44px; place-items:center; margin-bottom:17px; border-radius:13px; color:#39734a; background:#edf4e9; }
.confirm-mark svg { width:24px; height:24px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.confirm-dialog h2 { color:#26392c; font-size:21px; letter-spacing:-.035em; }
.confirm-dialog > p { margin-top:8px; color:#627164; font-size:13px; line-height:1.6; }
.confirm-dialog > p strong { color:#315d3f; }
.confirm-dialog .processing-copy { margin-top:8px; color:#39734a; font-size:12px; font-weight:650; }
.confirm-progress { height:5px; overflow:hidden; margin-top:20px; border-radius:999px; background:#e7eee4; }
.confirm-progress span { display:block; width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#39734a,#82a66f); transform:scaleX(0); transform-origin:left; animation:confirm-progress 1.3s ease-out forwards; }
.confirm-actions { display:flex; justify-content:flex-end; gap:9px; margin-top:23px; }
.confirm-actions button { display:flex; min-height:43px; align-items:center; justify-content:center; gap:9px; border-radius:8px; padding:0 15px; font-size:13px; font-weight:700; transition:background .16s,transform .16s; }
.confirm-cancel { border:1px solid #dce4d9; color:#435446; background:#fff; }
.confirm-cancel:hover:not(:disabled) { background:#f4f7f2; }
.confirm-submit { border:1px solid #39734a; color:#fff; background:#39734a; }
.confirm-submit:hover:not(:disabled) { transform:translateY(-1px); background:#285d3a; }
.confirm-actions button:disabled { cursor:wait; opacity:.8; }
.confirm-actions svg { width:16px; height:16px; fill:none; stroke:currentColor; stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round; }
.confirm-spinner { width:15px; height:15px; border:2px solid #ffffff75; border-top-color:#fff; border-radius:50%; animation:confirm-spin .65s linear infinite; }
.form-privacy { color:#68776a; font-size:11px; text-align:center; }
.registration-success { display:grid; align-content:center; justify-items:start; min-height:500px; }
.success-mark { display:grid; width:54px; height:54px; place-items:center; border-radius:16px; color:#39734a; background:#eaf2e7; }
.success-mark svg { width:31px; height:31px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.registration-success h2 { margin-top:21px; color:#26392c; font-size:36px; letter-spacing:-.045em; line-height:1.05; }
.registration-success > p { max-width:420px; margin-top:13px; color:#68776a; font-size:14px; line-height:1.55; }
.registration-success > p strong { color:#405b43; }
.success-summary { display:grid; grid-template-columns:1fr auto; gap:8px 25px; width:min(100%,390px); margin-top:24px; border-radius:9px; padding:14px; background:#f4f7f2; }
.success-summary span { color:#788579; font-size:12px; }
.success-summary strong { color:#415543; font-size:12px; text-align:right; }
.success-login { display:flex; align-items:center; gap:9px; margin-top:24px; border-radius:7px; padding:12px 15px; color:#fff; background:#39734a; font-size:13px; font-weight:700; text-decoration:none; transition:background .15s; }
.success-login:hover { background:#285d3a; }
.register-footer { display:flex; width:min(1240px,100%); align-items:center; justify-content:space-between; gap:12px; align-self:center; margin:0 auto; padding:0 0 15px; color:#536457; font-size:12px; }
.register-footer a { color:#49664c; font-weight:650; text-decoration:none; }
.register-footer a:hover { text-decoration:underline; }
.register-footer a b { margin-left:3px; }
@keyframes confirm-fade { from { opacity:0; } to { opacity:1; } }
@keyframes confirm-rise { from { opacity:0; transform:translateY(8px) scale(.98); } to { opacity:1; transform:none; } }
@keyframes confirm-progress { to { transform:scaleX(1); } }
@keyframes confirm-spin { to { transform:rotate(360deg); } }
button:focus-visible,a:focus-visible { outline:3px solid #8eaf88; outline-offset:3px; }
@media (max-width:950px) {
  .register-ticket { grid-template-columns:minmax(235px,.68fr) minmax(0,1.32fr); }
  .register-form-side { padding:23px 27px; }
  .register-story { padding-inline:25px; }
  .register-perforation { left:calc(34% - 3px); }
  .role-options { gap:5px; }
  .role-option { grid-template-columns:18px minmax(0,1fr); gap:5px; padding:8px 6px; }
  .role-option > svg { width:17px; height:17px; }
  .role-option strong { font-size:11px; }
  .role-option small { font-size:11px; }
  .register-market-art { bottom:85px; }
}
@media (max-width:700px) {
  .register-screen { padding:0 16px; }
  .register-topbar { padding:13px 0 11px; }
  .register-topbar > p { font-size:12px; text-align:right; }
  .register-brand { font-size:19px; }
  .register-brand-symbol { width:31px; height:31px; }
  .register-ticket { display:flex; min-height:0; flex-direction:column; flex:initial; border-radius:13px; margin-bottom:12px; }
  .register-story { min-height:176px; padding:16px 18px; }
  .story-dot { width:7px; height:7px; margin-bottom:9px; }
  .story-copy { max-width:62%; }
  .story-copy h1 { font-size:clamp(27px,7vw,35px); }
  .story-copy p { margin-top:7px; font-size:12px; line-height:1.4; }
  .register-market-art { right:0; bottom:8px; left:auto; width:43%; max-height:115px; }
  .story-note { display:none; }
  .register-perforation { top:auto; right:0; bottom:calc(100% - 176px); left:0; flex-direction:row; width:100%; height:6px; transform:none; }
  .register-form-side { padding:20px 17px 18px; }
  .register-heading h2 { font-size:24px; }
  .register-heading p { font-size:12px; }
  .register-form { gap:14px; margin-top:15px; }
  .register-fields { gap:10px; }
  .role-options { grid-template-columns:1fr; gap:5px; }
  .role-option { grid-template-columns:22px minmax(0,1fr) 18px; align-items:center; min-height:48px; padding:7px 9px; }
  .role-option > svg { width:19px; height:19px; }
  .role-option > span { grid-template-columns:auto 1fr; align-items:center; gap:8px; }
  .role-option strong,.role-option small { font-size:11px; }
  .role-check { position:static; }
  .register-field input,.password-input { height:41px; }
  .document-grid { grid-template-columns:1fr; }
  .register-footer { justify-content:center; flex-wrap:wrap; padding-bottom:max(12px,env(safe-area-inset-bottom)); font-size:11px; }
  .register-footer > span:nth-child(2) { display:none; }
  .registration-success { min-height:470px; }
  .registration-success h2 { font-size:31px; }
}
@media (max-width:420px) {
  .register-topbar > p { max-width:138px; font-size:11px; }
  .register-story { min-height:166px; }
  .story-copy { max-width:65%; }
  .story-copy h1 { font-size:27px; }
  .register-market-art { width:40%; max-height:100px; }
  .register-perforation { bottom:calc(100% - 166px); }
  .register-fields { grid-template-columns:1fr; }
  .name-field { grid-column:auto; }
}
@media (prefers-reduced-motion:reduce) { *,*::before,*::after { animation-duration:.01ms !important; transition-duration:.01ms !important; } }
</style>
