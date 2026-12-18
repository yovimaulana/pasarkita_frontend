<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '@/composables/useToast'

const step = ref(1)
const nik = ref('')
const otp = ref('')
const pw = ref('')
const showPassword = ref(false)
const confirmOpen = ref(false)
const isProcessing = ref(false)
const router = useRouter()
const steps = ['Identitas', 'Verifikasi', 'Kata sandi baru']
const passwordChecks = computed(() => [
  { label: 'Minimal 8 karakter', valid: pw.value.length >= 8 },
  { label: 'Memuat karakter spesial', valid: /[^A-Za-z0-9]/.test(pw.value) }
])

const updateDigits = (field, event, maxLength) => {
  const value = event.target.value.replace(/\D/g, '').slice(0, maxLength)
  if (field === 'nik') nik.value = value
  else otp.value = value
  event.target.value = value
}

const next = () => {
  if (step.value === 1) {
    if (!/^\d{16}$/.test(nik.value)) return toast('NIK harus 16 digit.', 'err')
    step.value = 2
    toast('Kode OTP dikirim ke WhatsApp Anda. (Demo: 123456)')
  } else if (step.value === 2) {
    if (otp.value !== '123456') return toast('Kode OTP tidak cocok.', 'err')
    step.value = 3
  } else {
    if (!passwordChecks.value.every((check) => check.valid)) return toast('Kata sandi minimal 8 karakter dan memuat karakter spesial.', 'err')
    confirmOpen.value = true
  }
}

const confirmPasswordChange = async () => {
  if (isProcessing.value) return
  isProcessing.value = true
  await new Promise((resolve) => setTimeout(resolve, 1300))
  isProcessing.value = false
  confirmOpen.value = false
  toast('Kata sandi diubah. Silakan masuk.')
  router.push('/masuk')
}

const previous = () => {
  if (step.value > 1) step.value -= 1
}
</script>

