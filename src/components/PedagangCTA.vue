<script setup>
import { ref } from 'vue'

const dismissed = ref(sessionStorage.getItem('pk-merchant-cta-dismissed') === '1')
const dismiss = () => {
  dismissed.value = true
  sessionStorage.setItem('pk-merchant-cta-dismissed', '1')
}
</script>

<template>
  <aside v-if="!dismissed" class="merchant-cta" aria-label="Akses pedagang">
    <button class="merchant-cta-dismiss" type="button" aria-label="Tutup ajakan masuk" @click="dismiss">×</button>
    <div>
      <h2>Punya lapak di Pasar Kita?</h2>
      <p>Masuk untuk bayar retribusi, cek status lapak, dan lapor kerusakan.</p>
    </div>
    <div class="merchant-cta-actions">
      <RouterLink class="btn merchant-cta-login" to="/masuk">Masuk sekarang</RouterLink>
      <RouterLink class="merchant-cta-register" to="/daftar">Daftar baru</RouterLink>
    </div>
  </aside>
</template>

<style scoped>
.merchant-cta { position:relative; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:18px 30px; align-items:center; margin:34px 0 20px; padding:25px 28px; border-radius:14px; background:#285d3d; color:#fff; }
.merchant-cta h2 { color:#fff; font:700 clamp(21px,3vw,30px)/1.12 var(--f-d); }
.merchant-cta p { max-width:52ch; margin-top:7px; color:#dcebdd; font-size:14px; }
.merchant-cta-actions { display:flex; align-items:center; gap:16px; }
.merchant-cta-login { min-width:170px; border-color:#f4d98d; background:#f4d98d; color:#26372d; }
.merchant-cta-login:hover { border-color:#fff; background:#fff; color:#26372d; }
.merchant-cta-register { color:#fff; font-size:13px; font-weight:700; text-decoration:underline; text-underline-offset:4px; white-space:nowrap; }
.merchant-cta-dismiss { position:absolute; top:10px; right:12px; width:30px; height:30px; border:0; background:none; color:#dcebdd; font-size:22px; }
@media (max-width:720px) {
  .merchant-cta { grid-template-columns:1fr; gap:15px; padding:22px 18px; }
  .merchant-cta-actions { display:grid; gap:10px; }
  .merchant-cta-login { width:100%; min-height:48px; }
  .merchant-cta-register { justify-self:center; }
}
</style>
