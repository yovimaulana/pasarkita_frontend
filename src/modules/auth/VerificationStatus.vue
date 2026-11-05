<script setup>
import { useAuth } from '@/composables/useAuth'
const { user, logout } = useAuth()
</script>
<template>
  <div class="awning"></div>
  <div class="wrap" style="max-width:560px;padding:40px 20px">
    <h1 style="font-size:2.4rem;margin-bottom:16px">Menunggu verifikasi</h1>
    <div class="card"><p><b>{{ user?.nama }}</b> · pengajuan terakhir 2 Nov 2026</p>
      <p class="hint" style="margin:10px 0">UPT Pasar memverifikasi maksimal 3 hari kerja. Jika lewat, datangi kantor UPT Pasar membawa KTP asli.</p>
      <span class="chip warn">Sedang ditinjau</span></div>
    <p style="margin-top:16px"><router-link class="btn ghost" to="/masuk" @click="logout">Keluar</router-link></p>
  </div>
</template>
