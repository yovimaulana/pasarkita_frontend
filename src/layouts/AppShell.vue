<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NAV, PRIMARY_NAV } from '@/router/nav'
import { useAuth } from '@/composables/useAuth'
const { user, logout } = useAuth(), router = useRouter(), route = useRoute()
const menuOpen = ref(false)
const items = computed(() => {
  const links = NAV.filter(n => n.roles.includes('*') || (user.value?.status === 'VERIFIED' && n.roles.includes(user.value.role)))
  if (user.value?.status === 'PENDING') {
    links.push({ to: '/status-verifikasi', label: 'Akun', roles: ['PENDING'], pending: true })
  }
  return links
})
const groups = computed(() => {
  const grouped = new Map()
  for (const item of items.value) {
    const section = item.pending || item.to === '/akun' ? 'Akun'
      : item.roles.includes('*') ? 'Jelajahi'
      : ['/menunggu-pembayaran', '/riwayat-pembayaran'].includes(item.to) ? 'Retribusi'
        : ['/komoditas', '/harga-harian', '/riwayat-harga', '/pengumuman'].includes(item.to) ? 'Informasi pasar'
          : ['/dashboard-kerusakan', '/clustering-tiket', '/lapor-kerusakan', '/tiket-saya'].includes(item.to) ? 'Fasilitas pasar'
            : ['/pengajuan-lapak', '/riwayat-pengajuan', '/perpanjangan', '/riwayat-perpanjangan', '/pembayaran', '/profil-usaha'].includes(item.to) ? 'Usaha saya'
              : 'Pengelolaan pasar'
    if (!grouped.has(section)) grouped.set(section, [])
    grouped.get(section).push(item)
  }
  return [...grouped].map(([label, links]) => ({ label, links }))
})
const primaryItems = computed(() => PRIMARY_NAV[user.value?.role] || [])
const showBottomNav = computed(() => user.value?.status === 'VERIFIED' && primaryItems.value.length > 0)
const isPrimaryActive = item => item.paths.includes(route.path)
const pageTitle = computed(() => route.meta.title || 'Beranda')
const out = () => { logout(); router.push('/masuk') }
watch(() => route.fullPath, () => { menuOpen.value = false })
</script>
<template>
  <div class="shell">
    <header class="mobile-bar">
      <router-link to="/" class="logo">Pasar<i>Kita</i></router-link>
      <span class="mobile-page-title">{{ pageTitle }}</span>
      <button class="menu-toggle" type="button" :aria-expanded="menuOpen" aria-controls="mobile-menu" :aria-label="menuOpen ? 'Tutup menu' : 'Buka menu'" @click="menuOpen = !menuOpen">
        <span></span><span></span>
      </button>
    </header>
    <nav class="side" aria-label="Menu utama">
      <router-link to="/" class="logo"><span class="brand-mark" aria-hidden="true">P</span><span>Pasar<i>Kita</i><small>RUANG PASAR ANDA</small></span></router-link>
      <div class="nav-groups">
        <section v-for="group in groups" :key="group.label" class="nav-group">
          <h2 class="nav-group-title">{{ group.label }}</h2>
          <router-link v-for="n in group.links" :key="n.to" :to="n.to" class="nav-link">
            <span class="nav-dot" aria-hidden="true"></span>
            <span v-if="n.pending" class="nav-link-copy"><span>{{ n.label }}</span><small>Menunggu verifikasi UPT</small></span>
            <span v-else>{{ n.label }}</span>
          </router-link>
        </section>
      </div>
      <div class="account-card">
        <template v-if="user">
          <span class="account-avatar" aria-hidden="true">{{ user.nama?.charAt(0) || 'P' }}</span>
          <span class="account-copy"><b>{{ user.nama }}</b><small>{{ user.role }}</small></span>
          <button class="logout-button" type="button" @click="out">Keluar</button>
        </template>
        <router-link v-else to="/masuk" class="btn alt account-signin">Masuk ke akun</router-link>
      </div>
    </nav>
    <Transition name="menu-fade">
      <div v-if="menuOpen" class="mobile-menu-backdrop" @click.self="menuOpen = false">
        <nav id="mobile-menu" class="mobile-menu" aria-label="Navigasi utama">
          <div class="mobile-menu-heading"><span>Menu utama</span><button type="button" class="menu-close" aria-label="Tutup menu" @click="menuOpen = false">×</button></div>
          <section v-for="group in groups" :key="group.label" class="nav-group">
            <h2 class="nav-group-title">{{ group.label }}</h2>
            <router-link v-for="n in group.links" :key="n.to" :to="n.to" class="nav-link">
              <span class="nav-dot" aria-hidden="true"></span>
              <span v-if="n.pending" class="nav-link-copy"><span>{{ n.label }}</span><small>Menunggu verifikasi UPT</small></span>
              <span v-else>{{ n.label }}</span>
            </router-link>
          </section>
          <div v-if="user" class="mobile-account"><b>{{ user.nama }}</b><span>{{ user.role }}</span><button class="logout-button" type="button" @click="out">Keluar dari akun</button></div>
          <router-link v-else to="/masuk" class="btn alt account-signin">Masuk ke akun</router-link>
        </nav>
      </div>
    </Transition>
    <nav v-if="showBottomNav" class="bottom-nav" aria-label="Navigasi utama">
      <router-link
        v-for="item in primaryItems"
        :key="item.to"
        :to="item.to"
        class="bottom-nav-link"
        :class="{ active: isPrimaryActive(item) }"
        :aria-current="isPrimaryActive(item) ? 'page' : undefined"
      >
        <span class="bottom-nav-mark" aria-hidden="true"></span>
        <span>{{ item.label }}</span>
      </router-link>
    </nav>
    <main class="main"><router-view /></main>
  </div>
</template>
