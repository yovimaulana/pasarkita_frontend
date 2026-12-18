<script setup>
import { computed, onMounted, ref } from 'vue'
import { api, KOMODITAS, rupiah } from '@/services/mock'
import { db } from '@/services/store'
import { sanitizeAnnouncementHtml } from '@/services/announcementContent'
import PedagangCTA from '@/components/PedagangCTA.vue'

const harga = ref([])
const info = ref([])
const query = ref('')
const priceQuery = ref('')
const selectedCategory = ref('Semua')
const categories = ['Semua', ...Object.keys(KOMODITAS)]
const quickCategories = [
  { label: 'Sayur', category: 'Sayur & Mayur', icon: 'vegetable' },
  { label: 'Buah', category: 'Buah', icon: 'fruit' },
  { label: 'Daging', category: 'Daging & Telur', icon: 'protein' },
  { label: 'Ikan', category: 'Ikan & Hasil Laut', icon: 'fish' },
  { label: 'Sembako', category: 'Beras & Sembako', icon: 'grain' },
  { label: 'Bumbu', category: 'Cabai & Bawang', icon: 'spice' }
]
const marketStats = computed(() => [
  { value: db.lapak.length.toLocaleString('id-ID'), label: 'lapak' },
  { value: new Set(db.lapak.map(stall => stall.nama).filter(Boolean)).size.toLocaleString('id-ID'), label: 'pedagang' },
  { value: db.komoditas.length.toLocaleString('id-ID'), label: 'jenis komoditas' }
])
const commodityIcon = name => {
  const category = Object.entries(KOMODITAS).find(([, products]) => products.includes(name))?.[0]
  return ({
    'Beras & Sembako': 'grain',
    'Cabai & Bawang': 'spice',
    'Daging & Telur': 'protein',
    'Sayur & Mayur': 'vegetable',
    'Ikan & Hasil Laut': 'fish',
    'Biji-bijian': 'grain',
    Buah: 'fruit',
    Pakaian: 'textile'
  })[category] || 'grain'
}
onMounted(async () => {
  harga.value = await api.harga()
  info.value = db.pengumuman.filter(item => item.aktif && isAnnouncementVisible(item))
})
const isAnnouncementVisible = item => {
  if (item.selaluTampil) return true
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const start = item.tanggalMulai || item.tanggalBerlaku
  const end = item.tanggalBerakhir
  const startsAt = start ? new Date(`${start}T00:00:00`) : null
  const endsAt = end ? new Date(`${end}T23:59:59`) : null
  return (!startsAt || today >= startsAt) && (!endsAt || today <= endsAt)
}
const latestPrices = computed(() => {
  const keyword = priceQuery.value.trim().toLocaleLowerCase('id-ID')
  return harga.value.filter(item => {
    const category = Object.entries(KOMODITAS).find(([, products]) => products.includes(item.nama))?.[0]
    return (selectedCategory.value === 'Semua' || category === selectedCategory.value)
      && (!keyword || item.nama.toLocaleLowerCase('id-ID').includes(keyword))
  }).slice(0, 8)
})
const spark = values => {
  const min = Math.min(...values)
  const max = Math.max(...values)
  return values.map((value, index) => `${index * 10},${18 - ((value - min) / (max - min || 1)) * 15}`).join(' ')
}
const submitSearch = () => {
  const term = query.value.trim()
  window.location.assign(term ? `/pencarian?q=${encodeURIComponent(term)}` : '/pencarian')
}
</script>

