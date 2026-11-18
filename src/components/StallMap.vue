<script setup>
const props = defineProps({ stalls: Array, selected: Object, filter: Function, legendMode: String, selectedColor: String, legendTop: Boolean, scrollHint: Boolean, entranceArrows: Boolean })
const emit = defineEmits(['select'])
const selectedFill = props.selectedColor || '#dbeafe'
const selectedAccent = '#2563eb'
const selectedStroke = '#1d4ed8'
const fill = stall => props.selected?.id === stall.id ? selectedFill : stall.isMyApplication ? '#dce8f5' : stall.isPaymentPending ? '#ffedc6' : stall.isOwned ? '#e4f0e2' : ({ AVAILABLE: '#e1eee0', BOOKED: '#fff1cf', NOT_AVAILABLE: '#e9ede8' })[stall.status]
const accent = stall => props.selected?.id === stall.id ? selectedAccent : stall.isMyApplication ? '#5277a4' : stall.isPaymentPending ? '#b7792d' : stall.isOwned ? '#39744f' : ({ AVAILABLE: '#5d8a5c', BOOKED: '#bb8d34', NOT_AVAILABLE: '#929d92' })[stall.status]
const dim = stall => props.filter && !props.filter(stall)
</script>

<template>
  <div class="market-map-card" :class="{ 'legend-top': legendTop }">
    <footer class="map-legend" aria-label="Keterangan peta lapak">
      <template v-if="legendMode === 'owned'">
        <span class="legend-title">LOKASI USAHA ANDA</span>
        <span class="legend-item"><i class="legend-dot owned"></i>Lapak milik Anda</span>
        <span class="legend-tip">Pilih penanda untuk melihat lapak</span>
      </template>
      <template v-else-if="legendMode === 'payments'">
        <span class="legend-title">STATUS PEMBAYARAN</span>
        <span class="legend-item"><i class="legend-dot pending"></i>Menunggu pembayaran</span>
        <span class="legend-tip">Lapak lain dinonaktifkan</span>
      </template>
      <template v-else-if="legendMode === 'my-application'">
        <span class="legend-title">STATUS PENGAJUAN</span>
        <span class="legend-item"><i class="legend-dot my-application"></i>Pengajuan Anda</span>
        <span class="legend-item"><i class="legend-dot available"></i>Lapak Kosong</span>
        <span class="legend-tip">Lapak lain tidak dapat diajukan sementara</span>
      </template>
      <template v-else>
        <span class="legend-title">STATUS LAPAK</span>
        <span class="legend-item"><i class="legend-dot available"></i>Lapak Kosong</span>
        <span class="legend-item"><i class="legend-dot booked"></i>Disewa</span>
        <span class="legend-item"><i class="legend-dot closed"></i>Tidak dibuka</span>
        <span class="legend-tip">Pilih lapak untuk melihat detail</span>
      </template>
    </footer>
    <div class="map-frame" :class="{ 'has-scroll-hint': scrollHint }">
    <div class="map-canvas" tabindex="0" aria-label="Denah pasar; geser ke samping pada layar kecil untuk melihat seluruh blok">
      <svg viewBox="0 0 800 440" role="group" aria-label="Denah interaktif pasar">
        <defs>
          <pattern id="market-floor-grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" fill="#dfe6dc" /></pattern>
        </defs>
        <rect class="map-ground" width="800" height="440" rx="13" />
        <rect width="800" height="440" rx="13" fill="url(#market-floor-grid)" opacity=".55" />

        <rect class="map-aisle" x="260" y="50" width="18" height="355" rx="8" />
        <rect class="map-aisle" x="522" y="50" width="18" height="355" rx="8" />
        <rect class="map-cross-aisle" x="24" y="301" width="752" height="20" rx="8" />
        <path class="aisle-dash" d="M269 64v326M531 64v326M38 311h724" />
        <text class="aisle-label" x="269" y="214" text-anchor="middle" transform="rotate(-90 269 214)">JALUR UTAMA</text>
        <text class="aisle-label" x="531" y="214" text-anchor="middle" transform="rotate(-90 531 214)">JALUR UTAMA</text>
        <g v-if="entranceArrows" class="entrance-arrows" aria-label="Arah menuju pintu masuk">
          <path d="M269 350v22m-5-5 5 5 5-5M531 350v22m-5-5 5 5 5-5" />
        </g>

        <g class="block-zone">
          <rect x="25" y="50" width="230" height="355" rx="11" />
          <rect x="285" y="50" width="230" height="355" rx="11" />
          <rect x="545" y="50" width="230" height="355" rx="11" />
        </g>
        <g class="block-name">
          <text x="40" y="39">BLOK A</text><text x="300" y="39">BLOK B</text><text x="560" y="39">BLOK C</text>
        </g>

        <g v-for="stall in stalls" :key="stall.id" class="stall-marker" :class="[{ selected: selected?.id === stall.id, dimmed: dim(stall), 'payment-pending': stall.isPaymentPending, 'my-application': stall.isMyApplication }, `status-${stall.status.toLowerCase()}`]"
          :tabindex="dim(stall) ? -1 : 0" role="button" :aria-pressed="selected?.id === stall.id" :aria-label="`Lapak ${stall.kode}, ${stall.isMyApplication ? 'sedang diajukan oleh Anda' : stall.isPaymentPending ? 'menunggu pembayaran' : stall.isOwned ? 'milik Anda' : stall.status === 'BOOKED' ? 'disewa' : stall.status === 'AVAILABLE' ? 'tersedia' : 'tidak dibuka'}${stall.nama ? `, ${stall.nama}` : ''}`"
          @click="emit('select', stall)" @keydown.enter="emit('select', stall)" @keydown.space.prevent="emit('select', stall)">
          <rect class="stall-shape" :x="stall.x" :y="stall.y" :width="stall.w" :height="stall.h" rx="5" :fill="fill(stall)" :stroke="selected?.id === stall.id ? selectedStroke : '#fff'" :stroke-width="selected?.id === stall.id ? 2.5 : 1.5" />
          <rect class="stall-awning" :x="stall.x + 2" :y="stall.y + 2" :width="stall.w - 4" height="7" rx="2.5" :fill="accent(stall)" />
          <text class="stall-code" :x="stall.x + stall.w / 2" :y="stall.y + stall.h / 2 + 8">{{ stall.kode }}</text>
        </g>

        <g class="main-entrance">
          <path d="M377 405v11h46v-11" />
          <path d="M393 427h14m-7-7v7m-5-4 5-5 5 5" />
          <text x="400" y="438" text-anchor="middle">PINTU UTAMA</text>
        </g>
      </svg>
    </div>
    <span v-if="scrollHint" class="map-scroll-hint" aria-hidden="true"><span>Geser</span><b>›</b></span>
    </div>
  </div>
