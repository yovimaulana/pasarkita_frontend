<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { rupiah } from '@/services/mock'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'

const search = ref('')
const selectedCategory = ref('Semua kategori')
const selectedName = ref(db.komoditas[0]?.nama || '')
const price = ref('')
const stallCode = ref('')
const syncRevision = ref(0)
const finalizationTarget = ref(null)
const categoryOptions = computed(() => [...new Set([...db.kategoriKomoditas, ...db.komoditas.map(item => item.kat).filter(Boolean)])])
const visibleCommodities = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('id')
  return db.komoditas.filter(item =>
    (selectedCategory.value === 'Semua kategori' || item.kat === selectedCategory.value) &&
    (!term || [item.nama, item.kat, item.satuan].some(value => String(value || '').toLocaleLowerCase('id').includes(term)))
  )
})
const selectedCommodity = computed(() => visibleCommodities.value.find(item => item.nama === selectedName.value) || visibleCommodities.value[0] || null)
const record = computed(() => {
  syncRevision.value
  return selectedCommodity.value ? db.hargaInput[selectedCommodity.value.nama] || { vals: [], final: null } : { vals: [], final: null }
})
const entries = computed(() => record.value.vals.map((entry, index) => ({ ...entry, index })).sort((a, b) => b.v - a.v))
const average = computed(() => record.value.vals.length ? Math.round(record.value.vals.reduce((sum, entry) => sum + Number(entry.v || 0), 0) / record.value.vals.length) : 0)
const lowestPrice = computed(() => record.value.vals.length ? Math.min(...record.value.vals.map(entry => Number(entry.v))) : 0)
const highestPrice = computed(() => record.value.vals.length ? Math.max(...record.value.vals.map(entry => Number(entry.v))) : 0)
const priceScale = computed(() => Math.max(highestPrice.value, 1))
const totalEntries = computed(() => Object.values(db.hargaInput).reduce((total, item) => total + (item.vals?.length || 0), 0))
const finalizedCount = computed(() => Object.values(db.hargaInput).filter(item => item.vals?.length && item.final != null).length)
const pendingCount = computed(() => Object.values(db.hargaInput).filter(item => item.vals?.length && item.final == null).length)
const todayLabel = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const chooseCommodity = item => { selectedName.value = item.nama; price.value = ''; stallCode.value = '' }
const syncCommodity = name => {
  syncRevision.value += 1
  price.value = ''
  stallCode.value = ''
  toast(`Data input ${name} berhasil disegarkan.`)
}
const addPrice = () => {
  if (!selectedCommodity.value) return
  const value = Number(price.value)
  if (!Number.isFinite(value) || value <= 0) return toast('Masukkan harga lebih dari Rp0.', 'err')
  const code = stallCode.value.trim()
  if (!code) return toast('Kode lapak wajib diisi.', 'err')
  const key = selectedCommodity.value.nama
  const itemRecord = db.hargaInput[key] ||= { vals: [], final: null }
  const duplicateEntry = itemRecord.vals.some(entry => String(entry.kode || '').trim().toLocaleLowerCase('id') === code.toLocaleLowerCase('id'))
  if (duplicateEntry) return toast(`Harga ${key} untuk kode lapak ${code} sudah tercatat.`, 'err')
  itemRecord.vals.push({ v: value, kode: code })
  itemRecord.final = null
  price.value = ''
  stallCode.value = ''
  toast('Harga ' + key + ' dari lapak ' + code + ' berhasil ditambahkan.')
}
const finalize = (name, quiet = false) => {
  const item = db.hargaInput[name]
  if (!item?.vals?.length) return false
  item.final = Math.round(item.vals.reduce((sum, entry) => sum + Number(entry.v || 0), 0) / item.vals.length)
  if (!quiet) toast('Rata-rata ' + name + ' ditetapkan sebesar ' + rupiah(item.final) + '.')
  return true
}
const finalizeAll = () => {
  finalizationTarget.value = { all: true }
}
const confirmFinalization = () => {
  const target = finalizationTarget.value
  finalizationTarget.value = null
  if (target?.all) {
    let count = 0
    db.komoditas.forEach(item => { if (finalize(item.nama, true)) count++ })
    if (!count) return toast('Belum ada harga yang dapat difinalisasi.', 'err')
    return toast('Rata-rata harga ' + count + ' komoditas berhasil difinalisasi.')
  }
  if (target?.name) finalize(target.name)
}
const requestFinalize = name => {
  if (!db.hargaInput[name]?.vals?.length) return toast('Belum ada penawaran untuk komoditas ini.', 'err')
  finalizationTarget.value = { name }
}
const categoryQuoteCount = category => db.komoditas.filter(item => item.kat === category).reduce((sum, item) => sum + (db.hargaInput[item.nama]?.vals?.length || 0), 0)
</script>

