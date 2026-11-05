<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { rupiah } from '@/services/mock'

const query = ref('')
const selectedName = ref(db.riwayat[0]?.nama || '')
const displayMode = ref('grafik')
const weekdayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const visibleHistory = computed(() => {
  const term = query.value.trim().toLocaleLowerCase('id')
  return db.riwayat.filter(item => !term || item.nama.toLocaleLowerCase('id').includes(term))
})
const selectedHistory = computed(() => visibleHistory.value.find(item => item.nama === selectedName.value) || visibleHistory.value[0] || null)
const trend = computed(() => selectedHistory.value?.trend || [])
const currentPrice = computed(() => trend.value.at(-1) ?? selectedHistory.value?.harga ?? 0)
const previousPrice = computed(() => trend.value.length > 1 ? trend.value.at(-2) : currentPrice.value)
const priceChange = computed(() => currentPrice.value - previousPrice.value)
const changePercent = computed(() => previousPrice.value ? priceChange.value / previousPrice.value * 100 : 0)
const changeTone = computed(() => priceChange.value > 0 ? 'rise' : priceChange.value < 0 ? 'fall' : 'steady')
const movementLabel = computed(() => priceChange.value > 0 ? 'Naik' : priceChange.value < 0 ? 'Turun' : 'Stabil')
const averagePrice = computed(() => trend.value.length ? Math.round(trend.value.reduce((sum, value) => sum + value, 0) / trend.value.length) : currentPrice.value)
const maxPrice = computed(() => trend.value.length ? Math.max(...trend.value) : 0)
const minPrice = computed(() => trend.value.length ? Math.min(...trend.value) : 0)
const maxIncrease = computed(() => Math.max(0, ...db.riwayat.map(item => item.trend?.at(-1) - item.trend?.at(-2) || 0)))
const maxDecrease = computed(() => Math.min(0, ...db.riwayat.map(item => item.trend?.at(-1) - item.trend?.at(-2) || 0)))
const risingCount = computed(() => db.riwayat.filter(item => (item.trend?.at(-1) || 0) > (item.trend?.at(-2) || 0)).length)
const fallingCount = computed(() => db.riwayat.filter(item => (item.trend?.at(-1) || 0) < (item.trend?.at(-2) || 0)).length)
const categoryFor = item => db.komoditas.find(commodity => commodity.nama === item?.nama)?.kat || 'Komoditas pasar'
const dayName = index => weekdayNames[index % weekdayNames.length]
const deltaAt = index => index ? trend.value[index] - trend.value[index - 1] : 0
const formatDelta = value => value > 0 ? '+' + rupiah(value) : value < 0 ? '−' + rupiah(Math.abs(value)) : rupiah(0)
const chartPoints = computed(() => {
  const values = trend.value
  if (!values.length) return []
  const left = 54
  const right = 690
  const top = 26
  const bottom = 190
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low || Math.max(high * 0.08, 1)
  return values.map((value, index) => ({
    x: values.length === 1 ? (left + right) / 2 : left + index / (values.length - 1) * (right - left),
    y: top + (high - value + (high === low ? span / 2 : 0)) / span * (bottom - top),
    value,
    label: dayName(index)
  }))
})
const linePath = computed(() => chartPoints.value.map((point, index) => (index ? 'L ' : 'M ') + point.x + ' ' + point.y).join(' '))
const areaPath = computed(() => {
  if (!chartPoints.value.length) return ''
  const first = chartPoints.value[0]
  const last = chartPoints.value.at(-1)
  return linePath.value + ' L ' + last.x + ' 200 L ' + first.x + ' 200 Z'
})
const axisTicks = computed(() => {
  if (!trend.value.length) return []
  if (minPrice.value === maxPrice.value) return [minPrice.value]
  return [maxPrice.value, Math.round((maxPrice.value + minPrice.value) / 2), minPrice.value]
})
</script>

