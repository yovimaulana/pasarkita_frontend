<script setup>import { useRoute } from 'vue-router'; const r = useRoute()</script>
<template><h1 style="font-size:2.4rem">{{ r.meta.title || 'Halaman' }}</h1>
  <p class="card hint" style="margin-top:16px">Halaman ini sudah punya rute dan hak akses sesuai peran. Isinya menyusul pada iterasi berikutnya.</p></template>