<template>
  <main class="daily-prices">
    <header class="prices-heading">
      <div><p class="prices-eyebrow"><span></span> PEMANTAUAN PASAR</p><h1>Harga harian</h1><p>Catat harga komoditas dari lapak dan tetapkan rata-rata harian.</p></div>
      <div class="date-stamp"><span>PERIODE PENCATATAN</span><strong>{{ todayLabel }}</strong></div>
    </header>
    <section class="price-summary" aria-label="Ringkasan pencatatan harga">
      <div><span>Komoditas katalog</span><strong>{{ db.komoditas.length }}</strong></div><div><span>Penawaran masuk</span><strong>{{ totalEntries }}</strong></div><div><span>Menunggu finalisasi</span><strong>{{ pendingCount }}</strong></div><div><span>Rata-rata ditetapkan</span><strong>{{ finalizedCount }}</strong></div>
      <button type="button" class="finalize-all-button" :disabled="!pendingCount" @click="finalizeAll">Finalisasi semua <span aria-hidden="true">→</span></button>
    </section>
    <section class="price-workspace" aria-label="Pencatatan harga komoditas">
      <aside class="commodity-rail">
        <header class="rail-heading"><div><h2>Pilih komoditas</h2><p>{{ visibleCommodities.length }} komoditas ditampilkan</p></div></header>
        <div class="rail-filters">
          <label class="price-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="search" type="search" placeholder="Cari komoditas…" aria-label="Cari komoditas"></label>
          <label class="category-select"><span>Kategori</span><select v-model="selectedCategory"><option>Semua kategori</option><option v-for="category in categoryOptions" :key="category" :value="category">{{ category }} · {{ categoryQuoteCount(category) }}</option></select></label>
        </div>
        <div v-if="visibleCommodities.length" class="commodity-list"><button v-for="item in visibleCommodities" :key="item.nama" type="button" class="commodity-option" :class="{ active: selectedCommodity?.nama === item.nama }" :aria-pressed="selectedCommodity?.nama === item.nama" @click="chooseCommodity(item)">
          <span class="commodity-option-copy"><strong>{{ item.nama }}</strong><small>{{ item.kat }} · Harga per {{ item.satuan || 'kg' }}</small></span><span class="commodity-option-state"><b>{{ db.hargaInput[item.nama]?.vals?.length || 0 }}</b><small>{{ db.hargaInput[item.nama]?.final != null ? 'Final' : 'input' }}</small></span>
        </button></div>
        <div v-else class="rail-empty"><strong>Tidak ditemukan</strong><span>Coba kata kunci atau kategori lain.</span></div>
      </aside>
      <section v-if="selectedCommodity" class="price-detail">
        <header class="selected-price-heading"><div><p class="detail-eyebrow">{{ selectedCommodity.kat }}</p><h2>{{ selectedCommodity.nama }} <span class="unit-badge">per {{ selectedCommodity.satuan || 'kg' }}</span></h2><p>Masukkan harga yang ditemukan pada lapak pasar.</p></div><span class="entry-count"><strong>{{ record.vals.length }}</strong> penawaran</span></header>
        <div class="price-overview">
          <div class="average-price"><span>RATA-RATA SAAT INI</span><strong>{{ record.final != null ? rupiah(record.final) : (record.vals.length ? rupiah(average) : 'Belum tersedia') }}</strong><small>{{ record.final != null ? 'Harga sudah difinalisasi' : (record.vals.length ? 'Dihitung dari penawaran lapak' : 'Tambahkan harga untuk menghitung rata-rata') }}</small></div>
          <div class="price-range"><span>RENTANG PENAWARAN</span><strong v-if="record.vals.length">{{ rupiah(lowestPrice) }} <i>—</i> {{ rupiah(highestPrice) }}</strong><strong v-else>—</strong><small>{{ record.vals.length ? 'Harga terendah hingga tertinggi' : 'Belum ada data harga' }}</small></div>
        </div>
        <form class="price-entry-form" @submit.prevent="addPrice"><div class="entry-form-heading"><div><h3>Catat penawaran</h3><p>Setiap input dikaitkan dengan kode lapak.</p></div></div>
          <div class="entry-fields"><label><span>Harga per {{ selectedCommodity.satuan || 'kg' }} <b>*</b></span><div class="currency-input"><span>Rp</span><input v-model="price" type="number" min="1" step="1" inputmode="numeric" placeholder="Contoh: 15000" required></div></label><label><span>Kode lapak <b>*</b></span><input v-model.trim="stallCode" type="text" maxlength="20" placeholder="Contoh: A-12" required></label><button type="submit">Tambah harga <span aria-hidden="true">＋</span></button></div>
        </form>
        <section class="offers-section">
          <header class="offers-heading"><div><h3>Harga dari lapak</h3><p>Bandingkan nilai penawaran sebelum menetapkan rata-rata.</p></div><div class="offers-actions"><button type="button" class="sync-button" @click="syncCommodity(selectedCommodity.nama)">↻ Sync</button><button v-if="record.vals.length" type="button" class="finalize-button" @click="requestFinalize(selectedCommodity.nama)">{{ record.final != null ? 'Perbarui rata-rata' : 'Finalisasi rata-rata' }}</button></div></header>
          <div v-if="entries.length" class="offer-list"><article v-for="entry in entries" :key="entry.index" class="offer-row"><div class="offer-identity"><span>{{ entry.kode }}</span><small>Lapak pasar</small></div><div class="offer-bar-area"><div class="offer-track"><span :style="{ width: Math.max(8, entry.v / priceScale * 100) + '%' }"></span></div><strong>{{ rupiah(entry.v) }}</strong></div><span v-if="record.final != null && entry.v < record.final" class="offer-position lower">Di bawah rata-rata</span><span v-else-if="record.final != null && entry.v > record.final" class="offer-position higher">Di atas rata-rata</span><span v-else-if="record.final != null" class="offer-position equal">Sama dengan rata-rata</span><span v-else class="offer-position neutral">Belum difinalisasi</span></article></div>
          <div v-else class="offers-empty"><span class="empty-rule"></span><strong>Belum ada penawaran untuk {{ selectedCommodity.nama }}</strong><p>Tambahkan harga dari lapak untuk mulai membandingkan kondisi pasar.</p></div>
        </section>
        <p class="price-note"><span aria-hidden="true">i</span> Rata-rata dihitung dari seluruh harga yang dicatat untuk komoditas ini.</p>
      </section>
      <section v-else class="price-empty"><template v-if="db.komoditas.length"><h2>Tidak ada komoditas yang cocok</h2><p>Ubah pencarian atau filter kategori untuk melanjutkan pencatatan.</p><button type="button" @click="search = ''; selectedCategory = 'Semua kategori'">Atur ulang filter</button></template><template v-else><h2>Katalog belum memiliki komoditas</h2><p>Tambahkan komoditas terlebih dahulu sebelum mencatat harga.</p><RouterLink to="/komoditas">Kelola komoditas <span aria-hidden="true">→</span></RouterLink></template></section>
    </section>
  </main>
  <Modal :open="!!finalizationTarget" :title="finalizationTarget?.all ? 'Finalisasi semua harga?' : 'Finalisasi harga komoditas?'" @close="finalizationTarget = null">
    <div class="finalize-confirmation">
      <p v-if="finalizationTarget?.all">Sistem akan menetapkan rata-rata untuk seluruh komoditas yang memiliki penawaran. Data penawaran tetap tersimpan.</p>
      <p v-else>Rata-rata harga <strong>{{ finalizationTarget?.name }}</strong> akan ditetapkan sebagai harga resmi periode ini.</p>
      <div class="finalize-confirmation-note">Setelah finalisasi, Anda masih dapat memperbarui rata-rata jika ada penawaran baru.</div>
      <footer><button type="button" class="confirm-cancel" @click="finalizationTarget = null">Batal</button><button type="button" class="confirm-finalize" @click="confirmFinalization">Ya, finalisasi</button></footer>
    </div>
  </Modal>
