<script setup>
import { ref, computed, onMounted } from 'vue'
import StallMap from '@/components/StallMap.vue'
import { api, TIPE } from '@/services/mock'
import { db } from '@/services/store'
import { useRoute } from 'vue-router'
import { themePreset } from '@/composables/useTheme'

const stalls = ref([])
const route = useRoute()
const sel = ref(null)
const query = ref('')
const activeStatus = ref('ALL')
const activeBlock = ref('ALL')

onMounted(async () => {
  const masterStalls = await api.stalls()
  stalls.value = masterStalls.map(stall => {
    const profile = db.milik.find(item => item.kode === stall.kode)
    return profile ? { ...stall, ...profile, status: 'BOOKED' } : stall
  })
  if (typeof route.query.stall === 'string') sel.value = stalls.value.find(stall => stall.kode === route.query.stall) || null
})

const statusFilters = [
  { value: 'ALL', label: 'Semua status' },
  { value: 'AVAILABLE', label: 'Lapak kosong' },
  { value: 'BOOKED', label: 'Disewa' },
  { value: 'NOT_AVAILABLE', label: 'Tidak dibuka' }
]
const blocks = ['ALL', 'A', 'B', 'C']
const countStatus = status => stalls.value.filter(stall => stall.status === status).length
const filteredStalls = computed(() => {
  const term = query.value.trim().toLocaleLowerCase('id')
  return stalls.value.filter(stall => {
    const matchesStatus = activeStatus.value === 'ALL' || stall.status === activeStatus.value
    const matchesBlock = activeBlock.value === 'ALL' || stall.kode.startsWith(`${activeBlock.value}-`)
    const searchable = `${stall.kode} ${stall.nama} ${stall.lokasi} ${stall.barang.join(' ')}`.toLocaleLowerCase('id')
    return matchesStatus && matchesBlock && (!term || searchable.includes(term))
  })
})
const statusName = status => ({ AVAILABLE: 'Lapak kosong', BOOKED: 'Sedang disewa', NOT_AVAILABLE: 'Tidak dibuka' })[status] || status
const statusTone = status => ({ AVAILABLE: 'available', BOOKED: 'booked', NOT_AVAILABLE: 'closed' })[status] || 'closed'
const openingDays = stall => stall.hariBuka?.length ? stall.hariBuka.join(', ') : 'Hari buka belum diatur'
const openingHours = stall => stall.jamBuka && stall.jamTutup ? `${stall.jamBuka} – ${stall.jamTutup}` : 'Jam buka belum diatur'
const clearFilters = () => { query.value = ''; activeStatus.value = 'ALL'; activeBlock.value = 'ALL'; sel.value = null }
</script>

