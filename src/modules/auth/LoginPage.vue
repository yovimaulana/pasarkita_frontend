<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { toast } from '@/composables/useToast'
import { db } from '@/services/store'

const nik = ref('')
const password = ref('')
const nikError = ref('')
const passwordError = ref('')
const isLoading = ref(false)
const loginError = ref(false)
const showPassword = ref(false)
const demoOpen = ref(false)
const router = useRouter(), route = useRoute()
const { login } = useAuth()
const demoAccounts = [
  { role: 'PEDAGANG', status: 'VERIFIED', name: 'Bu Sri (Pedagang)', detail: 'Jelajahi layanan untuk pedagang' },
  { role: 'UPT', status: 'VERIFIED', name: 'Pak Hendra (UPT Pasar)', detail: 'Kelola informasi dan operasional pasar' },
  { role: 'PETUGAS', status: 'VERIFIED', name: 'Dina (Petugas Lapangan)', detail: 'Akses tugas dan layanan lapangan' },
  { role: 'PEDAGANG', status: 'PENDING', name: 'Calon pedagang', detail: 'Lihat simulasi status verifikasi' }
]

const signIn = (role, status, name, accountPassword = password.value) => {
  login({ role, status, nama: name, nik: nik.value, password: accountPassword || 'PasarKita!2026' })
  if (status === 'VERIFIED') {
    const stall = db.milik.find(item => item.pemilik && name.toLocaleLowerCase('id').includes(item.pemilik.toLocaleLowerCase('id')))
    toast(`Selamat datang, ${name}. Lapak Anda: ${stall?.kode || 'belum ditetapkan'}.`)
  }
  const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/'
  router.push(status === 'VERIFIED' ? redirect : '/status-verifikasi')
}
const submit = async () => {
  nikError.value = nik.value.trim() ? '' : 'NIK wajib diisi.'
  passwordError.value = password.value ? '' : 'Kata sandi wajib diisi.'
  if (nikError.value || passwordError.value || isLoading.value) return

  loginError.value = ''
  isLoading.value = true
  await new Promise((resolve) => setTimeout(resolve, 1100))
  isLoading.value = false
  loginError.value = true
}
const updateNik = (event) => {
  nik.value = event.target.value.replace(/\D/g, '').slice(0, 16)
  event.target.value = nik.value
  loginError.value = ''
  if (nik.value) nikError.value = ''
}
const updatePassword = () => {
  loginError.value = ''
  if (password.value) passwordError.value = ''
}
</script>