</template>

<style scoped>
.daily-prices { --price-ink:#283b2d; --price-muted:#788479; --price-line:#e3e9e1; --price-green:#496c4d; display:grid; gap:17px; width:100%; max-width:1280px; margin:0 auto; }
.prices-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:18px; }.prices-eyebrow { display:flex; align-items:center; gap:8px; margin:0 0 7px; color:#6f826f; font-size:.64rem; font-weight:750; letter-spacing:.1em; }.prices-eyebrow span { width:7px; height:7px; border-radius:50%; background:#719270; }.prices-heading h1 { margin:0; color:var(--price-ink); font-size:clamp(1.8rem,3vw,2.35rem); }.prices-heading > div:first-child > p:last-child { margin-top:6px; color:var(--price-muted); font-size:.8rem; }.date-stamp { display:grid; gap:4px; padding:8px 11px; border:1px solid var(--price-line); border-radius:8px; background:#fff; }.date-stamp span { color:#929b92; font-size:.52rem; font-weight:750; letter-spacing:.07em; }.date-stamp strong { color:#566858; font-size:.68rem; font-weight:650; }
.price-summary { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)) auto; align-items:center; overflow:hidden; border:1px solid var(--price-line); border-radius:11px; background:#fff; }.price-summary > div { display:grid; gap:3px; padding:12px 15px; border-right:1px solid #edf0eb; }.price-summary > div span { color:#849085; font-size:.61rem; }.price-summary > div strong { color:#3b503e; font-size:1.02rem; font-variant-numeric:tabular-nums; }.finalize-all-button { display:flex; min-height:34px; align-items:center; gap:8px; margin:0 12px; padding:6px 9px; border:1px solid #dce7d9; border-radius:6px; background:#f4f8f2; color:#4c704f; font-size:.62rem; font-weight:650; white-space:nowrap; }.finalize-all-button:hover:not(:disabled) { background:#eaf2e7; }.finalize-all-button:disabled { cursor:not-allowed; opacity:.48; }
.price-workspace { display:grid; grid-template-columns:minmax(245px,300px) minmax(0,1fr); align-items:stretch; overflow:hidden; min-height:610px; border:1px solid var(--price-line); border-radius:12px; background:#fff; }.commodity-rail { display:grid; grid-template-rows:auto auto minmax(0,1fr); min-height:0; border-right:1px solid var(--price-line); background:#fafbf9; }.rail-heading { padding:15px 15px 10px; }.rail-heading h2 { color:#3c503f; font-size:.91rem; }.rail-heading p { margin-top:3px; color:#899389; font-size:.62rem; }.rail-filters { display:grid; gap:8px; padding:0 12px 11px; border-bottom:1px solid #e9eee7; }
.price-search { display:flex; min-height:34px; align-items:center; gap:7px; padding:0 8px; border:1px solid #e0e6de; border-radius:6px; background:#fff; }.price-search:focus-within { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.price-search svg { width:14px; height:14px; flex:none; fill:none; stroke:#879187; stroke-width:1.6; stroke-linecap:round; }.price-search input { width:100%; min-width:0; border:0; outline:0; background:transparent; color:#3b4d3d; font-size:.67rem; }.category-select { display:flex; align-items:center; justify-content:space-between; gap:7px; color:#849085; font-size:.61rem; }.category-select select { max-width:190px; min-height:30px; padding:4px 21px 4px 7px; border:1px solid #e1e6df; border-radius:6px; background:#fff; color:#5d6e5f; font-size:.61rem; }
.commodity-list { overflow:auto; max-height:560px; padding:5px 7px; }.commodity-option { display:flex; width:100%; min-height:52px; align-items:center; justify-content:space-between; gap:8px; padding:7px 8px; border:1px solid transparent; border-radius:6px; background:transparent; color:#5e6c60; text-align:left; cursor:pointer; }.commodity-option:hover { background:#f1f5ef; }.commodity-option.active { border-color:#dce7d9; background:#edf4eb; }.commodity-option-copy { display:grid; min-width:0; gap:3px; }.commodity-option-copy strong { overflow:hidden; color:#425444; font-size:.68rem; font-weight:650; text-overflow:ellipsis; white-space:nowrap; }.commodity-option-copy small { color:#8b958b; font-size:.57rem; }.commodity-option-state { display:grid; flex:none; justify-items:end; gap:2px; }.commodity-option-state b { color:#627563; font-size:.67rem; font-variant-numeric:tabular-nums; }.commodity-option-state small { color:#9aa29a; font-size:.52rem; }.rail-empty { display:grid; align-content:center; justify-items:center; gap:4px; padding:25px 12px; color:#7c887d; text-align:center; }.rail-empty strong { font-size:.7rem; }.rail-empty span { font-size:.61rem; }
.price-detail { display:grid; align-content:start; gap:14px; min-width:0; padding:18px 20px; }.selected-price-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }.detail-eyebrow { margin-bottom:4px; color:#7c8a7c; font-size:.6rem; font-weight:650; }.selected-price-heading h2 { color:#304534; font-size:1.22rem; }.unit-badge { display:inline-flex; vertical-align:middle; margin-left:5px; border-radius:5px; padding:4px 6px; color:#4d7653; background:#eef5ed; font-size:.58rem; font-weight:700; letter-spacing:0; }.selected-price-heading > div > p:last-child { margin-top:4px; color:#849085; font-size:.68rem; }.selected-price-actions { display:grid; justify-items:end; gap:7px; }.sync-button { min-height:29px; padding:5px 8px; border:1px solid #dce7d9; border-radius:6px; background:#f4f8f2; color:#4e714f; font-size:.61rem; font-weight:650; }.sync-button:hover { background:#eaf2e7; }.entry-count { flex:none; padding:5px 7px; border-radius:5px; background:#f2f5f0; color:#778477; font-size:.58rem; }.entry-count strong { color:#516753; font-variant-numeric:tabular-nums; }
.price-overview { display:grid; grid-template-columns:1.1fr 1fr; overflow:hidden; border:1px solid #e4eae2; border-radius:8px; background:#fafbf9; }.average-price,.price-range { display:grid; gap:4px; padding:12px 14px; }.average-price { border-right:1px solid #e5ebe3; }.average-price > span,.price-range > span { color:#8b958b; font-size:.53rem; font-weight:750; letter-spacing:.07em; }.average-price > strong { color:#3c6040; font-size:1.22rem; font-variant-numeric:tabular-nums; }.price-range > strong { color:#4e604f; font-size:.8rem; font-variant-numeric:tabular-nums; }.price-range i { color:#a3aca2; font-style:normal; }.average-price small,.price-range small { color:#859085; font-size:.59rem; }
.price-entry-form { padding:12px; border:1px solid #e5ebe3; border-radius:8px; background:#fff; }.entry-form-heading h3,.offers-heading h3 { color:#465849; font-size:.78rem; }.entry-form-heading p,.offers-heading p { margin-top:3px; color:#899389; font-size:.61rem; }.entry-fields { display:grid; grid-template-columns:minmax(0,1fr) minmax(130px,.7fr) auto; align-items:end; gap:8px; margin-top:10px; }.entry-fields label { display:grid; gap:5px; color:#647266; font-size:.62rem; font-weight:600; }.entry-fields label > span b { color:#aa6a58; }.currency-input { display:flex; min-height:36px; align-items:center; gap:7px; padding:0 8px; border:1px solid #dfe6dd; border-radius:6px; background:#fff; }.currency-input:focus-within { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.currency-input > span { color:#8b958b; font-size:.65rem; }.currency-input input { width:100%; min-width:0; border:0; outline:0; color:#3e5240; font:inherit; font-size:.69rem; }.entry-fields > label > input { width:100%; min-height:36px; padding:7px 8px; border:1px solid #dfe6dd; border-radius:6px; outline:0; color:#3e5240; font-size:.68rem; }.entry-fields > label > input:focus { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.entry-fields > button { min-height:36px; padding:7px 11px; border:1px solid var(--price-green); border-radius:6px; background:var(--price-green); color:#fff; font-size:.65rem; font-weight:650; white-space:nowrap; }.entry-fields > button:hover { background:#3e6042; }
.offers-heading { display:flex; align-items:center; justify-content:space-between; gap:10px; padding-bottom:8px; border-bottom:1px solid #e9eee7; }.offers-actions { display:flex; align-items:center; gap:6px; flex:none; }.finalize-button { min-height:30px; padding:5px 8px; border:1px solid #dce7d9; border-radius:6px; background:#f4f8f2; color:#4e714f; font-size:.61rem; font-weight:650; }.finalize-button:hover { background:#eaf2e7; }.offer-list { display:grid; }.offer-row { display:grid; grid-template-columns:100px minmax(100px,1fr) 115px; align-items:center; gap:10px; min-height:48px; padding:6px 3px; border-bottom:1px solid #f0f2ee; }.offer-identity { display:grid; gap:2px; }.offer-identity > span { color:#46594a; font-size:.68rem; font-weight:700; }.offer-identity small { color:#9aa29a; font-size:.55rem; }.offer-bar-area { display:grid; grid-template-columns:minmax(40px,1fr) auto; align-items:center; gap:8px; }.offer-track { overflow:hidden; height:5px; border-radius:4px; background:#edf1eb; }.offer-track span { display:block; height:100%; border-radius:4px; background:#719270; }.offer-bar-area > strong { color:#566858; font-size:.66rem; font-variant-numeric:tabular-nums; }.offer-position { justify-self:end; padding:4px 6px; border-radius:5px; font-size:.53rem; white-space:nowrap; }.offer-position.lower { background:#edf4eb; color:#547957; }.offer-position.higher { background:#faf2e5; color:#8f713d; }.offer-position.equal { background:#edf2ee; color:#637667; }.offer-position.neutral { color:#939c93; }
.offers-empty { display:grid; justify-items:center; gap:7px; padding:24px 12px; text-align:center; }.empty-rule { width:38px; height:2px; background:#dce7d9; }.offers-empty strong { color:#596a5b; font-size:.7rem; }.offers-empty p { max-width:43ch; color:#899389; font-size:.61rem; line-height:1.45; }.price-note { display:flex; gap:6px; color:#8a948a; font-size:.59rem; }.price-note span { color:#728a72; font-weight:750; }.price-empty { display:grid; align-content:center; justify-items:center; gap:8px; min-height:450px; padding:25px; text-align:center; }.price-empty h2 { color:#435546; font-size:1rem; }.price-empty p { color:#879187; font-size:.7rem; }.price-empty a,.price-empty button { margin-top:4px; padding:7px 10px; border:1px solid #dce7d9; border-radius:6px; background:#f4f8f2; color:#567858; font-size:.68rem; font-weight:650; text-decoration:none; }
.finalize-confirmation { display:grid; gap:12px; }.finalize-confirmation p { color:#647266; font-size:.72rem; line-height:1.5; }.finalize-confirmation-note { border-radius:7px; padding:9px; color:#7b6842; background:#fff8e9; font-size:.65rem; line-height:1.45; }.finalize-confirmation footer { display:flex; justify-content:flex-end; gap:7px; }.confirm-cancel,.confirm-finalize { min-height:32px; border-radius:6px; padding:6px 10px; font-size:.65rem; font-weight:650; }.confirm-cancel { border:1px solid #dfe6dd; background:#fff; color:#647266; }.confirm-finalize { border:1px solid #496c4d; background:#496c4d; color:#fff; }.confirm-finalize:hover { background:#3e6042; }
@media (max-width:920px) { .price-summary { grid-template-columns:repeat(2,minmax(0,1fr)); }.price-summary > div { border-bottom:1px solid #edf0eb; }.finalize-all-button { justify-self:start; margin:8px 12px; }.price-workspace { grid-template-columns:240px minmax(0,1fr); }.price-detail { padding:15px; }.entry-fields { grid-template-columns:1fr 1fr; }.entry-fields > button { grid-column:1/-1; } }
@media (max-width:680px) { .daily-prices { gap:13px; }.prices-heading { align-items:flex-start; flex-direction:column; gap:12px; }.price-summary { grid-template-columns:1fr 1fr; }.price-summary > div { padding:10px 11px; }.price-workspace { grid-template-columns:1fr; }.commodity-rail { border-right:0; border-bottom:1px solid var(--price-line); }.commodity-list { display:grid; grid-template-columns:1fr 1fr; max-height:270px; }.price-detail { padding:13px; }.entry-fields { grid-template-columns:1fr; }.entry-fields > button { grid-column:auto; }.price-overview { grid-template-columns:1fr 1fr; }.offer-row { grid-template-columns:68px minmax(70px,1fr); gap:7px; }.offer-position { grid-column:2; justify-self:start; margin-top:-4px; }.offer-bar-area { grid-template-columns:minmax(30px,1fr) auto; }.offers-heading { align-items:flex-start; }.date-stamp { align-self:flex-start; } }
@media (max-width:400px) { .commodity-list { grid-template-columns:1fr; }.price-overview { grid-template-columns:1fr; }.average-price { border-right:0; border-bottom:1px solid #e5ebe3; }.price-summary > div strong { font-size:.93rem; }.selected-price-heading h2 { font-size:1.05rem; } }
</style>
