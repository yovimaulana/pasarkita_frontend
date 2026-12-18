<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { api, KOMODITAS, TIPE } from '@/services/mock'
import { db } from '@/services/store'
import { RouterLink } from 'vue-router'
import { themePreset } from '@/composables/useTheme'
const route = useRoute()
const initialCategory = typeof route.query.kom === 'string' && Object.hasOwn(KOMODITAS, route.query.kom) ? route.query.kom : ''
const stalls = ref([]), q = ref(typeof route.query.q === 'string' ? route.query.q : ''), kom = ref(initialCategory), mode = ref('tabel'), selectedStall = ref(null)
onMounted(async () => {
  const masterStalls = await api.stalls()
  stalls.value = masterStalls.map(stall => {
    const profile = db.milik.find(item => item.kode === stall.kode)
    return profile ? { ...stall, ...profile, status: 'BOOKED' } : stall
  })
})
const match = s => s.status === 'BOOKED' && (!q.value || (s.nama + s.barang.join(' ')).toLowerCase().includes(q.value.toLowerCase())) && (!kom.value || s.barang.some(b => KOMODITAS[kom.value].includes(b)))
const hasil = computed(() => stalls.value.filter(match))
const statusLabel = status => ({ AVAILABLE: 'Tersedia', BOOKED: 'Sedang disewa', NOT_AVAILABLE: 'Tidak dibuka' })[status] || status
const statusClass = status => ({ AVAILABLE: 'available', BOOKED: 'booked', NOT_AVAILABLE: 'closed' })[status] || 'closed'
const openingDays = stall => stall.hariBuka?.length ? stall.hariBuka.join(', ') : 'Hari buka belum diatur'
const openingHours = stall => stall.jamBuka && stall.jamTutup ? `${stall.jamBuka} – ${stall.jamTutup}` : 'Jam buka belum diatur'
</script>
<template>
  <h1 style="font-size:2.4rem;margin-bottom:16px">Cari lapak</h1>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
    <div class="field" style="flex:2;min-width:200px;margin:0"><input v-model="q" placeholder="Nama toko atau barang" aria-label="Cari"></div>
    <div class="field" style="flex:1;min-width:160px;margin:0"><select v-model="kom" aria-label="Komoditas"><option value="">Semua komoditas</option><option v-for="(_, k) in KOMODITAS" :key="k">{{ k }}</option></select></div>
    <button class="btn ghost" @click="mode = mode === 'tabel' ? 'peta' : 'tabel'; selectedStall = null">Lihat {{ mode === 'tabel' ? 'peta' : 'tabel' }}</button>
  </div>
  <StallMap v-if="mode === 'peta'" :stalls="stalls" :selected="selectedStall" :filter="match" :dark-theme="themePreset === 'emerald-dark'" legend-top scroll-hint entrance-arrows @select="selectedStall = $event" />
  <Modal :open="!!selectedStall" :title="`Detail lapak ${selectedStall?.kode || ''}`" @close="selectedStall = null">
    <article v-if="selectedStall" class="stall-detail">
      <header class="detail-hero">
        <div class="detail-identity">
          <span class="detail-avatar" aria-hidden="true">{{ (selectedStall.nama || 'P').charAt(0).toUpperCase() }}</span>
          <div><p class="detail-eyebrow">INFORMASI LAPAK</p><h3>{{ selectedStall.nama || 'Lapak pasar' }}</h3><span class="detail-code">Kode {{ selectedStall.kode }}</span></div>
        </div>
        <span :class="['detail-status', statusClass(selectedStall.status)]"><i></i>{{ statusLabel(selectedStall.status) }}</span>
      </header>

      <div class="detail-facts">
        <div class="detail-fact"><span class="fact-label">Lokasi</span><strong>{{ selectedStall.lokasi }}</strong></div>
        <div class="detail-fact"><span class="fact-label">Jenis lapak</span><strong>{{ TIPE[selectedStall.tipe] || 'Lapak pasar' }}</strong></div>
      </div>

      <section class="detail-products">
        <div class="section-heading"><h4>Barang dagangan</h4><span>{{ selectedStall.barang?.length || 0 }} komoditas</span></div>
        <div v-if="selectedStall.barang?.length" class="detail-tags"><span v-for="item in selectedStall.barang" :key="item">{{ item }}</span></div>
        <p v-else class="detail-muted">Belum ada informasi barang dagangan.</p>
      </section>

      <section class="detail-hours">
        <div class="section-heading"><h4>Jam operasional</h4></div>
        <div class="hours-card"><strong>{{ openingHours(selectedStall) }}</strong><span>{{ openingDays(selectedStall) }}</span></div>
      </section>
      <section v-if="selectedStall.fotoLapak?.length" class="detail-photos">
        <div class="section-heading"><h4>Foto lapak</h4><span>{{ selectedStall.fotoLapak.length }} foto</span></div>
        <div class="photo-grid"><img v-for="(photo, index) in selectedStall.fotoLapak" :key="`${selectedStall.kode}-${index}`" :src="photo" :alt="`Foto lapak ${selectedStall.kode} ${index + 1}`"></div>
      </section>
      <button class="btn detail-close" type="button" @click="selectedStall = null">Tutup detail</button>
    </article>
  </Modal>
  <section v-if="mode === 'tabel'" class="search-results" aria-label="Hasil pencarian lapak">
    <header class="results-heading">
      <div><h2>Lapak yang cocok</h2><p class="hint">Pilih dari pedagang dan komoditas yang tersedia di pasar.</p></div>
      <span class="results-count" aria-live="polite"><strong>{{ hasil.length }}</strong> lapak ditemukan</span>
    </header>
    <div class="mobile-stall-list">
      <article v-for="s in hasil" :key="`mobile-${s.id}`" class="mobile-stall-card">
        <div class="stall-identity"><span class="stall-code">{{ s.kode }}</span><div><strong>{{ s.nama }}</strong><span>{{ s.pemilik || 'Pedagang pasar' }}</span></div></div>
        <p>{{ s.lokasi }} · {{ TIPE[s.tipe] }}</p>
        <div class="commodity-list"><span v-for="b in s.barang.slice(0, 3)" :key="b" class="commodity-tag">{{ b }}</span></div>
        <div class="mobile-stall-actions">
          <button class="table-detail-button" type="button" @click="selectedStall = s">Lihat detail</button>
          <RouterLink class="map-stall-link" :to="{ path: '/peta', query: { stall: s.kode } }">Buka di peta →</RouterLink>
          <a v-if="s.wa" class="map-stall-link" :href="`https://wa.me/${String(s.wa).replace(/\D/g, '')}`" target="_blank" rel="noreferrer">Kontak</a>
        </div>
      </article>
      <p v-if="!hasil.length" class="mobile-empty">Belum ada lapak yang cocok.</p>
    </div>
    <div class="table-scroll" tabindex="0" aria-label="Tabel hasil pencarian, geser ke samping untuk melihat semua kolom">
      <table class="search-table">
        <caption class="sr-only">Daftar lapak yang cocok dengan pencarian</caption>
        <thead><tr><th scope="col">Lapak &amp; pedagang</th><th scope="col">Lokasi</th><th scope="col">Jenis lapak</th><th scope="col">Jam operasional</th><th scope="col">Komoditas</th><th scope="col">Detail</th></tr></thead>
        <tbody>
          <tr v-for="s in hasil" :key="s.id">
            <td><div class="stall-identity"><span class="stall-code">{{ s.kode }}</span><div><strong>{{ s.nama }}</strong><span>{{ s.pemilik || 'Pedagang pasar' }}</span></div></div></td>
            <td class="location-cell">{{ s.lokasi }}</td>
            <td>{{ TIPE[s.tipe] }}</td>
            <td class="hours-cell"><strong>{{ openingHours(s) }}</strong><span>{{ openingDays(s) }}</span></td>
            <td><div class="commodity-list"><span v-for="b in s.barang.slice(0, 2)" :key="b" class="commodity-tag">{{ b }}</span><span v-if="s.barang.length > 2" class="commodity-more">+{{ s.barang.length - 2 }}</span></div></td>
            <td><button class="table-detail-button" type="button" @click="selectedStall = s">Lihat detail <span aria-hidden="true">→</span></button></td>
          </tr>
          <tr v-if="!hasil.length"><td colspan="6"><div class="empty-results"><strong>Belum ada lapak yang cocok</strong><span>Coba kata kunci lain atau pilih kategori komoditas yang berbeda.</span></div></td></tr>
        </tbody>
      </table>
    </div>
    <p class="table-scroll-note" aria-hidden="true">Geser tabel ke samping untuk melihat semua informasi</p>
  </section>
