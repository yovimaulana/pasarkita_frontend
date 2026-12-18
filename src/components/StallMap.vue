<script setup>
const props = defineProps({ stalls: Array, selected: Object, filter: Function, legendMode: String, darkTheme: Boolean, legendTop: Boolean, scrollHint: Boolean, entranceArrows: Boolean })
const emit = defineEmits(['select'])
const fill = stall => stall.status === 'NOT_AVAILABLE'
  ? `url(#market-stall-closed${props.darkTheme ? '-dark' : ''})`
  : ({ AVAILABLE: 'var(--kosong-bg)', BOOKED: 'var(--disewa-bg)' })[stall.status]
const accent = stall => ({ AVAILABLE: 'var(--kosong-bar)', BOOKED: 'var(--disewa-bar)', NOT_AVAILABLE: 'var(--tutup-bar)' })[stall.status]
const statusLabel = status => ({ AVAILABLE: 'lapak kosong', BOOKED: 'disewa', NOT_AVAILABLE: 'tidak dibuka' })[status] || status
const dim = stall => props.filter && !props.filter(stall)
</script>

<template>
  <div class="market-map-card" :class="{ 'legend-top': legendTop, 'dark-theme': darkTheme, 'has-selection': !!selected }">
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
          <pattern id="market-floor-grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".7" :fill="darkTheme ? '#303036' : '#dfe6dc'" /></pattern>
          <pattern id="market-stall-closed" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="var(--tutup-bg)" />
            <rect x="6" width="2" height="8" fill="var(--tutup-bg-2)" />
          </pattern>
          <pattern id="market-stall-closed-dark" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="var(--tutup-bg)" />
            <rect x="6" width="2" height="8" fill="var(--tutup-bg-2)" />
          </pattern>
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

        <g v-for="stall in stalls" :key="stall.id" class="stall-marker" :class="[{ selected: selected?.id === stall.id, dimmed: dim(stall), 'payment-pending': stall.isPaymentPending, 'my-application': stall.isMyApplication, owned: stall.isOwned }, `status-${stall.status.toLowerCase()}`]"
          :tabindex="dim(stall) ? -1 : 0" role="button" :aria-pressed="selected?.id === stall.id" :aria-label="`${stall.kode}, ${statusLabel(stall.status)}${stall.isMyApplication ? ', sedang diajukan oleh Anda' : ''}${stall.isPaymentPending ? ', menunggu pembayaran' : ''}${stall.isOwned ? ', milik Anda' : ''}${stall.nama ? `, ${stall.nama}` : ''}`"
          @click="emit('select', stall)" @keydown.enter="emit('select', stall)" @keydown.space.prevent="emit('select', stall)">
          <rect class="stall-shape" :x="stall.x" :y="stall.y" :width="stall.w" :height="stall.h" rx="5" :fill="fill(stall)" />
          <rect class="stall-awning" :x="stall.x + 2" :y="stall.y + 2" :width="stall.w - 4" height="5" rx="2.5" :fill="accent(stall)" />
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
.stall-marker { cursor: pointer; outline: none; transition: opacity .18s ease, transform .18s ease, filter .18s ease; }
.stall-marker.dimmed { opacity: .3; pointer-events: none; }
.has-selection .stall-marker:not(.selected) { opacity: .5; }
.has-selection .stall-marker.dimmed { opacity: .3; }
.stall-marker.selected { transform: translateY(-2px); filter: drop-shadow(0 0 4px var(--select-ring)) drop-shadow(0 6px 7px rgba(0,0,0,.12)); }
.stall-shape { stroke: #fff; stroke-width: 1.5; transition: filter .18s ease, stroke .18s ease; }
.stall-marker.owned:not(.selected) .stall-shape { stroke: var(--owned-marker); }
.stall-marker.payment-pending:not(.selected) .stall-shape { stroke: var(--payment-marker); }
.stall-marker.my-application:not(.selected) .stall-shape { stroke: var(--application-marker); }
.stall-marker.selected .stall-shape, .stall-marker:focus-visible .stall-shape { stroke: var(--select); stroke-width: 2.5; }
.stall-marker:focus-visible { filter: drop-shadow(0 0 4px var(--select-ring)) drop-shadow(0 6px 7px rgba(0,0,0,.12)); }
.stall-code { fill: var(--ink); font: 650 8px var(--f-b); text-anchor: middle; pointer-events: none; }
.main-entrance path { fill: none; stroke: #738572; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.main-entrance text { fill: #738572; font: 600 7px var(--f-b); letter-spacing: 1.2px; }
.map-legend { display: flex; min-height: 47px; align-items: center; gap: 16px; padding: 8px 13px; }
.map-scroll-hint { display: none; }
.legend-title { color: #89948a; font-size: .61rem; font-weight: 700; letter-spacing: .08em; }
.legend-item { display: inline-flex; align-items: center; gap: 6px; color: #647064; font-size: .7rem; white-space: nowrap; }
.legend-dot { width: 8px; height: 8px; border-radius: 3px; }
.legend-dot.available { background: var(--kosong-bar); }
.legend-dot.booked { background: var(--disewa-bar); }
.legend-dot.closed { background: var(--tutup-bar); }
.legend-dot.owned { background: var(--owned-marker); }
.legend-dot.pending { background: var(--payment-marker); }
.legend-dot.my-application { background: var(--application-marker); }
.legend-tip { margin-left: auto; color: #929d92; font-size: .67rem; white-space: nowrap; }
.market-map-card.dark-theme { border-color:#3a3a40; background:#18181b; }
.dark-theme .map-ground { fill:#18181b; }
.dark-theme .map-aisle, .dark-theme .map-cross-aisle { fill:#242429; }
.dark-theme .aisle-dash { stroke:#3a3a40; }
.dark-theme .aisle-label { fill:#71717a; }
.dark-theme .entrance-arrows { stroke:#a1a1aa; }
.dark-theme .block-zone rect { fill:#1e1e22; stroke:#3a3a40; }
.dark-theme .block-name text { fill:#a1a1aa; }
.dark-theme .stall-shape { stroke:#27272c; }
.dark-theme .main-entrance path { stroke:#a1a1aa; }
.dark-theme .main-entrance text { fill:#a1a1aa; }
.dark-theme .map-canvas { scrollbar-color:#52525b transparent; }
.dark-theme .legend-title { color:#a1a1aa; }
.dark-theme .legend-item { color:#d4d4d8; }
.dark-theme .legend-tip { color:#a1a1aa; }
@media (hover: hover) and (pointer: fine) {
  .stall-marker:not(.dimmed):hover { filter: brightness(.96); }
  .stall-marker.selected:not(.dimmed):hover { filter: brightness(.96) drop-shadow(0 0 4px var(--select-ring)) drop-shadow(0 6px 7px rgba(0,0,0,.12)); }
}
@media (prefers-reduced-motion: reduce) {
  .stall-marker, .stall-shape { transition: none !important; }
  .stall-marker.selected { transform: none !important; }
}
@media (max-width: 720px) {
  .map-canvas svg { width: 720px; min-width: 720px; }
  .map-legend { flex-wrap: wrap; gap: 8px 13px; padding-inline: 11px; }
  .legend-title { width: 100%; }
  .legend-tip { display: none; }
  .has-scroll-hint .map-scroll-hint { position: absolute; top: 0; right: 0; bottom: 0; display: flex; width: 32px; align-items: center; justify-content: center; flex-direction: column; gap: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.94) 42%); color: #526b54; font-size: 8px; pointer-events: none; }
  .dark-theme .has-scroll-hint .map-scroll-hint { background:linear-gradient(90deg,transparent,#18181b 42%); color:#6ee7b7; }
  .map-scroll-hint b { font-size: 21px; line-height: 16px; }
}
</style>