<template>
  <div class="market-map-page">
    <header class="map-page-heading">
      <p class="map-eyebrow"><span></span> JELAJAHI PASAR</p>
      <h1>Peta pasar</h1>
      <p class="map-intro">Temukan lokasi lapak, kenali pedagang, dan lihat komoditas yang tersedia di setiap blok.</p>
    </header>

    <section class="market-overview" aria-label="Ringkasan kondisi pasar">
      <div class="overview-item"><span class="overview-mark total-mark" aria-hidden="true"></span><div><strong>{{ stalls.length }}</strong><span>Total lapak</span></div></div>
      <div class="overview-item"><span class="overview-mark open-mark" aria-hidden="true"></span><div><strong>{{ countStatus('AVAILABLE') }}</strong><span>Lapak kosong</span></div></div>
      <div class="overview-item"><span class="overview-mark rented-mark" aria-hidden="true"></span><div><strong>{{ countStatus('BOOKED') }}</strong><span>Sedang disewa</span></div></div>
      <div class="overview-scope"><span class="scope-dot"></span>3 blok pasar</div>
    </section>

    <section class="map-filter-panel" aria-label="Cari dan filter lapak">
      <label class="map-search">
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.8" cy="8.8" r="5.8"></circle><path d="m13.2 13.2 4 4"></path></svg>
        <input v-model="query" type="search" placeholder="Cari kode, pedagang, atau barang..." aria-label="Cari lapak">
        <button v-if="query" class="clear-search" type="button" aria-label="Hapus pencarian" @click="query = ''">×</button>
      </label>
      <div class="filter-divider" aria-hidden="true"></div>
      <div class="filter-blocks" role="group" aria-label="Filter blok">
        <span class="filter-label">Blok</span>
        <button v-for="block in blocks" :key="block" type="button" :class="['block-filter', { active: activeBlock === block }]" :aria-pressed="activeBlock === block" @click="activeBlock = block; sel = null">
          {{ block === 'ALL' ? 'Semua' : block }}
        </button>
      </div>
      <div class="filter-status" role="group" aria-label="Filter status lapak">
        <button v-for="filter in statusFilters" :key="filter.value" type="button" :class="['status-filter', { active: activeStatus === filter.value }]" :aria-pressed="activeStatus === filter.value" @click="activeStatus = filter.value; sel = null">
          <span v-if="filter.value !== 'ALL'" :class="['filter-indicator', statusTone(filter.value)]" aria-hidden="true"></span>{{ filter.label }}
        </button>
      </div>
    </section>

    <div class="map-workspace">
      <section class="map-panel" aria-label="Denah interaktif pasar">
        <header class="map-panel-heading">
          <div><h2>Denah lapak</h2><p>{{ filteredStalls.length }} dari {{ stalls.length }} lapak ditampilkan</p></div>
          <span class="map-live-label"><i></i> Peta interaktif</span>
        </header>
        <StallMap :stalls="stalls" :filter="stall => filteredStalls.some(item => item.id === stall.id)" :selected="sel" :dark-theme="themePreset === 'emerald-dark'" scroll-hint entrance-arrows @select="sel = $event" />
        <div class="map-help"><span class="help-icon" aria-hidden="true">↖</span><p>Pilih salah satu lapak pada denah untuk melihat informasi lengkapnya.</p></div>
        <div v-if="!filteredStalls.length" class="map-empty-overlay" role="status">
          <div class="empty-map-icon" aria-hidden="true">⌕</div><strong>Lapak tidak ditemukan</strong><span>Coba ubah kata kunci atau filter pencarian.</span>
          <button class="clear-filters" type="button" @click="clearFilters">Atur ulang filter</button>
        </div>
      </section>

      <aside class="stall-detail-panel" :class="{ 'has-selected-stall': !!sel }" aria-live="polite" aria-label="Detail lapak terpilih">
        <template v-if="sel">
          <div class="detail-panel-topline"><span>DETAIL LAPAK</span><button class="detail-dismiss" type="button" aria-label="Hapus pilihan lapak" @click="sel = null">×</button></div>
          <div class="selected-stall-heading">
            <span class="selected-stall-code">{{ sel.kode }}</span>
            <span :class="['stall-status', statusTone(sel.status)]"><i></i>{{ statusName(sel.status) }}</span>
          </div>
          <h2 class="stall-owner">{{ sel.nama || (sel.status === 'AVAILABLE' ? 'Lapak kosong' : 'Informasi pedagang belum tersedia') }}</h2>
          <p class="stall-subtitle">{{ TIPE[sel.tipe] || 'Lapak pasar' }} <span>·</span> {{ sel.lokasi }}</p>

          <div class="detail-divider"></div>
          <section class="detail-section">
            <div class="detail-section-heading"><h3>Komoditas</h3><span>{{ sel.barang?.length || 0 }} jenis</span></div>
            <div v-if="sel.barang?.length" class="stall-commodities"><span v-for="item in sel.barang" :key="item">{{ item }}</span></div>
            <p v-else class="detail-empty">Belum ada komoditas yang tercatat untuk lapak ini.</p>
          </section>

          <section class="detail-section operating-hours">
            <div class="detail-section-heading"><h3>Jam operasional</h3></div>
            <div class="hours-card"><strong>{{ openingHours(sel) }}</strong><span>{{ openingDays(sel) }}</span></div>
          </section>
          <section v-if="sel.fotoLapak?.length" class="detail-section stall-photos">
            <div class="detail-section-heading"><h3>Foto lapak</h3><span>{{ sel.fotoLapak.length }} foto</span></div>
            <div class="photo-grid"><img v-for="(photo, index) in sel.fotoLapak" :key="`${sel.kode}-${index}`" :src="photo" :alt="`Foto lapak ${sel.kode} ${index + 1}`"></div>
          </section>

          <div class="detail-location"><span class="location-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M16 8.3c0 4.2-6 9.2-6 9.2S4 12.5 4 8.3a6 6 0 1 1 12 0Z"></path><circle cx="10" cy="8" r="2"></circle></svg></span><div><span>Lokasi di pasar</span><strong>{{ sel.lokasi }}</strong></div></div>
        </template>
        <div v-else class="detail-empty-state">
          <div class="empty-state-illustration" aria-hidden="true">
            <svg viewBox="0 0 112 100"><path d="M15 81h82M23 81V42h66v39M19 42h74L84 25H28L19 42Z"/><path d="M25 42v8h62v-8M34 50v31m22-31v31m22-31v31M33 25v-9h14v9m18 0v-9h14v9"/><circle cx="56" cy="65" r="5"/></svg>
          </div>
          <span class="empty-state-kicker">PETA PASAR</span>
          <h2>Pilih lapak untuk mulai</h2>
          <p>Ketuk area lapak pada denah untuk melihat lokasi, status, komoditas, jam operasional, dan foto lapaknya.</p>
          <div class="empty-state-hint"><span>01</span> Pilih lapak berwarna di denah</div>
          <div class="empty-state-hint"><span>02</span> Detailnya tampil di sini</div>
        </div>
      </aside>
    </div>
    <p class="map-footnote">Informasi lapak mengikuti data pasar yang tersedia saat ini.</p>
  </div>