<template>
  <main class="price-history-page">
    <header class="history-heading">
      <div><p class="history-eyebrow"><span></span> PANTAUAN PASAR</p><h1>Riwayat harga</h1><p>Amati perubahan harga komoditas dari hari ke hari.</p></div>
      <div class="period-stamp"><span>PERIODE DATA</span><strong>7 hari terakhir</strong></div>
    </header>

    <section class="history-overview" aria-label="Ringkasan perubahan harga">
      <div><span>Komoditas dipantau</span><strong>{{ db.riwayat.length }}</strong></div>
      <div><span>Harga meningkat</span><strong class="rise-text">{{ risingCount }}</strong></div>
      <div><span>Harga menurun</span><strong class="fall-text">{{ fallingCount }}</strong></div>
      <div><span>Kenaikan tertinggi</span><strong>{{ maxIncrease ? '+' + rupiah(maxIncrease) : '—' }}</strong></div>
      <div><span>Penurunan tertinggi</span><strong>{{ maxDecrease ? '−' + rupiah(Math.abs(maxDecrease)) : '—' }}</strong></div>
    </section>

    <section class="history-workspace" aria-label="Detail riwayat harga">
      <aside class="history-rail">
        <header><div><h2>Pilih komoditas</h2><p>{{ visibleHistory.length }} komoditas</p></div></header>
        <label class="history-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="query" type="search" placeholder="Cari komoditas…" aria-label="Cari komoditas"></label>
        <div v-if="visibleHistory.length" class="history-list">
          <button v-for="item in visibleHistory" :key="item.nama" type="button" class="history-item" :class="{ active: selectedHistory?.nama === item.nama }" :aria-pressed="selectedHistory?.nama === item.nama" @click="selectedName = item.nama">
            <span class="history-item-copy"><strong>{{ item.nama }}</strong><small>{{ categoryFor(item) }}</small></span>
            <span class="history-item-price"><b>{{ rupiah(item.trend?.at(-1) ?? item.harga) }}</b><small :class="(item.delta || 0) > 0 ? 'rise-text' : (item.delta || 0) < 0 ? 'fall-text' : ''">{{ (item.delta || 0) > 0 ? '↑ ' : (item.delta || 0) < 0 ? '↓ ' : '' }}{{ formatDelta(item.delta || 0) }}</small></span>
          </button>
        </div>
        <p v-else class="history-empty-list">Komoditas tidak ditemukan.</p>
      </aside>

      <section v-if="selectedHistory" class="history-detail">
        <header class="selected-history-heading">
          <div><p class="selected-category">{{ categoryFor(selectedHistory) }}</p><h2>{{ selectedHistory.nama }}</h2><p>Pergerakan harga tercatat selama tujuh hari.</p></div>
          <div class="latest-price"><span>HARGA TERBARU</span><strong>{{ rupiah(currentPrice) }}</strong><small :class="['change-indicator', changeTone]">{{ movementLabel }} {{ formatDelta(priceChange) }} <i>({{ changePercent > 0 ? '+' : '' }}{{ changePercent.toFixed(1) }}%)</i></small></div>
        </header>
        <div class="history-metrics">
          <div><span>Rata-rata 7 hari</span><strong>{{ rupiah(averagePrice) }}</strong></div>
          <div><span>Harga tertinggi</span><strong>{{ rupiah(maxPrice) }}</strong></div>
          <div><span>Harga terendah</span><strong>{{ rupiah(minPrice) }}</strong></div>
          <div><span>Rentang harga</span><strong>{{ rupiah(maxPrice - minPrice) }}</strong></div>
        </div>

        <section class="trend-panel">
          <header class="trend-heading"><div><h3>Tren harga</h3><p>Perubahan harian dalam rupiah per satuan.</p></div><div class="view-toggle" role="group" aria-label="Tampilan riwayat"><button type="button" :class="{ active: displayMode === 'grafik' }" :aria-pressed="displayMode === 'grafik'" @click="displayMode = 'grafik'">Grafik</button><button type="button" :class="{ active: displayMode === 'tabel' }" :aria-pressed="displayMode === 'tabel'" @click="displayMode = 'tabel'">Tabel</button></div></header>
          <div v-if="displayMode === 'grafik' && trend.length" class="chart-wrap">
            <svg class="price-chart" viewBox="0 0 720 240" role="img" :aria-label="'Grafik tren harga ' + selectedHistory.nama + ' selama tujuh hari'">
              <g v-for="(tick, index) in axisTicks" :key="tick + '-' + index"><line x1="54" :y1="26 + index * (164 / Math.max(axisTicks.length - 1, 1))" x2="690" :y2="26 + index * (164 / Math.max(axisTicks.length - 1, 1))"></line><text x="0" :y="30 + index * (164 / Math.max(axisTicks.length - 1, 1))">{{ rupiah(tick) }}</text></g>
              <path v-if="chartPoints.length > 1" class="chart-area" :d="areaPath"></path><path v-if="chartPoints.length > 1" class="chart-line" :d="linePath"></path>
              <g v-for="(point, index) in chartPoints" :key="point.label + index"><circle :cx="point.x" :cy="point.y" r="4"></circle><text class="day-label" :x="point.x" y="224">{{ point.label }}</text><text class="point-value" :x="point.x" :y="point.y - 11">{{ rupiah(point.value) }}</text></g>
            </svg>
          </div>
          <div v-else-if="displayMode === 'tabel' && trend.length" class="trend-table-wrap"><table class="trend-table"><thead><tr><th>Hari</th><th>Harga</th><th>Perubahan</th><th>Arah</th></tr></thead><tbody><tr v-for="(value, index) in trend" :key="dayName(index)"><td>{{ dayName(index) }}</td><td>{{ rupiah(value) }}</td><td :class="deltaAt(index) > 0 ? 'rise-text' : deltaAt(index) < 0 ? 'fall-text' : ''">{{ index ? formatDelta(deltaAt(index)) : '—' }}</td><td><span v-if="index" :class="['trend-direction', deltaAt(index) > 0 ? 'rise' : deltaAt(index) < 0 ? 'fall' : 'steady']">{{ deltaAt(index) > 0 ? 'Naik' : deltaAt(index) < 0 ? 'Turun' : 'Stabil' }}</span><span v-else class="trend-direction steady">Awal periode</span></td></tr></tbody></table></div>
          <div v-else class="trend-empty">Belum ada data tren untuk komoditas ini.</div>
        </section>
        <p class="history-note"><span aria-hidden="true">i</span> Harga terbaru dibandingkan dengan hari sebelumnya. Kenaikan dan penurunan menunjukkan arah perubahan, bukan penilaian kualitas harga.</p>
      </section>
      <section v-else class="history-empty-state"><h2>Belum ada riwayat harga</h2><p>Data tren akan muncul setelah tersedia dalam katalog riwayat.</p></section>
    </section>
  </main>
