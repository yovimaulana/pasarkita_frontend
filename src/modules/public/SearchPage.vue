<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { api, KOMODITAS, TIPE, rupiah } from '@/services/mock'
const route = useRoute()
const stalls = ref([]), q = ref(typeof route.query.q === 'string' ? route.query.q : ''), kom = ref(''), mode = ref('tabel'), selectedStall = ref(null)
onMounted(async () => stalls.value = await api.stalls())
const match = s => s.status === 'BOOKED' && (!q.value || (s.nama + s.barang.join(' ')).toLowerCase().includes(q.value.toLowerCase())) && (!kom.value || s.barang.some(b => KOMODITAS[kom.value].includes(b)))
const hasil = computed(() => stalls.value.filter(match))
const statusLabel = status => ({ AVAILABLE: 'Tersedia', BOOKED: 'Sedang disewa', NOT_AVAILABLE: 'Tidak dibuka' })[status] || status
const statusClass = status => ({ AVAILABLE: 'available', BOOKED: 'booked', NOT_AVAILABLE: 'closed' })[status] || 'closed'
</script>
<template>
  <h1 style="font-size:2.4rem;margin-bottom:16px">Cari lapak</h1>
  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:16px">
    <div class="field" style="flex:2;min-width:200px;margin:0"><input v-model="q" placeholder="Nama toko atau barang" aria-label="Cari"></div>
    <div class="field" style="flex:1;min-width:160px;margin:0"><select v-model="kom" aria-label="Komoditas"><option value="">Semua komoditas</option><option v-for="(_, k) in KOMODITAS" :key="k">{{ k }}</option></select></div>
    <button class="btn ghost" @click="mode = mode === 'tabel' ? 'peta' : 'tabel'; selectedStall = null">Lihat {{ mode === 'tabel' ? 'peta' : 'tabel' }}</button>
  </div>
  <StallMap v-if="mode === 'peta'" :stalls="stalls" :selected="selectedStall" :filter="match" @select="selectedStall = $event" />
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

      <div class="detail-rent">
        <div><span class="fact-label">Informasi sewa</span><strong>{{ rupiah(selectedStall.harga) }}</strong></div>
        <span class="rent-period">per 6 bulan</span>
      </div>
      <button class="btn detail-close" type="button" @click="selectedStall = null">Tutup detail</button>
    </article>
  </Modal>
  <section v-if="mode === 'tabel'" class="search-results" aria-label="Hasil pencarian lapak">
    <header class="results-heading">
      <div><h2>Lapak yang cocok</h2><p class="hint">Pilih dari pedagang dan komoditas yang tersedia di pasar.</p></div>
      <span class="results-count" aria-live="polite"><strong>{{ hasil.length }}</strong> lapak ditemukan</span>
    </header>
    <div class="table-scroll" tabindex="0" aria-label="Tabel hasil pencarian, geser ke samping untuk melihat semua kolom">
      <table class="search-table">
        <caption class="sr-only">Daftar lapak yang cocok dengan pencarian</caption>
        <thead><tr><th scope="col">Lapak &amp; pedagang</th><th scope="col">Lokasi</th><th scope="col">Jenis lapak</th><th scope="col">Komoditas</th></tr></thead>
        <tbody>
          <tr v-for="s in hasil" :key="s.id">
            <td><div class="stall-identity"><span class="stall-code">{{ s.kode }}</span><div><strong>{{ s.nama }}</strong><span>{{ s.pemilik || 'Pedagang pasar' }}</span></div></div></td>
            <td class="location-cell">{{ s.lokasi }}</td>
            <td>{{ TIPE[s.tipe] }}</td>
            <td><div class="commodity-list"><span v-for="b in s.barang.slice(0, 2)" :key="b" class="commodity-tag">{{ b }}</span><span v-if="s.barang.length > 2" class="commodity-more">+{{ s.barang.length - 2 }}</span></div></td>
          </tr>
          <tr v-if="!hasil.length"><td colspan="4"><div class="empty-results"><strong>Belum ada lapak yang cocok</strong><span>Coba kata kunci lain atau pilih kategori komoditas yang berbeda.</span></div></td></tr>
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
.search-table { width: 100%; min-width: 720px; table-layout: fixed; border-collapse: collapse; text-align: left; }
.search-table th:nth-child(1) { width: 31%; }
.search-table th:nth-child(2) { width: 22%; }
.search-table th:nth-child(3) { width: 17%; }
.search-table th:nth-child(4) { width: 30%; }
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
.commodity-list { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.commodity-tag { padding: 4px 8px; border-radius: 999px; background: #f0f3ee; color: #566357; font-size: .73rem; }
.commodity-more { color: var(--ink2); font-size: .74rem; font-weight: 650; }
.empty-results { display: grid; justify-items: center; gap: 5px; padding: 34px 18px; text-align: center; }
.empty-results strong { color: var(--ink-strong); font-size: .9rem; }
.empty-results span { color: var(--ink2); font-size: .82rem; }
.table-scroll-note { display: none; padding: 0 18px 13px; color: var(--ink2); font-size: .75rem; }
.stall-detail { display: grid; gap: 20px; }
.detail-hero { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 17px; border: 1px solid #e1ebdf; border-radius: 14px; background: linear-gradient(135deg, #f3f8f1, #fbfcf9 72%); }
.detail-identity { display: flex; min-width: 0; align-items: center; gap: 13px; }
.detail-avatar { display: grid; width: 48px; height: 48px; flex: none; place-items: center; border: 1px solid #d5e4d2; border-radius: 14px; background: #e6f1e7; color: var(--daun-dark); font: 700 1.2rem var(--f-d); }
.detail-eyebrow { margin-bottom: 4px; color: #788b78; font-size: .63rem; font-weight: 700; letter-spacing: .1em; }
.detail-identity h3 { max-width: 25ch; overflow-wrap: anywhere; font-size: 1.15rem; }
.detail-code { display: block; margin-top: 3px; color: var(--ink2); font-size: .78rem; }
.detail-status { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 6px 9px; border: 1px solid transparent; border-radius: 999px; font-size: .72rem; font-weight: 650; }
.detail-status i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.detail-status.available { border-color: #d7e8d6; background: #e9f4e8; color: #356a43; }
.detail-status.booked { border-color: #efe2b9; background: #fff6dc; color: #745a1b; }
.detail-status.closed { border-color: var(--line); background: #f0f2ee; color: #68756b; }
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
.detail-rent { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; padding: 14px 15px; border: 1px solid #dce8da; border-radius: 12px; background: var(--daun-soft); }
.detail-rent > div { display: grid; gap: 3px; }
.detail-rent strong { color: var(--daun-dark); font: 700 1.3rem var(--f-d); font-variant-numeric: tabular-nums; }
.rent-period { padding-bottom: 3px; color: var(--ink2); font-size: .76rem; }
.detail-close { width: 100%; }
@media (max-width: 620px) {
  .search-results { margin-inline: -2px; border-radius: 13px; }
  .results-heading { align-items: flex-start; padding: 17px 15px 14px; }
  .results-heading h2 { font-size: 1.05rem; }
  .results-heading .hint { max-width: 31ch; font-size: .78rem; }
  .results-count { padding: 5px 8px; font-size: .74rem; }
  .search-table { min-width: 680px; }
  .search-table th, .search-table td { padding-inline: 13px; }
  .table-scroll-note { display: block; }
  .stall-detail { gap: 17px; }
  .detail-hero { padding: 13px; }
  .detail-identity { gap: 10px; }
  .detail-avatar { width: 42px; height: 42px; border-radius: 12px; }
  .detail-identity h3 { font-size: 1rem; }
  .detail-status { padding: 5px 7px; font-size: .66rem; }
  .detail-rent strong { font-size: 1.15rem; }
}
</style>