<template>
  <main class="login-screen">
    <header class="login-topbar">
      <RouterLink to="/" class="login-brand" aria-label="PasarKita, kembali ke beranda">
        <svg class="brand-symbol" viewBox="0 0 40 40" aria-hidden="true"><path d="M5 16.5 8.4 7h23.2l3.4 9.5v2.1a4.4 4.4 0 0 1-4.4 4.4 4.2 4.2 0 0 1-3.7-2.1 4.3 4.3 0 0 1-7.4 0 4.3 4.3 0 0 1-7.4 0 4.2 4.2 0 0 1-3.7 2.1A4.4 4.4 0 0 1 4 18.6v-2.1Z" fill="currentColor"/><path d="M8 23.5v10h24v-10a6 6 0 0 1-5.4-2.6 6.1 6.1 0 0 1-9.2 0 6.1 6.1 0 0 1-9.4 2.6Z" fill="currentColor" opacity=".72"/><path d="M16 27h8v6h-8z" fill="#f4d98d"/></svg>
        <span>Pasar<i>Kita</i></span>
      </RouterLink>
      <p>Ruang digital untuk pasar yang terus bergerak</p>
    </header>

    <section class="login-ticket" aria-label="Masuk ke PasarKita">
      <div class="market-side">
        <div class="market-copy">
          <h2>Pasar ramai,<br>makin mudah.</h2>
          <p>Temukan informasi, kelola usaha, dan dukung pasar dalam satu ruang bersama.</p>
        </div>
        <svg class="market-illustration" viewBox="0 0 460 300" role="img" aria-label="Ilustrasi kios dan aktivitas di pasar">
          <path d="M0 254h460v46H0z" fill="#285c3c"/><path d="M42 105h166v149H42z" fill="#f7f2df"/><path d="M31 103 57 40h138l26 63H31Z" fill="#f4d98d"/><path d="m56 40 33 63H48l9-63Zm70 0 4 63H89l-32-63Zm69 0 25 63h-61l-3-63Z" fill="#e5a95e"/><path d="M49 114h152v12H49z" fill="#d8a64d"/><path d="M61 139h53v49H61z" fill="#d8e7d0"/><path d="M129 139h63v105h-63z" fill="#416e4b"/><path d="M138 148h45v9h-45zM138 164h45v8h-45z" fill="#dce9d5"/><path d="M74 188h28v18H74z" fill="#e6a64e"/><path d="M67 206h42v25H67z" fill="#c9853e"/><path d="M75 202c0-12 8-19 13-19s13 7 13 19" fill="#8aa96c"/><path d="M248 154h171v100H248z" fill="#efe5c9"/><path d="m235 154 24-49h150l24 49H235Z" fill="#b94e3d"/><path d="m259 105 25 49h-48l23-49Zm75 0 8 49h-58l25-49Zm75 0 24 49h-47l-18-49Z" fill="#f0c875"/><path d="M258 167h55v42h-55z" fill="#dce9d5"/><path d="M324 167h81v11h-81zM324 185h81v8h-81z" fill="#6a816d"/><path d="M270 214h136v40H270z" fill="#6b8e57"/><path d="M279 220h26v15h-26zM313 220h26v15h-26zM347 220h26v15h-26zM381 220h17v15h-17z" fill="#f4d98d"/><circle cx="226" cy="211" r="15" fill="#d9a078"/><path d="M214 205c1-15 23-18 28-1l-5 2-7-8-8 9z" fill="#314d37"/><path d="M212 228h29l11 43h-50z" fill="#527b55"/><path d="m214 268-10 24h12l12-19 12 19h12l-9-24z" fill="#26372d"/><path d="m209 236-16 25 8 5 21-20m15-10 16 17-7 7-19-13" fill="none" stroke="#d9a078" stroke-width="8" stroke-linecap="round"/><path d="M22 254h416" stroke="#e5c77f" stroke-width="3" stroke-linecap="round" opacity=".55"/>
        </svg>
        <div class="market-side-footer"><span>INFORMASI</span><span>USAHA</span><span>KOMUNITAS</span></div>
      </div>

      <div class="ticket-perforation" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>

      <div class="login-side">
        <div class="login-form-heading">
          <h1>Masuk ke akun</h1>
          <p>Masuk ke akun PasarKita untuk melanjutkan.</p>
        </div>

        <form class="login-form" @submit.prevent="submit">
          <div class="login-field" :class="{ 'has-error': nikError }">
            <label for="login-nik">Nomor Induk Kependudukan</label>
            <div class="input-shell"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.7-1.4 1.6-2 2.5-2s1.8.6 2.5 2M14.5 10h3M14.5 14h3"/></svg><input id="login-nik" :value="nik" @input="updateNik" type="text" inputmode="numeric" autocomplete="username" placeholder="Masukkan 16 digit NIK" maxlength="16" :aria-invalid="!!nikError" aria-describedby="nik-note" :aria-errormessage="nikError ? 'nik-error' : undefined"></div>
            <small id="nik-note">{{ nik.length }}/16 digit · Gunakan NIK yang terdaftar pada akun Anda.</small>
            <small v-if="nikError" id="nik-error" class="field-error" role="alert">{{ nikError }}</small>
          </div>
          <div class="login-field" :class="{ 'has-error': passwordError }">
            <label for="login-password">Kata sandi</label>
            <div class="input-shell"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="10" width="15" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></svg><input id="login-password" v-model="password" @input="updatePassword" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" placeholder="Masukkan kata sandi" :aria-invalid="!!passwordError" :aria-describedby="passwordError ? 'password-error' : undefined"><button class="password-toggle" type="button" :aria-label="showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><svg v-if="!showPassword" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12s3.3-6 9.5-6 9.5 6 9.5 6-3.3 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/></svg><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.2 0 9.5 6 9.5 6a14.5 14.5 0 0 1-3.1 3.8M6.2 6.3C3.8 8 2.5 12 2.5 12s3.3 6 9.5 6c1.2 0 2.2-.2 3.2-.6"/></svg></button></div>
            <small v-if="passwordError" id="password-error" class="field-error">{{ passwordError }}</small>
          </div>

          <div class="form-links"><RouterLink to="/reset-password">Lupa kata sandi?</RouterLink></div>
          <div v-if="isLoading" class="login-progress" role="status" aria-label="Sedang memeriksa akun"><span></span></div>
          <div v-if="loginError" class="login-error" role="alert">
            <span class="login-error-icon" aria-hidden="true">!</span>
            <div>
              <strong>Login gagal</strong>
              <p>NIK atau kata sandi tidak valid, atau akun Anda belum terdaftar. Periksa kembali kredensial Anda atau gunakan <RouterLink to="/reset-password">Lupa Kata Sandi</RouterLink> jika diperlukan.</p>
            </div>
          </div>
          <button class="submit-button" type="submit" :disabled="isLoading" :aria-busy="isLoading"><span>{{ isLoading ? 'Memeriksa akun…' : 'Masuk ke akun' }}</span><svg v-if="!isLoading" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg><span v-else class="button-spinner" aria-hidden="true"></span></button>
        </form>

        <div class="join-prompt"><span>Belum punya akun?</span><RouterLink to="/daftar">Daftar sekarang <b aria-hidden="true">↗</b></RouterLink></div>

        <section class="demo-access" :class="{ open: demoOpen }" aria-label="Akses akun demo">
          <button class="demo-toggle" type="button" :aria-expanded="demoOpen" @click="demoOpen = !demoOpen"><span><i></i>Akses demo</span><small>{{ demoOpen ? 'Tutup pilihan' : 'Coba sebagai pengguna' }}</small><b aria-hidden="true">{{ demoOpen ? '−' : '+' }}</b></button>
          <div v-if="demoOpen" class="demo-options">
            <button v-for="account in demoAccounts" :key="account.name" type="button" @click="signIn(account.role, account.status, account.name)"><span><strong>{{ account.name }}</strong><small>{{ account.detail }}</small></span><b aria-hidden="true">→</b></button>
          </div>
        </section>
      </div>
    </section>
    <footer class="login-footer"><span>© 2026 PasarKita</span><span>Ruang bersama untuk pasar Indonesia</span><RouterLink to="/">Kembali ke beranda <b aria-hidden="true">↗</b></RouterLink></footer>
  </main>