</template>

<style scoped>
.price-history-page { --history-ink:#293c2e; --history-line:#e3e9e1; display:grid; gap:17px; width:100%; max-width:1280px; margin:0 auto; }
.history-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; }.history-eyebrow { display:flex; align-items:center; gap:8px; margin:0 0 7px; color:#6f826f; font-size:.64rem; font-weight:750; letter-spacing:.1em; }.history-eyebrow span { width:7px; height:7px; border-radius:50%; background:#719270; }.history-heading h1 { margin:0; color:var(--history-ink); font-size:clamp(1.8rem,3vw,2.35rem); }.history-heading > div:first-child > p:last-child { margin-top:6px; color:#788479; font-size:.8rem; }.period-stamp { display:grid; gap:4px; padding:8px 11px; border:1px solid var(--history-line); border-radius:8px; background:#fff; }.period-stamp span { color:#929b92; font-size:.52rem; font-weight:750; letter-spacing:.07em; }.period-stamp strong { color:#566858; font-size:.68rem; font-weight:650; }
.history-overview { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); overflow:hidden; border:1px solid var(--history-line); border-radius:10px; background:#fff; }.history-overview > div { display:grid; gap:4px; padding:11px 14px; border-right:1px solid #edf0eb; }.history-overview > div:last-child { border:0; }.history-overview span { color:#849085; font-size:.6rem; }.history-overview strong { color:#435646; font-size:.92rem; font-variant-numeric:tabular-nums; }.rise-text { color:#a0783c !important; }.fall-text { color:#557b58 !important; }
.history-workspace { display:grid; grid-template-columns:minmax(240px,290px) minmax(0,1fr); min-height:620px; overflow:hidden; border:1px solid var(--history-line); border-radius:12px; background:#fff; }.history-rail { display:grid; grid-template-rows:auto auto minmax(0,1fr); min-height:0; border-right:1px solid var(--history-line); background:#fafbf9; }.history-rail > header { padding:15px 14px 10px; }.history-rail h2 { color:#3c503f; font-size:.9rem; }.history-rail > header p { margin-top:3px; color:#899389; font-size:.62rem; }.history-search { display:flex; min-height:34px; align-items:center; gap:7px; margin:0 11px 9px; padding:0 8px; border:1px solid #e0e6de; border-radius:6px; background:#fff; }.history-search:focus-within { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.history-search svg { width:14px; height:14px; flex:none; fill:none; stroke:#879187; stroke-width:1.6; stroke-linecap:round; }.history-search input { width:100%; min-width:0; border:0; outline:0; background:transparent; color:#3b4d3d; font-size:.67rem; }.history-list { overflow:auto; max-height:570px; padding:4px 7px; }.history-item { display:flex; width:100%; min-height:54px; align-items:center; justify-content:space-between; gap:8px; padding:7px 8px; border:1px solid transparent; border-radius:6px; background:transparent; text-align:left; cursor:pointer; }.history-item:hover { background:#f1f5ef; }.history-item.active { border-color:#dce7d9; background:#edf4eb; }.history-item-copy,.history-item-price { display:grid; min-width:0; gap:3px; }.history-item-copy strong { overflow:hidden; color:#425444; font-size:.67rem; font-weight:650; text-overflow:ellipsis; white-space:nowrap; }.history-item-copy small { color:#8b958b; font-size:.56rem; }.history-item-price { flex:none; justify-items:end; }.history-item-price b { color:#516653; font-size:.64rem; font-variant-numeric:tabular-nums; }.history-item-price small { color:#899389; font-size:.54rem; }.history-empty-list { padding:20px 12px; color:#839084; font-size:.67rem; text-align:center; }
.history-detail { display:grid; align-content:start; gap:14px; min-width:0; padding:18px 20px; }.selected-history-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }.selected-category { margin-bottom:4px; color:#7c8a7c; font-size:.6rem; }.selected-history-heading h2 { color:#304534; font-size:1.2rem; }.selected-history-heading > div:first-child > p:last-child { margin-top:4px; color:#849085; font-size:.67rem; }.latest-price { display:grid; justify-items:end; gap:4px; }.latest-price > span { color:#8b958b; font-size:.52rem; font-weight:750; letter-spacing:.07em; }.latest-price > strong { color:#3c6040; font-size:1.3rem; font-variant-numeric:tabular-nums; }.change-indicator { font-size:.59rem; font-weight:650; }.change-indicator i { font-style:normal; font-weight:500; }.change-indicator.rise { color:#9a793d; }.change-indicator.fall { color:#557b58; }.change-indicator.steady { color:#788479; }
.history-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); overflow:hidden; border:1px solid #e5ebe3; border-radius:8px; background:#fafbf9; }.history-metrics > div { display:grid; gap:4px; padding:10px 11px; border-right:1px solid #e7ece5; }.history-metrics > div:last-child { border:0; }.history-metrics span { color:#879187; font-size:.57rem; }.history-metrics strong { overflow:hidden; color:#516453; font-size:.68rem; font-variant-numeric:tabular-nums; text-overflow:ellipsis; white-space:nowrap; }
.trend-panel { overflow:hidden; border:1px solid #e5ebe3; border-radius:9px; background:#fff; }.trend-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:12px 13px; border-bottom:1px solid #edf0eb; }.trend-heading h3 { color:#465849; font-size:.78rem; }.trend-heading p { margin-top:3px; color:#899389; font-size:.6rem; }.view-toggle { display:flex; padding:2px; border:1px solid #e4e9e2; border-radius:6px; background:#f7f9f6; }.view-toggle button { min-height:26px; padding:4px 8px; border:0; border-radius:4px; background:transparent; color:#7e897f; font-size:.59rem; }.view-toggle button.active { background:#fff; color:#4f7052; box-shadow:0 0 0 1px #e2e8df; }
.chart-wrap { padding:10px 12px 4px; }.price-chart { display:block; width:100%; height:auto; overflow:visible; }.price-chart line { stroke:#edf0eb; stroke-width:1; }.price-chart g > text { fill:#899389; font-size:11px; }.price-chart .chart-area { fill:#edf4eb; }.price-chart .chart-line { fill:none; stroke:#648866; stroke-width:3; stroke-linecap:round; stroke-linejoin:round; }.price-chart circle { fill:#fff; stroke:#648866; stroke-width:2.5; }.price-chart .day-label { text-anchor:middle; }.price-chart .point-value { fill:#566a57; font-size:10px; text-anchor:middle; }
.trend-table-wrap { overflow-x:auto; }.trend-table { width:100%; border-collapse:collapse; text-align:left; }.trend-table th { padding:9px 12px; color:#899389; font-size:.6rem; font-weight:600; }.trend-table td { padding:9px 12px; border-top:1px solid #edf0eb; color:#536455; font-size:.64rem; font-variant-numeric:tabular-nums; }.trend-table th:nth-child(n+2),.trend-table td:nth-child(n+2) { text-align:right; }.trend-direction { display:inline-flex; padding:3px 6px; border-radius:4px; font-size:.55rem; }.trend-direction.rise { background:#faf2e5; color:#8f713d; }.trend-direction.fall { background:#edf4eb; color:#547957; }.trend-direction.steady { background:#f1f4f0; color:#778477; }.trend-empty { padding:25px 12px; color:#879187; font-size:.66rem; text-align:center; }.history-note { display:flex; gap:6px; color:#899389; font-size:.59rem; line-height:1.45; }.history-note span { color:#728a72; font-weight:750; }.history-empty-state { display:grid; align-content:center; justify-items:center; gap:8px; min-height:400px; text-align:center; }.history-empty-state h2 { color:#435546; font-size:1rem; }.history-empty-state p { color:#879187; font-size:.7rem; }
@media (max-width:900px) { .history-overview { grid-template-columns:repeat(3,minmax(0,1fr)); }.history-overview > div:nth-child(3) { border-right:0; }.history-overview > div:nth-child(n+4) { border-top:1px solid #edf0eb; } }
@media (max-width:680px) { .price-history-page { gap:13px; }.history-heading { align-items:flex-start; flex-direction:column; gap:12px; }.history-overview { grid-template-columns:repeat(2,minmax(0,1fr)); }.history-overview > div:nth-child(odd) { border-right:1px solid #edf0eb; }.history-overview > div:nth-child(even) { border-right:0; }.history-overview > div:nth-child(n+3) { border-top:1px solid #edf0eb; }.history-workspace { grid-template-columns:1fr; }.history-rail { border-right:0; border-bottom:1px solid var(--history-line); }.history-list { display:grid; grid-template-columns:1fr 1fr; max-height:240px; }.history-detail { padding:13px; }.history-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }.history-metrics > div:nth-child(2) { border-right:0; }.history-metrics > div:nth-child(n+3) { border-top:1px solid #e7ece5; }.chart-wrap { overflow-x:auto; }.price-chart { min-width:570px; } }
@media (max-width:420px) { .history-list { grid-template-columns:1fr; }.selected-history-heading { flex-direction:column; }.latest-price { justify-items:start; }.trend-heading { align-items:flex-start; flex-direction:column; }.trend-table { min-width:480px; } }
</style>