<template>
  <main class="market-home">
    <svg class="home-icon-library" aria-hidden="true" focusable="false">
      <symbol id="market-icon-vegetable" viewBox="0 0 48 48">
        <path d="M24 42C8 37 6 22 17 13c4-3 8-4 12-4 1 11-2 24-5 33Z" fill="#278653"/>
        <path d="M23 39c0-11 5-20 15-26 3 12-3 23-15 26Z" fill="#76ad62"/>
        <path d="M23 39 15 22m8 13 9-13" fill="none" stroke="#f0f3db" stroke-linecap="round" stroke-width="2"/>
      </symbol>
      <symbol id="market-icon-fruit" viewBox="0 0 48 48">
        <circle cx="24" cy="27" r="15" fill="#e8920c"/>
        <path d="M24 12c1-7 7-9 12-7-1 6-5 9-12 9" fill="#278653"/>
        <path d="M24 13c-2-4-5-6-9-6" fill="none" stroke="#39744f" stroke-linecap="round" stroke-width="2"/>
        <path d="M15 27c3-4 6-5 9-4" fill="none" stroke="#f7be4a" stroke-linecap="round" stroke-width="2"/>
      </symbol>
      <symbol id="market-icon-protein" viewBox="0 0 48 48">
        <path d="M14 34c-4-4-3-10 2-15l8-8c5-5 11-5 15-1s4 10-1 15l-8 8c-5 5-12 5-16 1Z" fill="#cf755c"/>
        <path d="M13 32 8 37m5-3 3 5m-8-7-3 3" fill="none" stroke="#f3d9bd" stroke-linecap="round" stroke-width="3"/>
        <circle cx="28" cy="22" r="4" fill="#f3d9bd"/>
      </symbol>
      <symbol id="market-icon-fish" viewBox="0 0 48 48">
        <path d="M7 24c8-11 22-13 31-4l5-5v18l-5-5C29 37 15 35 7 24Z" fill="#628fa0"/>
        <path d="M16 20c4-4 10-5 15-3-4 1-7 4-8 8-2 0-5-2-7-5Z" fill="#a9c5bd"/>
        <circle cx="16" cy="23" r="1.7" fill="#fff"/>
        <circle cx="16" cy="23" r=".7" fill="#26372d"/>
      </symbol>
      <symbol id="market-icon-grain" viewBox="0 0 48 48">
        <path d="M23 42V10m1 18L13 16m11 7 11-11m-12 2-8-8m9 27 10-10" fill="none" stroke="#98712c" stroke-linecap="round" stroke-width="2"/>
        <ellipse cx="12" cy="15" rx="3" ry="5" transform="rotate(-35 12 15)" fill="#e7bc58"/>
        <ellipse cx="35" cy="12" rx="3" ry="5" transform="rotate(35 35 12)" fill="#e7bc58"/>
        <ellipse cx="15" cy="5" rx="3" ry="5" transform="rotate(-35 15 5)" fill="#e7bc58"/>
        <ellipse cx="33" cy="25" rx="3" ry="5" transform="rotate(35 33 25)" fill="#e7bc58"/>
      </symbol>
      <symbol id="market-icon-spice" viewBox="0 0 48 48">
        <path d="M9 29c4-10 14-15 28-14-2 11-9 21-20 22-5 0-9-3-8-8Z" fill="#c94f3c"/>
        <path d="M35 15c2-5 5-7 9-7-1 5-4 8-9 9" fill="#39744f"/>
        <path d="M14 30c5 1 11-3 16-9" fill="none" stroke="#f28a66" stroke-linecap="round" stroke-width="2"/>
      </symbol>
      <symbol id="market-icon-textile" viewBox="0 0 48 48">
        <path d="m16 9 8 4 8-4 9 7-5 7-4-3v20H16V20l-4 3-5-7 9-7Z" fill="#7c8fa8"/>
        <path d="M20 14c1 4 7 4 8 0" fill="none" stroke="#dce4ec" stroke-linecap="round" stroke-width="2"/>
      </symbol>
    </svg>
    <div class="home-awning"><span></span></div>

    <section class="market-status" aria-label="Status pasar">
      <span class="status-open"><i></i>Pasar buka</span>
      <strong>05.00–13.00</strong>
      <span>Hari ini, Pasar Kita</span>
    </section>

    <nav class="public-quick-nav" aria-label="Akses cepat">
      <a href="#harga">Harga hari ini</a>
      <router-link to="/peta">Peta lapak</router-link>
      <a href="#pengumuman">Pengumuman</a>
    </nav>

    <section class="home-hero">
      <div class="hero-copy">
        <h1>Yang <span class="fresh-word">segar</span><br><span class="market-tagline">dimulai dari <span class="market-name">pasar kita</span></span></h1>
        <p class="hero-description">Temukan pedagang dan barang pilihan, pantau harga harian, serta ikuti kabar terbaru dari pasar.</p>
        <form class="hero-search" role="search" @submit.prevent="submitSearch">
          <span class="search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"></circle><path d="m15.5 15.5 4.2 4.2"></path></svg></span>
          <input v-model="query" type="search" placeholder="Cari pedagang atau komoditas" aria-label="Cari pedagang atau komoditas">
          <button type="submit">Cari <span aria-hidden="true">→</span></button>
        </form>
        <nav class="category-quicklinks" aria-label="Cari berdasarkan kategori">
          <router-link v-for="category in quickCategories" :key="category.label" :to="{ path: '/pencarian', query: { kom: category.category } }">
            <span class="category-chip-icon" :class="`is-${category.icon}`" aria-hidden="true">
              <svg viewBox="0 0 48 48"><use :href="`#market-icon-${category.icon}`"></use></svg>
            </span>
            {{ category.label }}
          </router-link>
        </nav>
        <div class="hero-shortcuts">
          <span>Jelajahi pasar:</span>
          <router-link to="/peta">Peta lapak <span aria-hidden="true">↗</span></router-link>
          <router-link to="/pencarian">Daftar pedagang <span aria-hidden="true">↗</span></router-link>
        </div>
      </div>

      <aside class="market-board" aria-label="Ringkasan harga hari ini">
        <div class="board-topline"><span class="board-date"><i></i> Pantau pasar</span><span class="board-date-text">Harga harian</span></div>
        <div class="board-title"><div><p>Catatan pasar</p><h2>Harga pilihan</h2></div><span class="market-stamp" aria-hidden="true">
          <svg viewBox="0 0 132 76"><use href="#market-icon-vegetable" x="0" y="19" width="48" height="48"></use><use href="#market-icon-fruit" x="39" y="3" width="52" height="52"></use><use href="#market-icon-fish" x="82" y="20" width="48" height="48"></use></svg>
        </span></div>
        <p class="board-caption">Pergerakan beberapa komoditas hari ini</p>
        <div v-if="harga.length" class="featured-prices">
          <div v-for="item in harga.slice(0, 4)" :key="item.nama" class="featured-price">
            <div class="price-name"><span class="produce-mark" :class="{ warm: item.delta > 0 }"></span><span>{{ item.nama }}</span></div>
            <div class="price-figure"><b>{{ rupiah(item.harga) }}</b><span :class="item.delta > 0 ? 'trend-up' : 'trend-down'">{{ item.delta > 0 ? '↗' : '↘' }} {{ rupiah(Math.abs(item.delta)) }}</span></div>
            <svg class="mini-trend" viewBox="0 0 60 20" role="img" :aria-label="`Tren ${item.nama}`"><polyline :points="spark(item.trend)" fill="none" :class="item.delta > 0 ? 'rising' : 'falling'"></polyline></svg>
          </div>
        </div>
        <div v-else class="board-loading">Memuat harga pasar…</div>
        <router-link class="board-link" to="/pencarian">Cari kebutuhan di pasar <span aria-hidden="true">→</span></router-link>
      </aside>
    </section>

    <section class="market-stats-band" aria-labelledby="market-stats-heading">
      <h2 id="market-stats-heading">Ringkasan pasar</h2>
      <div v-for="stat in marketStats" :key="stat.label" class="market-stat">
        <strong>{{ stat.value }}</strong>
        <span>{{ stat.label }}</span>
      </div>
    </section>

    <section id="harga" class="price-section" aria-labelledby="price-heading">
      <header class="section-heading">
        <div><h2 id="price-heading">Harga bahan pilihan</h2><p class="section-note">Lihat harga yang tercatat untuk komoditas pasar.</p></div>
        <label class="price-search"><span aria-hidden="true">⌕</span><input v-model="priceQuery" type="search" placeholder="Cari komoditas" aria-label="Cari komoditas"></label>
      </header>
      <div class="category-strip" role="tablist" aria-label="Filter kategori komoditas">
        <button v-for="category in categories" :key="category" type="button" :class="{ chosen: selectedCategory === category }" @click="selectedCategory = category">{{ category }}</button>
      </div>
      <div class="price-grid">
        <article v-for="(item, index) in latestPrices" :key="item.nama" class="price-card" :style="{ '--card-index': index }">
          <div class="price-card-title">
            <span class="commodity-art" :class="`is-${commodityIcon(item.nama)}`" aria-hidden="true">
              <svg viewBox="0 0 48 48"><use :href="`#market-icon-${commodityIcon(item.nama)}`"></use></svg>
            </span>
            <p>{{ item.nama }}</p>
          </div>
          <strong>{{ rupiah(item.harga) }}</strong>
          <div class="price-card-foot"><span>per satuan · 2 Nov 2026</span><span :class="item.delta > 0 ? 'trend-up' : 'trend-down'">{{ item.delta > 0 ? 'Naik' : 'Turun' }} {{ rupiah(Math.abs(item.delta)) }}</span></div>
        </article>
        <p v-if="!latestPrices.length" class="price-empty">Belum ada komoditas yang cocok. Coba kategori atau kata kunci lain.</p>
      </div>
      <p class="price-disclaimer">Harga dapat berubah mengikuti kondisi pasar. Gunakan sebagai panduan sebelum berbelanja.</p>
    </section>

    <PedagangCTA />

    <section id="pengumuman" class="notice-section" aria-labelledby="notice-heading">
      <div class="notice-heading">
        <div><h2 id="notice-heading">Kabar dari pasar</h2><p class="section-note">Informasi operasional, layanan, dan kegiatan terbaru.</p></div>
        <span class="notice-count">{{ info.length }} <small>informasi</small></span>
      </div>
      <div v-if="info.length" class="notice-grid">
        <article v-for="(announcement, index) in info.slice(0, 2)" :key="announcement.id" class="notice-card" :class="{ featured: index === 0 }">
          <div class="notice-meta"><span class="notice-category"><i></i>{{ announcement.tag || 'Umum' }}</span><time>{{ announcement.tgl }}</time></div>
          <h3>{{ announcement.judul }}</h3>
          <div class="notice-content" v-html="sanitizeAnnouncementHtml(announcement.isi)"></div>
        </article>
      </div>
      <div v-else class="notice-empty"><div><strong>Belum ada pengumuman baru</strong><p>Informasi pasar akan ditampilkan di sini saat tersedia.</p></div></div>
    </section>

    <footer class="home-footer"><span>Pasar kita, tumbuh bersama.</span><div><router-link to="/peta">Lihat peta pasar <span aria-hidden="true">↗</span></router-link><router-link to="/pencarian">Temukan lapak <span aria-hidden="true">↗</span></router-link></div></footer>
  </main>
