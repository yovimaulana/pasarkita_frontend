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
        <p class="hero-eyebrow"><i></i> PASAR RAKYAT · INFORMASI HARI INI</p>
        <h1>Yang segar<br>dimulai dari<br><em>pasar kita.</em></h1>
        <p class="hero-description">Temukan pedagang dan barang pilihan, pantau harga harian, serta ikuti kabar terbaru dari pasar.</p>
        <form class="hero-search" role="search" @submit.prevent="submitSearch">
          <span class="search-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.3"></circle><path d="m15.5 15.5 4.2 4.2"></path></svg></span>
          <input v-model="query" type="search" placeholder="Cari pedagang atau komoditas" aria-label="Cari pedagang atau komoditas">
          <button type="submit">Cari <span aria-hidden="true">→</span></button>
        </form>
        <div class="hero-shortcuts">
          <span>Jelajahi pasar:</span>
          <router-link to="/peta">Peta lapak <span aria-hidden="true">↗</span></router-link>
          <router-link to="/pencarian">Daftar pedagang <span aria-hidden="true">↗</span></router-link>
        </div>
      </div>

      <aside class="market-board" aria-label="Ringkasan harga hari ini">
        <div class="board-topline"><span class="board-date"><i></i> PANTAU PASAR</span><span class="board-date-text">HARGA HARIAN</span></div>
        <div class="board-title"><div><p>Catatan pasar</p><h2>Harga pilihan</h2></div><span class="market-stamp" aria-hidden="true">PK</span></div>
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
        <span class="board-decoration" aria-hidden="true">PASAR · HARI INI · SEGAR</span>
      </aside>
    </section>

    <section id="harga" class="price-section" aria-labelledby="price-heading">
      <header class="section-heading">
        <div><p class="section-kicker">PANTAU HARGA</p><h2 id="price-heading">Harga bahan pilihan</h2><p class="section-note">Lihat harga yang tercatat untuk komoditas pasar.</p></div>
        <label class="price-search"><span aria-hidden="true">⌕</span><input v-model="priceQuery" type="search" placeholder="Cari komoditas" aria-label="Cari komoditas"></label>
      </header>
      <div class="category-strip" role="tablist" aria-label="Filter kategori komoditas">
        <button v-for="category in categories" :key="category" type="button" :class="{ chosen: selectedCategory === category }" @click="selectedCategory = category">{{ category }}</button>
      </div>
      <div class="price-grid">
        <article v-for="(item, index) in latestPrices" :key="item.nama" class="price-card" :style="{ '--card-index': index }">
          <span class="price-card-number">{{ String(index + 1).padStart(2, '0') }}</span>
          <p>{{ item.nama }}</p>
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
        <div><p class="section-kicker">DARI PENGELOLA PASAR</p><h2 id="notice-heading">Kabar dari pasar</h2><p class="section-note">Informasi operasional, layanan, dan kegiatan terbaru.</p></div>
        <span class="notice-count">{{ info.length }} <small>informasi</small></span>
      </div>
      <div v-if="info.length" class="notice-grid">
        <article v-for="(announcement, index) in info.slice(0, 2)" :key="announcement.id" class="notice-card" :class="{ featured: index === 0 }">
          <div class="notice-meta"><span class="notice-category"><i></i>{{ announcement.tag || 'Umum' }}</span><time>{{ announcement.tgl }}</time></div>
          <h3>{{ announcement.judul }}</h3>
          <div class="notice-content" v-html="sanitizeAnnouncementHtml(announcement.isi)"></div>
          <span class="notice-index">0{{ index + 1 }}</span>
        </article>
      </div>
      <div v-else class="notice-empty"><span class="notice-empty-mark">✳</span><div><strong>Belum ada pengumuman baru</strong><p>Informasi pasar akan ditampilkan di sini saat tersedia.</p></div></div>
    </section>

    <footer class="home-footer"><span>Pasar kita, tumbuh bersama.</span><div><router-link to="/peta">Lihat peta pasar <span aria-hidden="true">↗</span></router-link><router-link to="/pencarian">Temukan lapak <span aria-hidden="true">↗</span></router-link></div></footer>
  </main>