<template>
  <main class="reset-screen">
    <header class="reset-topbar">
      <RouterLink to="/" class="reset-brand" aria-label="PasarKita, kembali ke beranda">
        <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M5 16.5 8.4 7h23.2l3.4 9.5v2.1a4.4 4.4 0 0 1-4.4 4.4 4.2 4.2 0 0 1-3.7-2.1 4.3 4.3 0 0 1-7.4 0 4.3 4.3 0 0 1-7.4 0 4.2 4.2 0 0 1-3.7 2.1A4.4 4.4 0 0 1 4 18.6v-2.1Z" fill="currentColor"/><path d="M8 23.5v10h24v-10a6 6 0 0 1-5.4-2.6 6.1 6.1 0 0 1-9.2 0 6.1 6.1 0 0 1-9.4 2.6Z" fill="currentColor" opacity=".72"/><path d="M16 27h8v6h-8z" fill="#f4d98d"/></svg>
        <span>Pasar<i>Kita</i></span>
      </RouterLink>
      <p>Ruang digital untuk pasar yang terus bergerak</p>
    </header>

    <section class="reset-ticket" aria-label="Pemulihan akun PasarKita">
      <aside class="reset-story">
        <div class="story-copy">
          <span class="story-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M10 14V9a6 6 0 0 1 12 0v5M7 14h18v14H7z"/><circle cx="16" cy="21" r="1.5"/><path d="M16 22.5v2"/></svg></span>
          <h1>Akun Anda,<br>tetap aman.</h1>
          <p>Verifikasi identitas untuk mengatur kata sandi baru dan kembali ke PasarKita.</p>
        </div>
        <svg class="market-art" viewBox="0 0 460 300" role="img" aria-label="Ilustrasi kios pasar dengan tanda keamanan">
          <path d="M0 254h460v46H0z" fill="#285c3c"/><path d="M42 105h166v149H42z" fill="#f7f2df"/><path d="M31 103 57 40h138l26 63H31Z" fill="#f4d98d"/><path d="m56 40 33 63H48l9-63Zm70 0 4 63H89l-32-63Zm69 0 25 63h-61l-3-63Z" fill="#e5a95e"/><path d="M49 114h152v12H49z" fill="#d8a64d"/><path d="M61 139h53v49H61z" fill="#d8e7d0"/><path d="M129 139h63v105h-63z" fill="#416e4b"/><path d="M138 148h45v9h-45zM138 164h45v8h-45z" fill="#dce9d5"/><path d="M248 154h171v100H248z" fill="#efe5c9"/><path d="m235 154 24-49h150l24 49H235Z" fill="#b94e3d"/><path d="m259 105 25 49h-48l23-49Zm75 0 8 49h-58l25-49Zm75 0 24 49h-47l-18-49Z" fill="#f0c875"/><path d="M258 167h55v42h-55z" fill="#dce9d5"/><path d="M324 167h81v11h-81zM324 185h81v8h-81z" fill="#6a816d"/><path d="M270 214h136v40H270z" fill="#6b8e57"/><path d="M279 220h26v15h-26zM313 220h26v15h-26zM347 220h26v15h-26zM381 220h17v15h-17z" fill="#f4d98d"/><circle cx="226" cy="211" r="15" fill="#d9a078"/><path d="M214 205c1-15 23-18 28-1l-5 2-7-8-8 9z" fill="#314d37"/><path d="M212 228h29l11 43h-50z" fill="#527b55"/><path d="m214 268-10 24h12l12-19 12 19h12l-9-24z" fill="#26372d"/><path d="m209 236-16 25 8 5 21-20m15-10 16 17-7 7-19-13" fill="none" stroke="#d9a078" stroke-width="8" stroke-linecap="round"/><path d="M22 254h416" stroke="#e5c77f" stroke-width="3" stroke-linecap="round" opacity=".55"/>
        </svg>
        <div class="story-note"><strong>Jaga akses akun</strong><span>Kode verifikasi hanya digunakan untuk proses ini.</span></div>
      </aside>

      <div class="reset-perforation" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>

      <section class="reset-form-side">
        <div class="form-heading">
          <h2>Atur ulang kata sandi</h2>
          <p>{{ step === 1 ? 'Mulai dengan NIK yang terdaftar di akun Anda.' : step === 2 ? 'Masukkan kode verifikasi yang dikirim ke WhatsApp.' : 'Buat kata sandi baru untuk mengamankan akun Anda.' }}</p>
        </div>

        <ol class="step-indicator" aria-label="Tahap pemulihan akun">
          <li v-for="(label, index) in steps" :key="label" :class="{ active: step === index + 1, complete: step > index + 1 }" :aria-current="step === index + 1 ? 'step' : undefined">
            <span class="step-number"><svg v-if="step > index + 1" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 8 3 3 7-7"/></svg><template v-else>{{ index + 1 }}</template></span>
            <span>{{ label }}</span>
          </li>
        </ol>

        <form class="reset-form" @submit.prevent="next">
          <Transition name="field" mode="out-in">
            <div v-if="step === 1" key="nik" class="reset-field">
              <label for="reset-nik">Nomor Induk Kependudukan</label>
              <div class="input-shell"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.7-1.4 1.6-2 2.5-2s1.8.6 2.5 2M14.5 10h3M14.5 14h3"/></svg><input id="reset-nik" :value="nik" type="text" inputmode="numeric" autocomplete="username" maxlength="16" placeholder="Masukkan 16 digit NIK" aria-describedby="nik-hint" @input="updateDigits('nik', $event, 16)"></div>
              <small id="nik-hint">{{ nik.length }}/16 digit · Kode OTP dikirim ke WhatsApp terdaftar.</small>
            </div>
            <div v-else-if="step === 2" key="otp" class="reset-field">
              <label for="reset-otp">Kode OTP WhatsApp</label>
              <div class="input-shell otp-shell"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10 5h4m-3 13h2"/></svg><input id="reset-otp" :value="otp" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="Masukkan 6 digit kode" aria-describedby="otp-hint" @input="updateDigits('otp', $event, 6)"></div>
              <small id="otp-hint">Kode demo: <strong>123456</strong>. Kode dikirim ke WhatsApp untuk NIK {{ nik.slice(0, 4) }}••••••••••••.</small>
            </div>
            <div v-else key="password" class="reset-field password-field">
              <label for="reset-password">Kata sandi baru</label>
              <div class="input-shell"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><input id="reset-password" v-model="pw" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" placeholder="Buat kata sandi baru"><button class="password-toggle" type="button" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><svg v-if="!showPassword" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.2 0 9.5 6 9.5 6a14.5 14.5 0 0 1-3.1 3.8M6.2 6.3C3.8 8 2.5 12 2.5 12s3.3 6 9.5 6c1.2 0 2.2-.2 3.2-.6"/></svg></button></div>
              <span class="password-checks"><small v-for="check in passwordChecks" :key="check.label" :class="{ valid: check.valid }"><i aria-hidden="true"><svg v-if="check.valid" viewBox="0 0 12 12"><path d="m2 6 2.5 2.5L10 3"/></svg><span v-else></span></i>{{ check.label }}</small></span>
            </div>
          </Transition>

          <div class="form-actions">
            <button v-if="step > 1" class="back-button" type="button" @click="previous"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg><span>Kembali</span></button>
            <button class="submit-button" type="submit"><span>{{ ['Kirim kode', 'Verifikasi kode', 'Simpan kata sandi'][step - 1] }}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg></button>
          </div>
        </form>

        <RouterLink class="return-login" to="/masuk"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6 6-6-6 6-6"/></svg>Kembali ke halaman masuk</RouterLink>
      </section>
    </section>

    <footer class="reset-footer"><span>© 2026 PasarKita</span><span>Ruang bersama untuk pasar Indonesia</span><RouterLink to="/">Kembali ke beranda <b aria-hidden="true">↗</b></RouterLink></footer>

    <div v-if="confirmOpen" class="confirm-overlay" @click.self="!isProcessing && (confirmOpen = false)">
      <section class="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-description">
        <span class="confirm-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3.5 20 7v5.2c0 4.1-2.8 7.1-8 8.8-5.2-1.7-8-4.7-8-8.8V7l8-3.5Z"/><path d="m8.5 12 2.2 2.2 4.8-4.8"/></svg></span>
        <h2 id="confirm-title">Simpan kata sandi baru?</h2>
        <p id="confirm-description">Pastikan isian kata sandi sudah benar dan Anda dapat mengingatnya. Setelah disimpan, gunakan kata sandi ini untuk masuk kembali.</p>
        <div v-if="isProcessing" class="confirm-progress" role="status" aria-label="Sedang memproses perubahan kata sandi"><span></span></div>
        <p v-if="isProcessing" class="processing-copy">Menyimpan kata sandi baru…</p>
        <div class="confirm-actions">
          <button type="button" class="confirm-cancel" :disabled="isProcessing" @click="confirmOpen = false">Periksa lagi</button>
          <button type="button" class="confirm-submit" :disabled="isProcessing" :aria-busy="isProcessing" @click="confirmPasswordChange"><span>{{ isProcessing ? 'Memproses…' : 'Ya, simpan' }}</span><span v-if="isProcessing" class="confirm-spinner" aria-hidden="true"></span><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.reset-screen { --ink:#203128; --muted:#536457; --page-dot-pattern:var(--page-dot-pattern-light); min-height:100svh; display:flex; flex-direction:column; padding:0 clamp(18px,5vw,76px); background-color:#edf1e9; background-image:var(--page-dot-pattern); background-size:24px 24px; color:var(--ink); }
.reset-topbar { display:flex; width:min(1120px,100%); align-items:center; justify-content:space-between; gap:16px; margin:0 auto; padding:24px 0 18px; }
.reset-brand { display:inline-flex; align-items:center; gap:9px; color:#21362a; font:800 21px/1 var(--f-d); letter-spacing:-.055em; text-decoration:none; }
.reset-brand svg { width:34px; height:34px; color:#3c744b; }
.reset-brand i { color:#438251; font-style:normal; }
.reset-topbar > p { color:var(--muted); font-size:13px; }
.reset-ticket { position:relative; display:grid; grid-template-columns:minmax(0,.9fr) minmax(420px,1.1fr); width:min(1000px,100%); min-height:590px; flex:1; align-self:center; overflow:hidden; margin:0 auto 18px; border-radius:18px; background:#fff; }
.reset-story { position:relative; display:flex; flex-direction:column; overflow:hidden; padding:45px clamp(28px,4vw,54px) 24px; color:#f8f6ed; background:#315d3f; }
.story-copy { position:relative; z-index:1; }
.story-mark { display:grid; width:43px; height:43px; place-items:center; margin-bottom:25px; border:1px solid #a4c09b; border-radius:50%; color:#f4d98d; }
.story-mark svg { width:23px; height:23px; fill:none; stroke:currentColor; stroke-width:1.5; stroke-linecap:round; stroke-linejoin:round; }
.story-copy h1 { color:#fff; font-size:clamp(35px,4.4vw,50px); letter-spacing:-.055em; line-height:.99; }
.story-copy p { max-width:320px; margin-top:15px; color:#e1e9dc; font-size:14px; line-height:1.6; }
.market-art { position:absolute; right:0; bottom:52px; left:0; width:100%; height:auto; max-height:260px; }
.story-note { position:relative; z-index:1; display:grid; gap:4px; margin-top:auto; border-radius:8px; padding:11px 13px; color:#34553c; background:#e7efde; }
.story-note strong { font-size:13px; }
.story-note span { color:#435c46; font-size:12px; line-height:1.4; }
.reset-perforation { position:absolute; z-index:2; top:50%; left:calc(45% - 3px); display:flex; flex-direction:column; justify-content:space-between; width:6px; height:76%; transform:translateY(-50%); }
.reset-perforation i { width:6px; height:6px; border-radius:50%; background:#e7ede4; }
.reset-form-side { display:flex; flex-direction:column; justify-content:center; padding:48px clamp(32px,5vw,70px); }
.form-heading { display:grid; justify-items:start; }
.form-heading h2 { color:#26392c; font-size:30px; letter-spacing:-.045em; line-height:1.1; }
.form-heading p { max-width:400px; margin-top:8px; color:var(--muted); font-size:14px; line-height:1.5; }
.step-indicator { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); margin:30px 0 28px; padding:0; list-style:none; }
.step-indicator li { position:relative; display:grid; justify-items:center; gap:8px; color:#718073; font-size:12px; text-align:center; }
.step-indicator li:not(:last-child)::after { position:absolute; top:14px; left:calc(50% + 21px); width:calc(100% - 42px); height:2px; background:#dce4d9; content:""; }
.step-number { position:relative; z-index:1; display:grid; width:30px; height:30px; place-items:center; border:1px solid #dce4d9; border-radius:50%; color:#637464; background:#fff; font-size:12px; font-weight:700; transition:background .2s,border-color .2s,color .2s; }
.step-number svg { width:14px; height:14px; fill:none; stroke:currentColor; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.step-indicator li.active { color:#315d3f; font-weight:700; }
.step-indicator li.active .step-number,.step-indicator li.complete .step-number { border-color:#39734a; color:#fff; background:#39734a; }
.reset-form { display:grid; gap:23px; }
.reset-field { display:grid; align-content:start; gap:8px; min-height:96px; }
.reset-field > label { color:#435446; font-size:13px; font-weight:700; }
.input-shell { display:flex; align-items:center; gap:10px; min-height:49px; border:1px solid #dce4d9; border-radius:8px; padding:0 12px; background:#fff; transition:border-color .18s,outline-color .18s; }
.input-shell:focus-within { border-color:#79a17b; outline:3px solid #e9f2e7; }
.input-shell > svg { width:18px; height:18px; flex:none; fill:none; stroke:#758477; stroke-width:1.5; stroke-linecap:round; stroke-linejoin:round; }
.input-shell input { width:100%; min-width:0; height:46px; border:0; outline:0; color:#304234; background:transparent; font-size:14px; }
.input-shell input::placeholder { color:#929e93; }
.reset-field > small { color:var(--muted); font-size:12px; line-height:1.5; }
.reset-field > small strong { color:#315d3f; }
.password-toggle { display:grid; width:32px; height:32px; flex:none; place-items:center; border:0; border-radius:6px; color:#758477; background:transparent; }
.password-toggle:hover { color:#315d3f; background:#f1f5ef; }
.password-toggle svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.password-checks { display:flex; flex-wrap:wrap; gap:9px 14px; }
.password-checks small { display:inline-flex; align-items:center; gap:4px; color:#536457; font-size:12px; }
.password-checks i { display:grid; width:13px; height:13px; flex:none; place-items:center; color:#39734a; font-style:normal; }
.password-checks i > span { width:5px; height:5px; border-radius:50%; background:#aab3aa; }
.password-checks i svg { width:12px; height:12px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.password-checks .valid { color:#39734a; }
.form-actions { display:flex; gap:10px; }
.submit-button { display:flex; flex:1; min-height:49px; align-items:center; justify-content:center; gap:11px; border:0; border-radius:8px; color:#fff; background:#39734a; font-size:14px; font-weight:700; transition:background .18s,transform .18s; }
.submit-button:hover { transform:translateY(-1px); background:#285d3a; }
.submit-button:active { transform:translateY(0) scale(.99); }
.submit-button svg,.back-button svg,.return-login svg { width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.back-button { display:flex; min-width:116px; align-items:center; justify-content:center; gap:7px; border:1px solid #dce4d9; border-radius:8px; color:#435446; background:#fff; font-size:13px; font-weight:650; transition:background .15s,border-color .15s; }
.back-button:hover { border-color:#b8cbb5; background:#f5f8f3; }
.return-login { display:inline-flex; align-items:center; gap:8px; align-self:flex-start; margin-top:26px; color:#39734a; font-size:13px; font-weight:700; text-decoration:none; }
.return-login:hover { color:#244d30; text-decoration:underline; }
.return-login svg { width:15px; height:15px; }
.confirm-overlay { position:fixed; z-index:40; inset:0; display:grid; place-items:center; padding:20px; background:rgb(27 42 32 / 48%); backdrop-filter:blur(4px); animation:confirm-fade .18s ease-out both; }
.confirm-dialog { width:min(420px,100%); border:1px solid #e4e9e1; border-radius:16px; padding:26px; background:#fff; box-shadow:0 24px 70px rgb(24 39 28 / 22%); animation:confirm-rise .22s ease-out both; }
.confirm-mark { display:grid; width:44px; height:44px; place-items:center; margin-bottom:17px; border-radius:13px; color:#39734a; background:#edf4e9; }
.confirm-mark svg { width:24px; height:24px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.confirm-dialog h2 { color:#26392c; font-size:21px; letter-spacing:-.035em; }
.confirm-dialog > p { margin-top:8px; color:#627164; font-size:13px; line-height:1.6; }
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
.reset-footer { display:flex; width:min(1120px,100%); align-items:center; justify-content:space-between; gap:12px; align-self:center; margin:0 auto; padding:0 0 18px; color:#536457; font-size:13px; }
.reset-footer a { color:#49664c; font-weight:650; text-decoration:none; }
.reset-footer a:hover { text-decoration:underline; }
.reset-footer a b { margin-left:3px; }
.field-enter-active,.field-leave-active { transition:opacity .12s ease,transform .12s ease; }
.field-enter-from { opacity:0; transform:translateY(5px); }
.field-leave-to { opacity:0; transform:translateY(-5px); }
@keyframes confirm-fade { from { opacity:0; } to { opacity:1; } }
@keyframes confirm-rise { from { opacity:0; transform:translateY(8px) scale(.98); } to { opacity:1; transform:none; } }
@keyframes confirm-progress { to { transform:scaleX(1); } }
@keyframes confirm-spin { to { transform:rotate(360deg); } }
button:focus-visible,a:focus-visible { outline:3px solid #8eaf88; outline-offset:3px; }
@media (max-width:850px) {
  .reset-screen { padding-inline:22px; }
  .reset-ticket { grid-template-columns:minmax(0,.82fr) minmax(390px,1.18fr); }
  .reset-story { padding:36px 28px 22px; }
  .reset-form-side { padding:38px 36px; }
  .reset-perforation { left:calc(41% - 3px); }
  .story-copy h1 { font-size:clamp(33px,4.4vw,40px); }
}
@media (max-width:680px) {
  .reset-screen { padding:0 14px; }
  .reset-topbar { padding:15px 2px 13px; }
  .reset-topbar > p { display:none; }
  .reset-brand { font-size:19px; }
  .reset-brand svg { width:31px; height:31px; }
  .reset-ticket { display:flex; min-height:0; flex:initial; flex-direction:column; border-radius:13px; margin-bottom:14px; }
  .reset-story { min-height:190px; padding:16px 20px; }
  .story-copy { max-width:62%; }
  .story-mark { width:32px; height:32px; margin-bottom:10px; }
  .story-mark svg { width:19px; height:19px; }
  .story-copy h1 { font-size:clamp(27px,7vw,34px); }
  .story-copy p { max-width:265px; margin-top:7px; font-size:12px; line-height:1.45; }
  .market-art { right:0; bottom:0; left:auto; width:42%; max-height:122px; }
  .story-note { display:none; }
  .reset-perforation { top:auto; right:0; bottom:calc(100% - 190px); left:0; flex-direction:row; width:100%; height:6px; transform:none; }
  .reset-perforation i { background:#fff; }
  .reset-form-side { padding:23px 21px 24px; }
  .form-heading h2 { font-size:25px; }
  .form-heading p { font-size:13px; }
  .step-indicator { margin:24px 0 22px; }
  .step-indicator li { gap:6px; font-size:11px; }
  .step-indicator li:not(:last-child)::after { top:14px; left:calc(50% + 18px); width:calc(100% - 36px); }
  .step-number { width:28px; height:28px; }
  .reset-form { gap:20px; }
  .reset-footer { justify-content:center; flex-wrap:wrap; padding-bottom:max(12px,env(safe-area-inset-bottom)); font-size:11px; }
  .reset-footer > span:nth-child(2) { display:none; }
}
@media (prefers-reduced-motion:reduce) { *,*::before,*::after { animation-duration:.01ms !important; transition-duration:.01ms !important; } }
</style>