</template>

<style scoped>
.login-screen { --login-ink:#203128; --login-muted:#718073; --login-green:#326c45; --login-line:#e4e9e1; --page-dot-pattern:var(--page-dot-pattern-light); min-height:100svh; display:flex; flex-direction:column; padding:0 clamp(18px,5vw,76px); background-color:#edf1e9; background-image:var(--page-dot-pattern); background-size:24px 24px; color:var(--login-ink); }
.login-topbar { display:flex; width:min(1120px,100%); align-items:center; justify-content:space-between; gap:16px; margin:0 auto; padding:24px 0 18px; }
.login-brand { display:inline-flex; align-items:center; gap:9px; color:#21362a; font:800 21px/1 var(--f-d); letter-spacing:-.055em; text-decoration:none; }
.login-brand i { color:#438251; font-style:normal; }
.brand-symbol { width:34px; height:34px; color:#3c744b; }
.login-topbar > p { color:#536457; font-size:13px; }
.login-ticket { position:relative; display:grid; grid-template-columns:minmax(0, .9fr) minmax(420px, 1.1fr); width:min(1120px,100%); min-height:650px; flex:1; align-self:center; overflow:hidden; margin:0 auto 18px; border-radius:18px; background:#fff; }
.market-side { position:relative; display:flex; flex-direction:column; overflow:hidden; padding:42px clamp(28px,4vw,54px) 23px; color:#f8f6ed; background:#315d3f; }
.market-copy { position:relative; z-index:1; margin-top:30px; }
.market-copy h2 { color:#fff; font-size:clamp(35px,4.5vw,52px); letter-spacing:-.055em; line-height:.99; }
.market-copy p { max-width:340px; margin-top:16px; color:#d7e1d4; font-size:14px; line-height:1.65; }
.market-illustration { position:absolute; right:0; bottom:67px; left:0; width:100%; height:auto; max-height:285px; }
.market-side-footer { position:relative; z-index:1; display:flex; align-items:center; gap:16px; margin-top:auto; color:#d8e5d6; font-size:12px; font-weight:650; }
.market-side-footer span + span::before { display:inline-block; width:3px; height:3px; margin:0 16px 2px 0; border-radius:50%; background:#d8b96b; content:""; }
.ticket-perforation { position:absolute; z-index:2; top:50%; left:calc(45% - 3px); display:flex; flex-direction:column; justify-content:space-between; width:6px; height:76%; transform:translateY(-50%); }
.ticket-perforation i { width:6px; height:6px; border-radius:50%; background:#e7ede4; }
.login-side { display:flex; flex-direction:column; justify-content:center; padding:42px clamp(32px,5vw,76px); }
.login-form-heading { display:grid; justify-items:start; }
.login-form-heading h1 { color:#26392c; font-size:30px; letter-spacing:-.045em; }
.login-form-heading p { margin-top:5px; color:#536457; font-size:13px; }
.login-form { display:grid; gap:16px; margin-top:25px; }
.login-field { display:grid; gap:7px; }
.login-field > label { color:#435446; font-size:13px; font-weight:700; }
.input-shell { display:flex; align-items:center; gap:10px; min-height:48px; border:1px solid #dce4d9; border-radius:8px; padding:0 12px; background:#fff; transition:border-color .18s,outline-color .18s; }
.input-shell:focus-within { border-color:#79a17b; outline:3px solid #e9f2e7; }
.input-shell > svg { width:18px; height:18px; flex:none; fill:none; stroke:#879689; stroke-width:1.5; stroke-linecap:round; stroke-linejoin:round; }
.input-shell input { width:100%; min-width:0; height:45px; border:0; outline:0; color:#304234; background:transparent; font-size:14px; }
.input-shell input::placeholder { color:#a4ada4; }
.login-field > small { color:#536457; font-size:12px; }
.login-field.has-error > label,.login-field .field-error { color:#b64035; }
.login-field.has-error .input-shell { border-color:#c85b50; }
.password-toggle { display:grid; width:32px; height:32px; flex:none; place-items:center; border:0; border-radius:6px; color:#758477; background:transparent; }
.password-toggle:hover { color:#315d3f; background:#f1f5ef; }
.password-toggle svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round; }
.form-links { display:flex; justify-content:flex-end; margin-top:-6px; }
.form-links a,.join-prompt a { color:#39734a; font-size:13px; font-weight:700; text-decoration:none; }
.form-links a:hover,.join-prompt a:hover { color:#244d30; text-decoration:underline; }
.submit-button { display:flex; min-height:48px; align-items:center; justify-content:center; gap:11px; border:0; border-radius:8px; color:#fff; background:#39734a; font-size:14px; font-weight:700; transition:background .18s,transform .18s; }
.submit-button:disabled { cursor:wait; background:#62866a; }
.login-progress { height:4px; overflow:hidden; border-radius:999px; background:#e6ece3; }
.login-progress span { display:block; width:100%; height:100%; border-radius:inherit; background:#39734a; transform:scaleX(0); transform-origin:left; animation:login-progress 1.1s ease-out forwards; }
.login-error { display:flex; align-items:flex-start; gap:10px; margin-top:-5px; border:1px solid #f0d1cc; border-radius:9px; padding:12px; color:#803b33; background:linear-gradient(135deg,#fff8f6,#fff1ee); font-size:12px; line-height:1.55; box-shadow:0 4px 12px rgb(136 57 45 / 5%); }
.login-error-icon { display:grid; width:20px; height:20px; flex:none; place-items:center; border-radius:50%; color:#fff; background:#bd584b; font-size:13px; font-weight:800; }
.login-error strong { display:block; margin-bottom:2px; color:#963d33; font-size:13px; }
.login-error p { margin:0; }
.login-error a { color:#963d33; font-weight:750; text-decoration:underline; text-underline-offset:2px; }
.button-spinner { width:15px; height:15px; border:2px solid #ffffff75; border-top-color:#fff; border-radius:50%; animation:login-spin .65s linear infinite; }
.submit-button:hover { transform:translateY(-1px); background:#285d3a; }
.submit-button:active { transform:translateY(0) scale(.99); }
.submit-button svg { width:17px; height:17px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
.join-prompt { display:flex; align-items:center; justify-content:center; gap:5px; margin-top:18px; color:#536457; font-size:13px; }
.join-prompt a b,.login-footer a b { margin-left:3px; font-size:12px; }
.demo-access { margin-top:23px; }
.demo-toggle { display:flex; width:100%; align-items:center; gap:8px; border:0; padding:12px 0 2px; color:#627164; background:transparent; text-align:left; }
.demo-toggle > span { display:flex; flex:1; align-items:center; gap:7px; font-size:13px; font-weight:700; }
.demo-toggle > span i { width:7px; height:7px; border-radius:50%; background:#739574; }
.demo-toggle > small { color:#536457; font-size:12px; }
.demo-toggle > b { display:grid; width:21px; height:21px; place-items:center; color:#4e6e51; font-size:17px; font-weight:500; }
.demo-toggle:hover > span { color:#315d3f; }
.demo-options { display:grid; gap:3px; margin-top:7px; animation:demo-in .18s var(--ease-out) both; }
.demo-options button { display:flex; align-items:center; justify-content:space-between; gap:10px; border:0; border-radius:6px; padding:8px; color:#47594a; background:#f6f8f5; text-align:left; transition:background .15s,transform .15s; }
.demo-options button:hover { transform:translateX(2px); background:#edf4eb; }
.demo-options button > span { display:grid; gap:2px; }
.demo-options strong { font-size:13px; }
.demo-options small { color:#536457; font-size:12px; }
.demo-options button > b { color:#628166; font-size:13px; }
.login-footer { display:flex; width:min(1120px,100%); align-items:center; justify-content:space-between; gap:12px; align-self:center; margin:0 auto; padding:0 0 18px; color:#536457; font-size:13px; }
.login-footer a { color:#49664c; font-weight:650; text-decoration:none; }
.login-footer a:hover { text-decoration:underline; }
@keyframes demo-in { from { opacity:0; transform:translateY(-4px); } to { opacity:1; transform:none; } }
@keyframes login-progress { to { transform:scaleX(1); } }
@keyframes login-spin { to { transform:rotate(360deg); } }
@media (max-width:850px) {
  .login-screen { padding-inline:22px; }
  .login-ticket { grid-template-columns:minmax(0,.82fr) minmax(390px,1.18fr); min-height:620px; }
  .market-side { padding:32px 28px 20px; }
  .market-copy { margin-top:28px; }
  .market-copy h2 { font-size:clamp(33px,4.4vw,38px); }
  .login-side { padding:34px 38px; }
  .ticket-perforation { left:calc(41% - 3px); }
  .market-side-footer { display:none; }
}
@media (max-width:680px) {
  .login-screen { min-height:100svh; padding:0 14px; }
  .login-topbar { padding:15px 2px 13px; }
  .login-topbar > p { display:none; }
  .login-brand { font-size:19px; }
  .brand-symbol { width:31px; height:31px; }
  .login-ticket { display:flex; min-height:0; flex:initial; flex-direction:column; border-radius:13px; margin-bottom:14px; }
  .market-side { min-height:206px; padding:19px 20px; }
  .market-copy { max-width:65%; margin-top:16px; }
  .market-copy h2 { font-size:clamp(27px,7vw,35px); }
  .market-copy p { max-width:275px; margin-top:8px; font-size:13px; line-height:1.45; }
  .market-illustration { right:0; bottom:1px; left:auto; width:43%; max-height:140px; }
  .market-side-footer { display:none; }
  .ticket-perforation { top:auto; right:0; bottom:calc(100% - 206px); left:0; flex-direction:row; width:100%; height:6px; transform:none; }
  .ticket-perforation i { background:#fff; }
  .login-side { padding:23px 21px 20px; }
  .login-form-heading h1 { font-size:25px; }
  .login-form-heading p { font-size:13px; }
  .login-form { gap:13px; margin-top:19px; }
  .input-shell,.input-shell input { min-height:46px; height:46px; }
  .login-footer { justify-content:center; flex-wrap:wrap; padding:0 0 max(12px,env(safe-area-inset-bottom)); font-size:13px; }
  .login-footer > span:nth-child(2) { display:none; }
}
@media (prefers-reduced-motion:reduce) { *,*::before,*::after { animation-duration:.01ms !important; transition-duration:.01ms !important; } }
</style>