</template>

<style scoped>
.market-map-page { --map-border: #e3e9e1; display: grid; gap: 20px; }
.map-page-heading { padding: 2px 0 1px; }
.map-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--daun-dark); font-size: .68rem; font-weight: 700; letter-spacing: .12em; }
.map-eyebrow span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.map-page-heading h1 { font-size: clamp(2rem, 3.2vw, 2.7rem); letter-spacing: -.04em; }
.map-intro { max-width: 62ch; margin-top: 7px; color: var(--ink2); font-size: .92rem; }
.market-overview { display: flex; min-height: 76px; align-items: center; gap: 0; padding: 11px 18px; border: 1px solid var(--map-border); border-radius: 14px; background: #fff; }
.overview-item { display: flex; min-width: 150px; align-items: center; gap: 10px; padding: 0 21px; border-right: 1px solid var(--map-border); }
.overview-item:first-child { padding-left: 4px; }
.overview-item > div { display: grid; gap: 1px; }
.overview-item strong { color: var(--ink-strong); font: 700 1.15rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.overview-item div span { color: var(--ink2); font-size: .75rem; }
.overview-mark { width: 9px; height: 9px; border-radius: 50%; }
.total-mark { background: #849584; }
.open-mark { background: var(--kosong-bar); }
.rented-mark { background: var(--disewa-bar); }
.overview-scope { display: flex; align-items: center; gap: 7px; margin-left: auto; padding-left: 18px; color: var(--ink2); font-size: .79rem; }
.scope-dot { width: 6px; height: 6px; border-radius: 50%; background: #98a596; }
.map-filter-panel { display: flex; min-width: 0; align-items: center; gap: 12px; padding: 11px 13px; border: 1px solid var(--map-border); border-radius: 14px; background: #fff; }
.map-search { display: flex; min-width: 210px; height: 40px; flex: 1 1 240px; align-items: center; gap: 9px; padding: 0 11px; border: 1px solid var(--line); border-radius: 9px; background: #fbfcfa; }
.map-search svg { width: 17px; height: 17px; flex: none; fill: none; stroke: #829083; stroke-linecap: round; stroke-width: 1.6; }
.map-search input { width: 100%; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--ink-strong); font-size: .82rem; }
.map-search input::placeholder { color: #929d92; }
.map-search input::-webkit-search-cancel-button { display: none; }
.clear-search { width: 24px; height: 24px; flex: none; padding: 0; border: 0; border-radius: 50%; background: #edf1eb; color: var(--ink2); font-size: 1.1rem; line-height: 1; }
.filter-divider { width: 1px; height: 29px; flex: none; background: var(--map-border); }
.filter-blocks, .filter-status { display: flex; flex: none; align-items: center; gap: 4px; }
.filter-label { margin-right: 3px; color: var(--ink2); font-size: .76rem; }
.block-filter, .status-filter { display: inline-flex; min-height: 32px; align-items: center; justify-content: center; gap: 6px; padding: 5px 9px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: #69766b; font-size: .75rem; font-weight: 550; white-space: nowrap; }
.block-filter { min-width: 31px; }
.block-filter.active, .status-filter.active { border-color: var(--kosong-bar); background: var(--kosong-bg); color: var(--ink); font-weight: 650; }
.filter-status { padding-left: 8px; border-left: 1px solid var(--map-border); }
.filter-indicator { width: 7px; height: 7px; border-radius: 50%; }
.filter-indicator.available { background: var(--kosong-bar); }
.filter-indicator.booked { background: var(--disewa-bar); }
.filter-indicator.closed { background: var(--tutup-bar); }
.map-workspace { display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 350px); align-items: stretch; gap: 18px; }
.map-panel, .stall-detail-panel { position: relative; min-width: 0; overflow: hidden; border: 1px solid var(--map-border); border-radius: 16px; background: #fff; }
.map-panel { padding: 0 17px 14px; }
.map-panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 3px 12px; }
.map-panel-heading h2 { font-size: 1rem; letter-spacing: -.015em; }
.map-panel-heading p { margin-top: 2px; color: var(--ink2); font-size: .74rem; }
.map-live-label { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid var(--kosong-bg); border-radius: 999px; background: var(--kosong-bg); color: var(--ink); font-size: .68rem; }
.map-live-label i { width: 6px; height: 6px; border-radius: 50%; background: var(--kosong-bar); }
.map-help { display: flex; align-items: center; gap: 8px; margin: 10px 3px 0; color: var(--ink2); }
.map-help p { font-size: .74rem; }
.help-icon { display: grid; width: 20px; height: 20px; flex: none; place-items: center; border: 1px solid var(--line); border-radius: 50%; color: var(--daun-dark); font-size: .75rem; }
.map-empty-overlay { position: absolute; inset: 62px 0 35px; display: grid; align-content: center; justify-items: center; gap: 7px; background: rgb(255 255 255 / 92%); text-align: center; }
.empty-map-icon { color: var(--daun); font-size: 2.2rem; line-height: 1; }
.map-empty-overlay strong { color: var(--ink-strong); font-size: .9rem; }
.map-empty-overlay > span { color: var(--ink2); font-size: .8rem; }
.clear-filters { margin-top: 4px; padding: 7px 11px; border: 1px solid var(--line-strong); border-radius: 8px; background: white; color: var(--daun-dark); font-size: .78rem; font-weight: 600; }
.stall-detail-panel { min-height: 450px; padding: 21px 20px; }
.stall-detail-panel.has-selected-stall::before { position: absolute; top: 0; bottom: 0; left: 0; width: 4px; background: var(--select); content: ''; }
.detail-panel-topline { display: flex; align-items: center; justify-content: space-between; color: #89948a; font-size: .65rem; font-weight: 700; letter-spacing: .1em; }
.detail-dismiss { width: 29px; height: 29px; padding: 0; border: 1px solid var(--line); border-radius: 50%; background: #fff; color: var(--ink2); font-size: 1.15rem; line-height: 1; }
.selected-stall-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 17px; }
.selected-stall-code { padding: 5px 9px; border: 1px solid var(--kosong-bg); border-radius: 7px; background: var(--kosong-bg); color: var(--ink); font-size: .77rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.stall-status { display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid transparent; border-radius: 999px; font-size: .7rem; font-weight: 650; }
.stall-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.stall-status.available { background: var(--kosong-bg); color: var(--ink); }
.stall-status.available i { background: var(--kosong-bar); }
.stall-status.booked { background: var(--disewa-bg); color: var(--ink); }
.stall-status.booked i { background: var(--disewa-bar); }
.stall-status.closed { background: var(--tutup-bg); color: var(--ink); }
.stall-status.closed i { background: var(--tutup-bar); }
.stall-owner { margin-top: 12px; overflow-wrap: anywhere; font-size: 1.42rem; letter-spacing: -.035em; }
.stall-subtitle { margin-top: 5px; color: var(--ink2); font-size: .8rem; }
.stall-subtitle span { padding-inline: 3px; color: #a0aaa0; }
.detail-divider { height: 1px; margin: 19px 0; background: var(--map-border); }
.detail-section-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
.detail-section-heading h3 { font: 650 .85rem var(--f-b); letter-spacing: 0; }
.detail-section-heading > span { color: var(--ink2); font-size: .72rem; }
.stall-commodities { display: flex; flex-wrap: wrap; gap: 7px; }
.stall-commodities span { padding: 6px 9px; border: 1px solid #e2e9df; border-radius: 999px; background: #f5f8f3; color: #455849; font-size: .74rem; }
.detail-empty { color: var(--ink2); font-size: .78rem; }
.operating-hours, .stall-photos { margin-top: 21px; }
.hours-card { display: grid; gap: 4px; padding: 13px 14px; border: 1px solid #dce8da; border-radius: 12px; background: var(--daun-soft); }
.hours-card strong { color: var(--daun-dark); font-size: .95rem; }
.hours-card span { color: var(--ink2); font-size: .72rem; line-height: 1.4; }
.photo-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.photo-grid img { width: 100%; aspect-ratio: 1; border-radius: 8px; object-fit: cover; }
.detail-location { display: flex; align-items: center; gap: 9px; margin-top: 15px; }
.location-icon { display: grid; width: 32px; height: 32px; flex: none; place-items: center; border-radius: 10px; background: #f2f4ef; }
.location-icon svg { width: 17px; fill: none; stroke: #657665; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.4; }
.detail-location > div { display: grid; gap: 1px; }
.detail-location > div span { color: var(--ink2); font-size: .69rem; }
.detail-location > div strong { color: var(--ink); font-size: .77rem; font-weight: 600; }
.detail-empty-state { display: flex; height: 100%; min-height: 405px; flex-direction: column; align-items: flex-start; justify-content: center; padding: 4px 2px; }
.empty-state-illustration { display: grid; width: 75px; height: 75px; place-items: center; margin-bottom: 20px; border: 1px solid #e3ebe0; border-radius: 22px; background: #f4f8f2; }
.empty-state-illustration svg { width: 57px; fill: none; stroke: #58805b; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.empty-state-kicker { color: var(--daun-dark); font-size: .63rem; font-weight: 700; letter-spacing: .11em; }
.detail-empty-state h2 { margin-top: 5px; font-size: 1.32rem; letter-spacing: -.03em; }
.detail-empty-state > p { max-width: 30ch; margin-top: 7px; color: var(--ink2); font-size: .81rem; }
.empty-state-hint { display: flex; align-items: center; gap: 9px; margin-top: 17px; color: #667368; font-size: .75rem; }
.empty-state-hint + .empty-state-hint { margin-top: 9px; }
.empty-state-hint span { color: #94a093; font-size: .67rem; font-variant-numeric: tabular-nums; }
.map-footnote { color: #89948a; font-size: .72rem; }
@media (hover: hover) and (pointer: fine) {
  .block-filter:hover, .status-filter:hover { background: var(--kosong-bg); color: var(--ink); }
  .detail-dismiss:hover, .clear-search:hover { background: var(--raised); color: var(--ink-strong); }
  .clear-filters:hover { background: var(--daun-soft); }
}
@media (max-width: 1200px) {
  .map-filter-panel { flex-wrap: wrap; }
  .map-search { flex-basis: 100%; }
  .filter-divider { display: none; }
  .filter-status { margin-left: auto; padding-left: 0; border-left: 0; }
}
@media (max-width: 980px) {
  .map-workspace { grid-template-columns: minmax(0, 1fr) minmax(270px, 310px); gap: 13px; }
  .stall-detail-panel { padding-inline: 16px; }
  .overview-item { min-width: 130px; padding-inline: 15px; }
}
@media (max-width: 720px) {
  .market-map-page { gap: 15px; }
  .market-overview { min-height: 68px; padding-inline: 10px; }
  .overview-item { min-width: 0; flex: 1; gap: 7px; padding-inline: 9px; }
  .overview-item strong { font-size: 1.05rem; }
  .overview-item div span { font-size: .68rem; }
  .overview-mark { width: 7px; height: 7px; }
  .overview-scope { display: none; }
  .map-workspace { grid-template-columns: minmax(0, 1fr); }
  .stall-detail-panel { min-height: 0; }
  .detail-empty-state { min-height: 280px; }
  .filter-status { width: 100%; justify-content: flex-start; overflow-x: auto; padding: 7px 0 0; border-top: 1px solid var(--map-border); }
  .status-filter { min-height: 34px; }
  .map-panel { padding-inline: 11px; }
}
@media (max-width: 460px) {
  .map-page-heading h1 { font-size: 2rem; }
  .map-intro { font-size: .84rem; }
  .market-overview { padding-inline: 6px; }
  .overview-item { gap: 5px; padding-inline: 7px; }
  .overview-item strong { font-size: .98rem; }
  .overview-item div span { font-size: .64rem; }
  .map-filter-panel { gap: 8px; padding: 9px; }
  .filter-blocks { gap: 2px; }
  .filter-label { font-size: .72rem; }
  .block-filter { min-width: 29px; padding-inline: 7px; }
  .detail-empty-state { min-height: 250px; }
}
</style>