</template>

<style scoped>
.market-home { --home-ink:#26372d; --home-muted:#778379; --home-line:#e0e6dc; color:var(--home-ink); }
.market-status { display:flex; align-items:center; gap:10px; margin:-18px 0 18px; color:#718073; font-size:12px; }
.market-status strong { color:#2d4d35; font-size:14px; }
.status-open { display:inline-flex; align-items:center; gap:6px; color:#356a43; font-weight:700; }
.status-open i { width:7px; height:7px; border-radius:50%; background:#4d8a57; }
.public-quick-nav { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:30px; }
.public-quick-nav a { padding:9px 13px; border:1px solid #dfe7dc; border-radius:9px; color:#466d4c; background:#fff; font-size:12px; font-weight:650; text-decoration:none; }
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
.hero-eyebrow,.section-kicker { display:flex; align-items:center; gap:9px; margin:0 0 18px; color:#647965; font-size:11px; font-weight:750; letter-spacing:.14em; }
.hero-eyebrow i { width:7px; height:7px; border-radius:50%; background:#5c875e; }
.hero-copy h1 { max-width:9ch; margin:0; font-size:clamp(3.6rem,7.1vw,6.8rem); line-height:.91; letter-spacing:-.075em; }
.hero-copy h1 em { color:#4f7954; font-style:normal; }
.hero-description { max-width:49ch; margin:22px 0 25px; color:#68766b; font-size:16px; line-height:1.65; }
.hero-search { display:flex; align-items:center; gap:11px; max-width:610px; min-height:58px; padding:6px 7px 6px 17px; border:1px solid #d8e1d6; border-radius:9px; background:#fff; box-shadow:0 7px 24px rgba(42,66,44,.055); }
.search-icon { display:grid; place-items:center; color:#738175; }
.search-icon svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; }
.hero-search input { width:100%; min-width:0; border:0; outline:0; color:var(--home-ink); background:transparent; font-size:14px; }
.hero-search input::placeholder { color:#98a198; }
.hero-search button { display:flex; align-items:center; gap:17px; flex:none; min-height:44px; border:0; border-radius:6px; padding:0 16px; color:#fff; background:#39744f; font-size:13px; font-weight:700; transition:background .16s, transform .16s; }
.hero-search button:hover { transform:translateY(-1px); background:#285d3d; }
.hero-search button span { font-size:18px; }
.hero-shortcuts { display:flex; flex-wrap:wrap; align-items:center; gap:15px; margin-top:14px; color:#8b968b; font-size:12px; }
.hero-shortcuts a { color:#4f7053; font-weight:650; text-decoration:none; }
.hero-shortcuts a span { margin-left:3px; font-size:14px; }
.hero-shortcuts a:hover { text-decoration:underline; text-underline-offset:3px; }
.market-board { position:relative; overflow:hidden; padding:24px 26px 18px; border:1px solid #d9e3d5; border-radius:12px; background:#eef3e9; }
.board-topline { display:flex; align-items:center; justify-content:space-between; padding-bottom:14px; border-bottom:1px solid #dbe4d8; }
.board-date { display:flex; align-items:center; gap:7px; color:#4a714f; font-size:10px; font-weight:800; letter-spacing:.13em; }
.board-date i { width:6px; height:6px; border-radius:50%; background:#548454; }
.board-date-text { color:#91a08f; font-size:9px; font-weight:700; letter-spacing:.12em; }
.board-title { display:flex; align-items:center; justify-content:space-between; margin-top:19px; }
.board-title p { margin:0 0 4px; color:#879486; font-size:11px; }
.board-title h2 { margin:0; font-size:24px; letter-spacing:-.045em; }
.market-stamp { display:grid; width:39px; height:39px; place-items:center; border:1px solid #d6e1d3; border-radius:50%; color:#527456; font:800 14px var(--f-d); letter-spacing:-.08em; }
.board-caption { margin:7px 0 10px; color:#829083; font-size:11px; }
.featured-price { display:grid; grid-template-columns:minmax(0,1fr) auto 52px; align-items:center; gap:9px; min-height:52px; border-bottom:1px solid #dce5d8; }
.featured-price:last-child { border-bottom:0; }
.price-name { display:flex; align-items:center; gap:8px; min-width:0; color:#526253; font-size:12px; }
.price-name > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.produce-mark { width:7px; height:7px; flex:none; border-radius:2px 5px 2px 5px; background:#5e8a5b; transform:rotate(-25deg); }
.produce-mark.warm { background:#b96e4e; }
.price-figure { display:grid; justify-items:end; gap:2px; }
.price-figure b { color:#2f4433; font-size:12px; font-variant-numeric:tabular-nums; }
.price-figure > span { font-size:9px; font-variant-numeric:tabular-nums; }
.trend-up,.trend-down { font-size:10px; font-weight:650; white-space:nowrap; }
.trend-up { color:#a4523f; }
.trend-down { color:#4c7a52; }
.mini-trend { width:52px; height:20px; overflow:visible; }
.mini-trend polyline { stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
.mini-trend .rising { stroke:#b66a52; }
.mini-trend .falling { stroke:#57835b; }
.board-link { display:flex; justify-content:space-between; align-items:center; margin-top:12px; padding-top:12px; border-top:1px solid #dbe4d8; color:#476f4d; font-size:11px; font-weight:700; text-decoration:none; }
.board-link:hover { color:#285d3d; }
.board-link span { font-size:17px; }
.board-decoration { position:absolute; top:102px; right:-41px; color:rgba(80,113,82,.045); font:800 10px var(--f-b); letter-spacing:.3em; transform:rotate(90deg); }
.board-loading { padding:36px 0; color:#829083; font-size:13px; }
.price-section { padding:34px 0 39px; border-top:1px solid var(--home-line); }
.section-heading,.notice-heading { display:flex; justify-content:space-between; align-items:flex-end; gap:22px; }
.section-kicker { margin-bottom:8px; font-size:10px; }
.section-heading h2,.notice-heading h2 { font-size:clamp(24px,3vw,34px); letter-spacing:-.05em; }
.section-note { margin-top:7px; color:var(--home-muted); font-size:13px; }
.price-search { display:flex; align-items:center; gap:7px; width:210px; border-bottom:1px solid #cfd9cd; color:#829083; }
.price-search > span { font-size:23px; }
.price-search input { width:100%; min-width:0; border:0; outline:0; padding:9px 0; background:transparent; font-size:12px; }
.category-strip { display:flex; gap:7px; overflow-x:auto; margin:22px 0 14px; padding-bottom:3px; scrollbar-width:thin; }
.category-strip button { flex:none; border:1px solid #e0e6dc; border-radius:99px; padding:7px 12px; color:#748075; background:transparent; font-size:11px; transition:background .15s,border-color .15s,color .15s; }
.category-strip button:hover,.category-strip button.chosen { border-color:#426e4a; color:#315c38; background:#edf3ea; }
.price-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); border-top:1px solid var(--home-line); border-left:1px solid var(--home-line); }
.price-card { position:relative; min-width:0; padding:18px 17px 15px; border-right:1px solid var(--home-line); border-bottom:1px solid var(--home-line); background:#fafbf8; transition:background .16s; animation:price-arrive .35s both; animation-delay:calc(var(--card-index) * 22ms); }
.price-card:hover { background:#f0f5ed; }
.price-card-number { position:absolute; top:13px; right:14px; color:#a7b1a5; font:600 9px var(--f-b); letter-spacing:.1em; }
.price-card p { overflow:hidden; margin:0 25px 12px 0; color:#6f7d71; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
.price-card > strong { color:#263a2b; font:700 22px/1.1 var(--f-d); font-variant-numeric:tabular-nums; letter-spacing:-.035em; }
.price-card-foot { display:flex; align-items:center; justify-content:space-between; gap:7px; margin-top:13px; padding-top:9px; border-top:1px solid #e5eae2; }
.price-card-foot > span:first-child { color:#9aa39b; font-size:10px; }
.price-disclaimer { margin-top:11px; color:#939d94; font-size:10px; }
.price-empty { grid-column:1/-1; padding:24px; color:#7c887e; font-size:13px; }
.notice-section { padding:35px 0 37px; border-top:1px solid var(--home-line); }
.notice-count { display:flex; align-items:baseline; gap:7px; padding-bottom:3px; color:#416849; font:700 23px var(--f-d); }
.notice-count small { color:#929d93; font:500 11px var(--f-b); }
.notice-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:22px; }
.notice-card { position:relative; display:flex; min-width:0; flex-direction:column; overflow:hidden; min-height:190px; padding:18px 19px; border:1px solid #e0e6dc; border-radius:8px; background:#fff; transition:border-color .16s,transform .16s; }
.notice-card:hover { transform:translateY(-2px); border-color:#afc2ac; }
.notice-card.featured { border-color:#ccd9c8; background:#f3f6ef; }
.notice-meta { display:flex; align-items:center; justify-content:space-between; gap:10px; color:#98a198; font-size:10px; }
.notice-category { display:flex; align-items:center; gap:6px; color:#527553; font-size:10px; font-weight:700; }
.notice-category i { width:6px; height:6px; border-radius:50%; background:#739575; }
.notice-meta time { white-space:nowrap; }
.notice-card h3 { max-width:28ch; margin:14px 0 8px; font-size:17px; line-height:1.25; letter-spacing:-.035em; }
.notice-content { position:relative; z-index:1; max-width:58ch; padding-right:7px; color:#768177; font-size:12px; line-height:1.6; }
.notice-index { position:absolute; right:13px; bottom:4px; color:rgba(71,106,75,.08); font:800 44px/.9 var(--f-d); letter-spacing:-.08em; }
.notice-empty { display:flex; align-items:center; gap:14px; margin-top:22px; padding:22px; border:1px dashed #d9e1d7; border-radius:8px; color:#718073; }
.notice-empty-mark { display:grid; width:38px; height:38px; place-items:center; border-radius:50%; background:#eef3ea; color:#5f825f; font-size:20px; }
.notice-empty strong { color:#3c5140; font-size:13px; }
.notice-empty p { margin-top:3px; font-size:11px; }
.home-footer { display:flex; align-items:center; justify-content:space-between; gap:20px; padding:18px 0 3px; border-top:1px solid var(--home-line); color:#839084; font-size:11px; }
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
  .hero-copy h1 { font-size:clamp(3.7rem,7.4vw,5.8rem); }
  .price-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
}
@media (max-width:720px) {
  .market-status { margin-top:-8px; }
  .public-quick-nav { margin-bottom:20px; overflow-x:auto; flex-wrap:nowrap; }
  .public-quick-nav a { flex:none; }
  .home-awning { margin:-25px -22px 28px; }
  .home-hero { grid-template-columns:1fr; gap:27px; padding-bottom:40px; }
  .hero-copy h1 { max-width:10ch; font-size:clamp(3.4rem,13vw,5rem); }
  .hero-description { margin:17px 0 20px; font-size:14px; }
  .market-board { max-width:600px; }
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
  .hero-eyebrow { font-size:9px; letter-spacing:.1em; }
  .hero-copy h1 { font-size:clamp(3.35rem,14vw,4.4rem); }
  .hero-search { gap:7px; min-height:54px; padding-left:12px; }
  .hero-search input { font-size:12px; }
  .hero-search button { min-height:40px; gap:8px; padding-inline:11px; font-size:12px; }
  .hero-shortcuts { gap:10px; font-size:10px; }
  .market-board { padding:18px 15px 14px; }
  .featured-price { grid-template-columns:minmax(0,1fr) auto 42px; gap:5px; }
  .price-name { font-size:10px; }
  .price-figure b { font-size:10px; }
  .mini-trend { width:42px; }
  .section-heading,.notice-heading { align-items:flex-start; flex-direction:column; }
  .price-search { width:100%; }
  .price-card { padding:15px 11px 12px; }
  .price-card > strong { font-size:19px; }
  .price-card-foot { align-items:flex-start; flex-direction:column; gap:4px; }
  .home-footer { align-items:flex-start; flex-direction:column; }
  .home-footer > div { flex-wrap:wrap; }
}
@media (prefers-reduced-motion:reduce) { .price-card { animation:none; } .notice-card,.hero-search button { transition:none; } }
</style>