</template>

<style scoped>
.market-map-card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid #e5ebe3; border-radius: 12px; background: #fff; }
.map-frame { position: relative; min-width: 0; }
.market-map-card:not(.legend-top) .map-frame { order: -1; }
.map-canvas { overflow: auto; overscroll-behavior-x: contain; border-radius: 12px 12px 0 0; scrollbar-color: #d7dfd5 transparent; }
.map-canvas:focus-visible { outline-offset: -3px; }
.map-canvas svg { display: block; width: 100%; min-width: 650px; height: auto; }
.map-ground { fill: #f7f9f5; }
.map-aisle, .map-cross-aisle { fill: #eef2eb; }
.aisle-dash { fill: none; stroke: #dce4d9; stroke-dasharray: 3 6; stroke-linecap: round; stroke-width: 1; }
.aisle-label { fill: #a0aa9f; font: 600 7px var(--f-b); letter-spacing: 1px; }
.entrance-arrows { fill: none; stroke: #829381; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.6; }
.block-zone rect { fill: #fff; stroke: #e4eae2; stroke-width: 1; }
.block-name text { fill: #627361; font: 700 10px var(--f-b); letter-spacing: 1.4px; }
.stall-marker { cursor: pointer; transition: opacity 140ms ease; outline: none; }
.stall-marker.dimmed { opacity: .14; pointer-events: none; }
.stall-marker:focus-visible .stall-shape { stroke: #315f3b !important; stroke-width: 3 !important; }
.stall-shape { transition: fill 150ms ease, stroke 150ms ease; }
.stall-code { fill: #35463a; font: 650 8px var(--f-b); text-anchor: middle; pointer-events: none; }
.main-entrance path { fill: none; stroke: #738572; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.main-entrance text { fill: #738572; font: 600 7px var(--f-b); letter-spacing: 1.2px; }
.map-legend { display: flex; min-height: 47px; align-items: center; gap: 16px; padding: 8px 13px; }
.map-scroll-hint { display: none; }
.legend-title { color: #89948a; font-size: .61rem; font-weight: 700; letter-spacing: .08em; }
.legend-item { display: inline-flex; align-items: center; gap: 6px; color: #647064; font-size: .7rem; white-space: nowrap; }
.legend-dot { width: 8px; height: 8px; border-radius: 3px; }
.legend-dot.available { background: #5d8a5c; }
.legend-dot.booked { background: #bb8d34; }
.legend-dot.closed { background: #929d92; }
.legend-dot.owned { background: #39744f; }
.legend-dot.pending { background: #b7792d; }
.legend-dot.my-application { background: #5277a4; }
.legend-tip { margin-left: auto; color: #929d92; font-size: .67rem; white-space: nowrap; }
@media (hover: hover) and (pointer: fine) {
  .stall-marker:not(.dimmed):hover .stall-shape { filter: brightness(.97); stroke: var(--daun-dark); stroke-width: 2.5; }
}
@media (max-width: 720px) {
  .map-canvas svg { width: 720px; min-width: 720px; }
  .map-legend { flex-wrap: wrap; gap: 8px 13px; padding-inline: 11px; }
  .legend-title { width: 100%; }
  .legend-tip { display: none; }
  .has-scroll-hint .map-scroll-hint { position: absolute; top: 0; right: 0; bottom: 0; display: flex; width: 32px; align-items: center; justify-content: center; flex-direction: column; gap: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.94) 42%); color: #526b54; font-size: 8px; pointer-events: none; }
  .map-scroll-hint b { font-size: 21px; line-height: 16px; }
}
</style>