</template>

<style scoped>
.market-home {
  --home-ink:#26372d; --home-muted:#778379; --home-line:#e0e6dc;
  --home-amber-ink:#805100; --home-market-accent:#39744f; --home-organic:#d3f0e0; --home-band:#285d3d;
  --home-band-ink:#fff; --home-band-muted:#dcebdd;
  --icon-vegetable-bg:#e1f1e3; --icon-fruit-bg:#fbedd2; --icon-protein-bg:#f5e2dc;
  --icon-fish-bg:#dfedf0; --icon-grain-bg:#f3ecd5; --icon-spice-bg:#f8e2dc;
  --icon-textile-bg:#e3e9f0;
  color:var(--home-ink);
  background-image:var(--page-dot-pattern);
  background-size:24px 24px;
}
.home-icon-library { position:absolute; width:0; height:0; overflow:hidden; pointer-events:none; }
.market-status { display:flex; align-items:center; gap:10px; margin:-18px 0 18px; color:#526354; font-size:13px; }
.market-status strong { color:#2d4d35; font-size:14px; }
.status-open { display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:999px; color:var(--home-amber-ink); background:rgba(232,146,12,.13); font-weight:700; }
.status-open i { width:7px; height:7px; border-radius:50%; background:var(--select); }
.public-quick-nav { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:30px; }
.public-quick-nav a { padding:9px 13px; border:0; border-radius:9px; color:#3e6345; background:#eaf1e7; font-size:13px; font-weight:650; text-decoration:none; }
.public-quick-nav a:hover { border-color:#a9c5a6; background:#f0f6ef; }
.merchant-cta { position:relative; display:grid; grid-template-columns:minmax(0,1fr) auto; gap:18px 30px; align-items:center; margin:34px 0 20px; padding:25px 28px; border-radius:14px; background:#285d3d; color:#fff; }
.merchant-cta h2 { color:#fff; font-size:clamp(21px,3vw,30px); }
.merchant-cta p { max-width:52ch; margin-top:7px; color:#dcebdd; font-size:14px; }
.merchant-cta-actions { display:flex; align-items:center; gap:16px; }
.merchant-cta-login { min-width:170px; border-color:#f4d98d; background:#f4d98d; color:#26372d; }
.merchant-cta-login:hover { border-color:#fff; background:#fff; color:#26372d; }
.merchant-cta-register { color:#fff; font-size:13px; font-weight:700; text-decoration:underline; text-underline-offset:4px; white-space:nowrap; }
.merchant-cta-dismiss { position:absolute; top:10px; right:12px; width:30px; height:30px; border:0; background:none; color:#dcebdd; font-size:22px; }
.home-awning { height:5px; margin:-35px calc(-1 * clamp(24px,4vw,58px)) 42px; background:#e8ece2; }
.home-awning span { display:block; width:31%; height:100%; background:#39744f; }
.home-hero { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(360px,.75fr); align-items:center; gap:clamp(35px,7vw,105px); padding:5px 0 68px; }
.hero-copy h1 { max-width:13ch; margin:0; font-size:clamp(3.7rem,5.4vw,5rem); line-height:.98; letter-spacing:-.075em; }
.fresh-word { position:relative; display:inline-block; white-space:nowrap; }
.fresh-word::after { position:absolute; right:0; bottom:-.05em; left:0; height:.065em; min-height:4px; border-radius:50%; background:var(--select); content:""; transform:rotate(-1.6deg) skewX(-16deg); }
.market-tagline { display:inline-block; font-size:.6em; letter-spacing:-.055em; line-height:1.15; white-space:nowrap; }
.market-name { color:var(--home-market-accent); }
.hero-description { max-width:49ch; margin:22px 0 25px; color:#68766b; font-size:16px; line-height:1.65; }
.hero-search { display:flex; align-items:center; gap:11px; max-width:610px; min-height:58px; padding:6px 7px 6px 17px; border:0; border-radius:9px; background:#fff; }
.hero-search:focus-within { outline:3px solid var(--focus); outline-offset:3px; }
.search-icon { display:grid; place-items:center; color:#738175; }
.search-icon svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; }
.hero-search input { width:100%; min-width:0; border:0; outline:0; color:var(--home-ink); background:transparent; font-size:14px; }
.hero-search input::placeholder { color:#98a198; }
.hero-search button { display:flex; align-items:center; gap:17px; flex:none; min-height:44px; border:0; border-radius:6px; padding:0 16px; color:#fff; background:#39744f; font-size:13px; font-weight:700; transition:background .16s, transform .16s; }
.hero-search button:hover { transform:translateY(-1px); background:var(--select); color:#26372d; }
.hero-search button span { font-size:18px; }
.category-quicklinks { display:flex; flex-wrap:wrap; gap:7px; max-width:610px; margin-top:14px; }
.category-quicklinks a { display:inline-flex; align-items:center; gap:7px; min-height:36px; padding:4px 10px 4px 5px; border:0; border-radius:999px; color:#405444; background:#fff; font-size:13px; font-weight:650; text-decoration:none; transition:background .16s,transform .16s; }
.category-quicklinks a:hover { transform:translateY(-1px); background:#f5f8f2; }
.category-chip-icon { display:grid; width:26px; height:26px; flex:none; place-items:center; border-radius:50%; }
.category-chip-icon svg { width:20px; height:20px; }
.is-vegetable { background:var(--icon-vegetable-bg); }
.is-fruit { background:var(--icon-fruit-bg); }
.is-protein { background:var(--icon-protein-bg); }
.is-fish { background:var(--icon-fish-bg); }
.is-grain { background:var(--icon-grain-bg); }
.is-spice { background:var(--icon-spice-bg); }
.is-textile { background:var(--icon-textile-bg); }
.hero-shortcuts { display:flex; flex-wrap:wrap; align-items:center; gap:15px; margin-top:14px; color:#526354; font-size:13px; }
.hero-shortcuts a { color:#4f7053; font-weight:650; text-decoration:none; }
.hero-shortcuts a span { margin-left:3px; font-size:14px; }
.hero-shortcuts a:hover { text-decoration:underline; text-underline-offset:3px; }
.market-board { position:relative; overflow:hidden; padding:24px 26px 18px; border:0; border-radius:12px; background:#eef3e9; }
.board-topline { display:flex; align-items:center; justify-content:space-between; padding-bottom:14px; }
.board-date { display:flex; align-items:center; gap:7px; color:#3d6344; font-size:13px; font-weight:800; }
.board-date i { width:6px; height:6px; border-radius:50%; background:#548454; }
.board-date-text { color:#526354; font-size:13px; font-weight:700; }
.board-title { display:flex; align-items:center; justify-content:space-between; margin-top:19px; }
.board-title p { margin:0 0 4px; color:#526354; font-size:13px; }
.board-title h2 { margin:0; font-size:24px; letter-spacing:-.045em; }
.market-stamp { display:grid; width:82px; height:64px; flex:none; place-items:center; }
.market-stamp svg { display:block; width:100%; height:100%; overflow:visible; }
.board-caption { margin:7px 0 10px; color:#526354; font-size:13px; }
.featured-price { display:grid; grid-template-columns:minmax(0,1fr) auto 52px; align-items:center; gap:9px; min-height:52px; }
.price-name { display:flex; align-items:center; gap:8px; min-width:0; color:#405444; font-size:13px; }
.price-name > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.produce-mark { width:7px; height:7px; flex:none; border-radius:2px 5px 2px 5px; background:#5e8a5b; transform:rotate(-25deg); }
.produce-mark.warm { background:#b96e4e; }
.price-figure { display:grid; justify-items:end; gap:2px; }
.price-figure b { color:#2f4433; font-size:13px; font-variant-numeric:tabular-nums; }
.price-figure > span { font-size:13px; font-variant-numeric:tabular-nums; }
.trend-up,.trend-down { font-size:13px; font-weight:700; white-space:nowrap; }
.trend-up { color:#a4523f; }
.trend-down { color:#4c7a52; }
.mini-trend { width:52px; height:20px; overflow:visible; }
.mini-trend polyline { stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
.mini-trend .rising { stroke:#b66a52; }
.mini-trend .falling { stroke:#57835b; }
.board-link { display:flex; justify-content:space-between; align-items:center; margin-top:12px; padding-top:12px; color:#3e6345; font-size:13px; font-weight:700; text-decoration:none; }
.board-link:hover { color:#285d3d; }
.board-link span { font-size:17px; }
.board-loading { padding:36px 0; color:#829083; font-size:13px; }
.market-stats-band { display:grid; grid-template-columns:minmax(0,1.3fr) repeat(3,minmax(0,1fr)); align-items:center; gap:18px; margin:0 0 40px; padding:20px 25px; border-radius:10px; color:var(--home-band-ink); background:var(--home-band); }
.market-stats-band h2 { max-width:12ch; color:var(--home-band-ink); font-size:clamp(18px,2vw,24px); line-height:1.15; letter-spacing:-.04em; }
.market-stat { display:grid; gap:1px; }
.market-stat strong { color:var(--select); font:750 clamp(25px,3vw,34px)/1 var(--f-d); font-variant-numeric:tabular-nums; letter-spacing:-.05em; }
.market-stat span { color:var(--home-band-muted); font-size:13px; }
.price-section { position:relative; isolation:isolate; padding:34px 0 39px; }
.price-section::before { position:absolute; z-index:-1; top:54px; right:4%; width:150px; height:120px; border-radius:58% 42% 63% 37% / 43% 58% 42% 57%; background:var(--home-organic); content:""; opacity:.65; transform:rotate(12deg); }
.section-heading,.notice-heading { display:flex; justify-content:space-between; align-items:flex-end; gap:22px; }
.section-heading h2,.notice-heading h2 { font-size:clamp(24px,3vw,34px); letter-spacing:-.05em; }
.section-note { margin-top:7px; color:var(--home-muted); font-size:13px; }
.price-search { display:flex; align-items:center; gap:7px; width:210px; min-height:40px; padding:0 10px; border-radius:8px; color:#526354; background:#eef3e9; }
.price-search:focus-within { outline:3px solid var(--focus); outline-offset:3px; }
.price-search > span { font-size:23px; }
.price-search input { width:100%; min-width:0; border:0; outline:0; padding:9px 0; background:transparent; font-size:13px; }
.category-strip { display:flex; gap:7px; overflow-x:auto; margin:22px 0 14px; padding-bottom:3px; scrollbar-width:thin; }
.category-strip button { flex:none; border:0; border-radius:99px; padding:8px 13px; color:#526354; background:#eef3e9; font-size:13px; transition:background .15s,color .15s; }
.category-strip button:hover,.category-strip button.chosen { color:#214c30; background:var(--kosong-bg); }
.price-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; }
.price-card { position:relative; min-width:0; padding:18px 17px 15px; border:0; border-radius:8px; background:#fafbf8; transition:background .16s; animation:price-arrive .35s both; animation-delay:calc(var(--card-index) * 22ms); }
.price-card:hover { background:#f0f5ed; }
.price-card-title { display:flex; min-height:44px; align-items:center; gap:9px; margin-bottom:10px; }
.commodity-art { display:grid; width:40px; height:40px; flex:none; place-items:center; border-radius:50%; }
.commodity-art svg { width:29px; height:29px; }
.price-card-title p { overflow:hidden; margin:0; color:#405444; font-size:13px; font-weight:650; text-overflow:ellipsis; white-space:nowrap; }
.price-card > strong { color:#263a2b; font:700 22px/1.1 var(--f-d); font-variant-numeric:tabular-nums; letter-spacing:-.035em; }
.price-card-foot { display:flex; align-items:center; justify-content:space-between; gap:7px; margin-top:13px; padding-top:9px; }
.price-card-foot > span:first-child { color:#526354; font-size:13px; }
.price-disclaimer { margin-top:11px; color:#526354; font-size:13px; }
.price-empty { grid-column:1/-1; padding:24px; color:#7c887e; font-size:13px; }
.notice-section { padding:42px 0 37px; }
.notice-count { display:flex; align-items:baseline; gap:7px; padding-bottom:3px; color:#416849; font:700 23px var(--f-d); }
.notice-count small { color:#526354; font:500 13px var(--f-b); }
.notice-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:22px; }
.notice-card { position:relative; display:flex; min-width:0; flex-direction:column; overflow:hidden; min-height:190px; padding:18px 19px; border:0; border-radius:8px; background:#fff; transition:transform .16s; }
.notice-card:hover { transform:translateY(-2px); }
.notice-card.featured { background:#edf3ea; }
.notice-meta { display:flex; align-items:center; justify-content:space-between; gap:10px; color:#526354; font-size:13px; }
.notice-category { display:flex; align-items:center; gap:6px; color:#3e6345; font-size:13px; font-weight:700; }
.notice-category i { width:6px; height:6px; border-radius:50%; background:#739575; }
.notice-meta time { white-space:nowrap; }
.notice-card h3 { max-width:28ch; margin:14px 0 8px; font-size:17px; line-height:1.25; letter-spacing:-.035em; }
.notice-content { position:relative; z-index:1; max-width:58ch; padding-right:7px; color:#526354; font-size:13px; line-height:1.6; }
.notice-empty { display:flex; align-items:center; gap:14px; margin-top:22px; padding:22px; border-radius:8px; background:#eef3ea; color:#526354; }
.notice-empty strong { color:#3c5140; font-size:13px; }
.notice-empty p { margin-top:3px; font-size:13px; }
.home-footer { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:18px 0 3px; color:#526354; font-size:13px; }
.home-footer > span { color:#4e6d51; font:700 17px var(--f-d); letter-spacing:-.04em; }
.home-footer > div { display:flex; gap:19px; }
.home-footer a { color:#718073; text-decoration:none; }
.home-footer a:hover { color:#315d3a; }
.notice-content :deep(p) { margin:0 0 6px; }
.notice-content :deep(p:last-child) { margin-bottom:0; }
.notice-content :deep(h2),.notice-content :deep(h3) { margin:7px 0 4px; color:#334b37; font-size:13px; }
.notice-content :deep(ul),.notice-content :deep(ol) { margin:5px 0; padding-left:19px; }
.notice-content :deep(blockquote) { margin:6px 0; border-left:2px solid #89a287; padding-left:9px; }
.notice-content :deep(img) { display:block; max-width:100%; max-height:150px; margin:8px 0; border-radius:5px; object-fit:cover; }
.notice-content :deep(a) { color:#426d4c; text-decoration:underline; }
@keyframes price-arrive { from { opacity:0; transform:translateY(5px); } to { opacity:1; transform:translateY(0); } }
@media (max-width:1000px) {
  .home-hero { grid-template-columns:minmax(0,1fr) minmax(315px,.82fr); gap:35px; }
  .hero-copy h1 { font-size:3.7rem; }
  .price-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .home-awning { margin-inline:-24px; }
}
@media (max-width:720px) {
  .market-status { margin-top:-8px; }
  .public-quick-nav { margin-bottom:20px; overflow-x:auto; flex-wrap:nowrap; }
  .public-quick-nav a { flex:none; }
  .home-awning { margin:-25px -22px 28px; }
  .home-hero { grid-template-columns:1fr; gap:27px; padding-bottom:32px; }
  .hero-copy h1 { max-width:13ch; font-size:clamp(3.4rem,13vw,5rem); }
  .hero-description { margin:17px 0 20px; font-size:14px; }
  .market-board { max-width:600px; }
  .market-stats-band { grid-template-columns:repeat(2,minmax(0,1fr)); gap:17px 14px; margin-bottom:30px; padding:19px; }
  .market-stats-band h2 { grid-column:1/-1; max-width:none; }
  .price-section,.notice-section { padding-block:28px; }
  .price-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
  .notice-grid { grid-template-columns:1fr; }
  .notice-card { min-height:150px; }
  .merchant-cta { grid-template-columns:1fr; gap:15px; padding:22px 18px; }
  .merchant-cta-actions { display:grid; gap:10px; }
  .merchant-cta-login { width:100%; min-height:48px; }
  .merchant-cta-register { justify-self:center; }
}
@media (max-width:480px) {
  .home-awning { margin:-22px -16px 24px; }
  .hero-eyebrow { font-size:12px; }
  .hero-copy h1 { font-size:clamp(3.35rem,14vw,4.4rem); }
  .hero-search { gap:7px; min-height:54px; padding-left:12px; }
  .hero-search input { font-size:12px; }
  .hero-search button { min-height:40px; gap:8px; padding-inline:11px; font-size:12px; }
  .hero-shortcuts { gap:10px; font-size:13px; }
  .market-board { padding:18px 15px 14px; }
  .featured-price { grid-template-columns:minmax(0,1fr) auto 42px; gap:5px; }
  .price-name { font-size:11px; }
  .price-figure b { font-size:11px; }
  .mini-trend { width:42px; }
  .section-heading,.notice-heading { align-items:flex-start; flex-direction:column; }
  .price-search { width:100%; }
  .price-card { padding:15px 11px 12px; }
  .price-card-title { gap:7px; }
  .commodity-art { width:35px; height:35px; }
  .commodity-art svg { width:25px; height:25px; }
  .price-card > strong { font-size:19px; }
  .price-card-foot { align-items:flex-start; flex-direction:column; gap:4px; }
  .home-footer { align-items:flex-start; flex-direction:column; }
  .home-footer > div { flex-wrap:wrap; }
}
@media (prefers-reduced-motion:reduce) { .price-card { animation:none; } .notice-card,.hero-search button,.category-quicklinks a { transition:none; } .hero-search button:hover,.category-quicklinks a:hover { transform:none; } }
</style>