</template>

<style scoped>
.search-results { overflow: hidden; border: 1px solid var(--line); border-radius: 16px; background: var(--card); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }
.results-heading { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 21px 23px 18px; }
.results-heading h2 { font-size: 1.15rem; }
.results-heading .hint { margin-top: 4px; font-size: .84rem; }
.results-count { flex: none; padding: 6px 11px; border: 1px solid var(--line); border-radius: 999px; background: var(--paper); color: var(--ink2); font-size: .8rem; }
.results-count strong { margin-right: 3px; color: var(--ink-strong); font-variant-numeric: tabular-nums; }
.table-scroll { overflow-x: auto; overscroll-behavior-x: contain; scrollbar-color: var(--line-strong) transparent; }
.table-scroll:focus-visible { outline-offset: -3px; }
.search-table { width: 100%; min-width: 980px; table-layout: fixed; border-collapse: collapse; text-align: left; }
.search-table th:nth-child(1) { width: 25%; }
.search-table th:nth-child(2) { width: 16%; }
.search-table th:nth-child(3) { width: 13%; }
.search-table th:nth-child(4) { width: 20%; }
.search-table th:nth-child(5) { width: 18%; }
.search-table th:nth-child(6) { width: 8%; }
.search-table th { padding: 11px 18px; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); background: #fafbf8; color: #78847a; font-size: .72rem; font-weight: 650; letter-spacing: .045em; }
.search-table td { padding: 14px 18px; border-bottom: 1px solid #edf0eb; color: var(--ink); font-size: .86rem; vertical-align: middle; }
.search-table tbody tr:last-child td { border-bottom: 0; }
.search-table tbody tr { transition: background-color 140ms ease; }
.search-table tbody tr:hover { background: #fbfcfa; }
.stall-identity { display: flex; min-width: 190px; align-items: center; gap: 11px; }
.stall-code { flex: none; padding: 6px 8px; border: 1px solid #dce8da; border-radius: 7px; background: var(--daun-soft); color: var(--daun-dark); font-size: .74rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.stall-identity div { display: grid; gap: 2px; }
.stall-identity strong { color: var(--ink-strong); font-size: .88rem; font-weight: 650; }
.stall-identity div span { color: var(--ink2); font-size: .74rem; }
.location-cell { color: var(--ink2) !important; }
.hours-cell { display: grid; gap: 3px; }
.hours-cell strong { color: var(--ink-strong); font-size: .76rem; font-weight: 650; }
.hours-cell span { color: var(--ink2); font-size: .67rem; line-height: 1.35; }
.table-detail-button { border: 1px solid #d6e3d3; border-radius: 7px; padding: 7px 9px; background: #f7fbf6; color: var(--daun-dark); font-size: .72rem; font-weight: 650; white-space: nowrap; }
.table-detail-button span { margin-left: 3px; }
.table-detail-button:hover { border-color: #b6cdb2; background: #edf6eb; }
.commodity-list { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.commodity-tag { padding: 4px 8px; border-radius: 999px; background: #f0f3ee; color: #566357; font-size: .73rem; }
.commodity-more { color: var(--ink2); font-size: .74rem; font-weight: 650; }
.empty-results { display: grid; justify-items: center; gap: 5px; padding: 34px 18px; text-align: center; }
.empty-results strong { color: var(--ink-strong); font-size: .9rem; }
.empty-results span { color: var(--ink2); font-size: .82rem; }
.table-scroll-note { display: none; padding: 0 18px 13px; color: var(--ink2); font-size: .75rem; }
.mobile-stall-list { display:none; }
.mobile-stall-card { display:grid; gap:11px; padding:16px; border-bottom:1px solid var(--line); }
.mobile-stall-card:last-child { border-bottom:0; }
.mobile-stall-card > p { margin:0; color:var(--ink2); font-size:.8rem; }
.mobile-stall-actions { display:flex; flex-wrap:wrap; align-items:center; gap:9px; }
.map-stall-link { color:var(--daun-dark); font-size:.76rem; font-weight:700; text-decoration:none; }
.mobile-empty { padding:25px 16px; color:var(--ink2); text-align:center; }
.stall-detail { display: grid; gap: 20px; }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 17px; border: 1px solid #e1ebdf; border-radius: 14px; background: linear-gradient(135deg, #f3f8f1, #fbfcf9 72%); }
.detail-identity { display: flex; min-width: 0; align-items: center; gap: 13px; }
.detail-avatar { display: grid; width: 48px; height: 48px; flex: none; place-items: center; border: 1px solid #d5e4d2; border-radius: 14px; background: #e6f1e7; color: var(--daun-dark); font: 700 1.2rem var(--f-d); }
.detail-eyebrow { margin-bottom: 4px; color: #788b78; font-size: .63rem; font-weight: 700; letter-spacing: .1em; }
.detail-identity h3 { max-width: 25ch; overflow-wrap: anywhere; font-size: 1.15rem; }
.detail-code { display: block; margin-top: 3px; color: var(--ink2); font-size: .78rem; }
.detail-status { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 6px 9px; border: 1px solid transparent; border-radius: 999px; font-size: .72rem; font-weight: 650; }
.detail-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.detail-status.available { background: var(--kosong-bg); color: var(--ink); }
.detail-status.available i { background: var(--kosong-bar); }
.detail-status.booked { background: var(--disewa-bg); color: var(--ink); }
.detail-status.booked i { background: var(--disewa-bar); }
.detail-status.closed { background: var(--tutup-bg); color: var(--ink); }
.detail-status.closed i { background: var(--tutup-bar); }
.detail-facts { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.detail-fact { display: grid; min-width: 0; gap: 5px; padding: 0 2px; }
.fact-label { color: var(--ink2); font-size: .76rem; }
.detail-fact strong { overflow-wrap: anywhere; color: var(--ink-strong); font-size: .89rem; font-weight: 650; }
.detail-products { display: grid; gap: 11px; }
.section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.section-heading h4 { margin: 0; color: var(--ink-strong); font: 650 .9rem var(--f-b); }
.section-heading > span { color: var(--ink2); font-size: .75rem; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 7px; }
.detail-tags span { padding: 6px 10px; border: 1px solid #e2e9df; border-radius: 999px; background: #f5f8f3; color: #455849; font-size: .78rem; }
.detail-muted { color: var(--ink2); font-size: .82rem; }
.detail-hours, .detail-photos { display: grid; gap: 10px; }
.hours-card { display: grid; gap: 4px; padding: 13px 15px; border: 1px solid #dce8da; border-radius: 12px; background: var(--daun-soft); }
.hours-card strong { color: var(--daun-dark); font-size: 1rem; }
.hours-card span { color: var(--ink2); font-size: .78rem; }
.photo-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.photo-grid img { width: 100%; aspect-ratio: 1; border-radius: 9px; object-fit: cover; }
.detail-close { width: 100%; }
@media (max-width: 620px) {
  .search-results { margin-inline: -2px; border-radius: 13px; }
  .results-heading { align-items: flex-start; padding: 17px 15px 14px; }
  .results-heading h2 { font-size: 1.05rem; }
  .results-heading .hint { max-width: 31ch; font-size: .78rem; }
  .results-count { padding: 5px 8px; font-size: .74rem; }
  .search-table { min-width: 980px; }
  .mobile-stall-list { display:block; }
  .table-scroll, .table-scroll-note { display:none; }
  .search-table th, .search-table td { padding-inline: 13px; }
  .table-scroll-note { display: block; }
  .stall-detail { gap: 17px; }
  .detail-hero { padding: 13px; }
  .detail-identity { gap: 10px; }
  .detail-avatar { width: 42px; height: 42px; border-radius: 12px; }
  .detail-identity h3 { font-size: 1rem; }
  .detail-status { padding: 5px 7px; font-size: .66rem; }
  .photo-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
