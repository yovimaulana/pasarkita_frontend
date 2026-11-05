<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { rupiah } from '@/services/mock'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'

const f = ref(null)
const query = ref('')
const jenisAktif = ref('Semua')
const jenisPilihan = ['Semua', 'Sewa', 'Layanan']

const daftarTerfilter = computed(() => db.retribusi.filter(item => {
  const cocokNama = item.komponen.toLowerCase().includes(query.value.trim().toLowerCase())
  return cocokNama && (jenisAktif.value === 'Semua' || item.jenis === jenisAktif.value)
}))
const jumlahKomponen = computed(() => db.retribusi.length)
const totalTarif = computed(() => db.retribusi.reduce((total, item) => total + Number(item.harga || 0), 0))
const tarifTertinggi = computed(() => Math.max(0, ...db.retribusi.map(item => Number(item.harga || 0))))

const baru = () => { f.value = { komponen: '', jenis: 'Layanan', harga: 0 } }
const ubah = item => { f.value = { ...item } }
const simpan = () => {
  const komponen = f.value?.komponen?.trim()
  const harga = Number(f.value?.harga)
  if (!komponen || !Number.isFinite(harga) || harga <= 0) return toast('Nama komponen dan harga wajib diisi.', 'err')
  const edit = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date())
  const entry = { ...f.value, komponen, harga, edit: `${edit} · Anda` }
  if (f.value.id) Object.assign(db.retribusi.find(item => item.id === f.value.id), entry)
  else db.retribusi.push({ ...entry, id: Date.now() })
  f.value = null
  toast('Komponen retribusi tersimpan.')
}
const hapus = item => {
  db.retribusi.splice(db.retribusi.indexOf(item), 1)
  toast('Komponen dihapus.')
}
</script>

<template>
  <main class="levy-page">
    <header class="levy-heading">
      <div>
        <p class="levy-kicker"><span></span> PENGELOLAAN PASAR</p>
        <h1>Master retribusi</h1>
        <p class="levy-intro">Kelola komponen dan tarif harian yang menjadi dasar tagihan pedagang.</p>
      </div>
      <button class="btn levy-add" type="button" @click="baru">
        <span aria-hidden="true">＋</span> Tambah komponen
      </button>
    </header>

    <section class="levy-summary" aria-label="Ringkasan retribusi">
      <div class="summary-item"><span class="summary-label">KOMPONEN AKTIF</span><strong>{{ jumlahKomponen }}</strong><small>jenis biaya terdaftar</small></div>
      <div class="summary-item"><span class="summary-label">TOTAL TARIF HARIAN</span><strong>{{ rupiah(totalTarif) }}</strong><small>akumulasi seluruh komponen</small></div>
      <div class="summary-item summary-featured"><span class="summary-label">TARIF TERTINGGI</span><strong>{{ rupiah(tarifTertinggi) }}</strong><small>untuk satu komponen per hari</small></div>
      <div class="summary-note"><span class="summary-note-mark" aria-hidden="true">i</span><p>Tagihan retribusi dihitung dan dibayarkan setiap bulan berdasarkan tarif per hari.</p></div>
    </section>

    <section class="levy-list" aria-labelledby="components-heading">
      <div class="list-heading">
        <div><p class="section-kicker">DAFTAR TARIF</p><h2 id="components-heading">Komponen retribusi</h2></div>
        <span class="result-count">{{ daftarTerfilter.length }} dari {{ jumlahKomponen }} komponen</span>
      </div>

      <div class="list-tools">
        <label class="search-box">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg>
          <input v-model="query" type="search" placeholder="Cari komponen…" aria-label="Cari komponen retribusi">
        </label>
        <div class="filter-tabs" role="group" aria-label="Filter jenis retribusi">
          <button v-for="jenis in jenisPilihan" :key="jenis" type="button" :class="{ active: jenisAktif === jenis }" :aria-pressed="jenisAktif === jenis" @click="jenisAktif = jenis">{{ jenis }}</button>
        </div>
      </div>

      <div class="table-scroll">
        <table class="levy-table">
          <thead><tr><th scope="col">Komponen</th><th scope="col">Jenis biaya</th><th scope="col" class="numeric">Tarif per hari</th><th scope="col">Terakhir diubah</th><th scope="col"><span class="visually-hidden">Aksi</span></th></tr></thead>
          <tbody v-if="daftarTerfilter.length">
            <tr v-for="item in daftarTerfilter" :key="item.id">
              <td><span class="component-name">{{ item.komponen }}</span></td>
              <td><span class="type-label" :class="item.jenis === 'Sewa' ? 'type-rent' : 'type-service'"><i></i>{{ item.jenis }}</span></td>
              <td class="numeric price-cell">{{ rupiah(item.harga) }}<small>/ hari</small></td>
              <td class="edited-cell">{{ item.edit || '—' }}</td>
              <td class="actions-cell"><button class="action-button" type="button" :aria-label="`Ubah ${item.komponen}`" @click="ubah(item)">Ubah</button><button class="action-button delete-action" type="button" :aria-label="`Hapus ${item.komponen}`" @click="hapus(item)">Hapus</button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!daftarTerfilter.length" class="empty-state">
          <span class="empty-mark" aria-hidden="true">⌕</span>
          <strong>{{ jumlahKomponen ? 'Komponen tidak ditemukan' : 'Belum ada komponen retribusi' }}</strong>
          <p>{{ jumlahKomponen ? 'Coba kata kunci atau filter jenis yang berbeda.' : 'Tambahkan komponen pertama untuk mulai mengelola tarif pasar.' }}</p>
          <button v-if="!jumlahKomponen" class="btn alt" type="button" @click="baru">Tambah komponen</button>
          <button v-else class="clear-filter" type="button" @click="query = ''; jenisAktif = 'Semua'">Hapus pencarian dan filter</button>
        </div>
      </div>
      <p class="table-footnote"><span aria-hidden="true">↳</span> Tarif per hari digunakan sebagai dasar perhitungan tagihan bulanan.</p>
    </section>

    <Modal :open="!!f" :title="f?.id ? 'Ubah komponen' : 'Komponen baru'" @close="f = null">
      <form v-if="f" class="levy-form" @submit.prevent="simpan">
        <p class="form-intro">Lengkapi informasi tarif yang akan digunakan dalam tagihan retribusi.</p>
        <div class="field"><label for="levy-name">Nama komponen</label><input id="levy-name" v-model="f.komponen" maxlength="80" placeholder="Contoh: Kebersihan" required></div>
        <div class="field"><label for="levy-kind">Jenis biaya</label><select id="levy-kind" v-model="f.jenis"><option>Sewa</option><option>Layanan</option></select></div>
        <div class="field"><label for="levy-price">Tarif per hari</label><div class="currency-input"><span>Rp</span><input id="levy-price" v-model.number="f.harga" type="number" min="1" step="1" inputmode="numeric" placeholder="0" required></div><small>Masukkan nominal dalam rupiah tanpa pemisah.</small></div>
        <button class="btn submit-button" type="submit">Simpan komponen</button>
      </form>
    </Modal>
  </main>
</template>

<style scoped>
.levy-page { --levy-ink: #243b2c; --levy-muted: #778379; --levy-line: #e5e9e2; --levy-green: #496c4d; --levy-pale: #f2f6ef; width: 100%; max-width: 1160px; margin: 0 auto; }
.levy-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 28px; }
.levy-kicker, .section-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; color: #718171; font-size: .68rem; font-weight: 750; letter-spacing: .13em; }
.levy-kicker span { width: 7px; height: 7px; border-radius: 50%; background: #628d63; }
.levy-heading h1 { margin: 0; color: var(--levy-ink); font-size: clamp(1.9rem, 3.2vw, 2.55rem); }
.levy-intro { margin-top: 8px; color: var(--levy-muted); font-size: .92rem; }
.levy-add { flex: none; min-height: 46px; border-radius: 11px; box-shadow: 0 4px 12px #345c3b1c; }
.levy-add span { font-size: 1.2rem; font-weight: 400; line-height: 1; }
.levy-summary { display: grid; grid-template-columns: 1fr 1.35fr 1.2fr 1.3fr; align-items: stretch; margin-bottom: 26px; border: 1px solid var(--levy-line); border-radius: 16px; background: #fff; overflow: hidden; }
.summary-item { display: grid; align-content: center; gap: 5px; min-width: 0; padding: 20px 23px; border-right: 1px solid var(--levy-line); }
.summary-label { color: #859086; font-size: .63rem; font-weight: 750; letter-spacing: .1em; }
.summary-item strong { overflow: hidden; color: var(--levy-ink); font-size: clamp(1.1rem, 1.7vw, 1.5rem); font-weight: 700; letter-spacing: -.035em; text-overflow: ellipsis; white-space: nowrap; }
.summary-item small { color: #8b958c; font-size: .72rem; }
.summary-featured strong { color: var(--levy-green); }
.summary-note { display: flex; align-items: center; gap: 11px; padding: 16px 19px; background: #f7f9f5; }
.summary-note-mark { display: grid; width: 25px; height: 25px; flex: none; place-items: center; border: 1px solid #d8e2d5; border-radius: 50%; color: var(--levy-green); font: 700 .75rem Georgia, serif; }
.summary-note p { color: #647266; font-size: .76rem; line-height: 1.5; }
.levy-list { padding: 25px 27px 17px; border: 1px solid var(--levy-line); border-radius: 16px; background: #fff; }
.list-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.section-kicker { margin-bottom: 6px; font-size: .61rem; }
.list-heading h2 { color: var(--levy-ink); font-size: 1.28rem; letter-spacing: -.02em; }
.result-count { color: #879187; font-size: .75rem; }
.list-tools { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 20px 0 8px; }
.search-box { display: flex; width: min(100%, 330px); height: 40px; align-items: center; gap: 9px; padding: 0 11px; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.search-box:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.search-box svg { width: 17px; height: 17px; flex: none; fill: none; stroke: #879187; stroke-width: 1.6; stroke-linecap: round; }
.search-box input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--levy-ink); font-size: .82rem; }
.search-box input::placeholder { color: #a0a89f; }
.search-box input::-webkit-search-cancel-button { cursor: pointer; }
.filter-tabs { display: flex; gap: 4px; padding: 3px; border-radius: 9px; background: #f4f6f2; }
.filter-tabs button { min-height: 31px; padding: 5px 12px; border: 0; border-radius: 7px; background: transparent; color: #7b867c; font-size: .75rem; font-weight: 600; transition: background-color .16s ease, color .16s ease, box-shadow .16s ease; }
.filter-tabs button.active { background: #fff; color: #365b3c; box-shadow: 0 1px 3px #20302012; }
.table-scroll { overflow-x: auto; }
.levy-table { width: 100%; border-collapse: collapse; text-align: left; }
.levy-table th { padding: 12px 12px; border-bottom: 1px solid #e9ece7; color: #889288; font-size: .64rem; font-weight: 700; letter-spacing: .075em; text-transform: uppercase; white-space: nowrap; }
.levy-table td { padding: 15px 12px; border-bottom: 1px solid #eef0ec; color: #626e63; font-size: .82rem; white-space: nowrap; }
.levy-table tbody tr:last-child td { border-bottom: 0; }
.levy-table th:first-child, .levy-table td:first-child { padding-left: 3px; }
.levy-table th:last-child, .levy-table td:last-child { padding-right: 3px; }
.levy-table .numeric { text-align: right; }
.component-name { color: #304335; font-weight: 650; }
.type-label { display: inline-flex; align-items: center; gap: 7px; color: #66766a; font-size: .76rem; }
.type-label i { width: 7px; height: 7px; border-radius: 50%; background: #9eae98; }
.type-rent i { background: #bc9a60; }
.type-service i { background: #739775; }
.price-cell { color: #344b38 !important; font-variant-numeric: tabular-nums; font-weight: 650; }
.price-cell small { margin-left: 5px; color: #9aa39a; font-size: .69rem; font-weight: 400; }
.edited-cell { color: #879187 !important; font-size: .75rem !important; }
.actions-cell { text-align: right; }
.action-button { padding: 5px 7px; border: 0; border-radius: 6px; background: transparent; color: #527557; font-size: .75rem; font-weight: 650; transition: background-color .16s ease; }
.action-button:hover { background: #f1f5ef; }
.delete-action { margin-left: 3px; color: #a16d62; }
.delete-action:hover { background: #faf2ef; }
.empty-state { display: grid; justify-items: center; gap: 8px; padding: 36px 18px 40px; text-align: center; }
.empty-mark { color: #82937f; font-size: 2rem; line-height: 1; }
.empty-state strong { color: var(--levy-ink); font-size: .96rem; }
.empty-state p { max-width: 390px; color: #859087; font-size: .8rem; }
.empty-state .btn { margin-top: 8px; }
.clear-filter { margin-top: 5px; padding: 5px 8px; border: 0; background: transparent; color: #527557; font-size: .8rem; font-weight: 650; }
.table-footnote { display: flex; gap: 8px; margin-top: 7px; padding-top: 13px; border-top: 1px solid #eef0ec; color: #929b92; font-size: .72rem; }
.table-footnote span { color: #6e8c70; }
.levy-form { padding-top: 1px; }
.form-intro { margin-bottom: 20px; color: #7b867c; font-size: .84rem; }
.levy-form .field { margin-bottom: 17px; }
.levy-form .field label { color: #405044; font-size: .81rem; }
.levy-form .field input, .levy-form .field select { min-height: 45px; border-color: #e1e6df; border-radius: 9px; font-size: .86rem; }
.levy-form .field small { color: #909a90; font-size: .72rem; }
.currency-input { display: flex; height: 45px; align-items: center; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.currency-input:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.currency-input > span { padding: 0 12px; border-right: 1px solid #edf0eb; color: #718071; font-size: .82rem; font-weight: 650; }
.levy-form .currency-input input { min-width: 0; border: 0; outline: 0; box-shadow: none; }
.submit-button { width: 100%; margin-top: 3px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
@media (max-width: 1000px) {
  .levy-summary { grid-template-columns: repeat(3, 1fr); }
  .summary-note { grid-column: 1 / -1; padding: 12px 20px; border-top: 1px solid var(--levy-line); }
  .summary-item:nth-child(3) { border-right: 0; }
}
@media (max-width: 680px) {
  .levy-heading { align-items: flex-start; flex-direction: column; gap: 17px; margin-bottom: 21px; }
  .levy-intro { max-width: 38ch; font-size: .85rem; }
  .levy-add { width: 100%; }
  .levy-summary { grid-template-columns: 1fr 1fr; margin-bottom: 18px; }
  .summary-item { padding: 15px 14px; }
  .summary-item:nth-child(2) { border-right: 0; }
  .summary-item:nth-child(3) { border-top: 1px solid var(--levy-line); border-right: 1px solid var(--levy-line); }
  .summary-item strong { font-size: 1.12rem; }
  .summary-item small { font-size: .66rem; }
  .summary-label { font-size: .56rem; }
  .summary-note { grid-column: 1 / -1; }
  .levy-list { padding: 19px 15px 14px; border-radius: 13px; }
  .list-heading { align-items: flex-start; flex-direction: column; gap: 6px; }
  .list-heading h2 { font-size: 1.15rem; }
  .result-count { font-size: .7rem; }
  .list-tools { align-items: stretch; flex-direction: column; gap: 9px; margin-top: 15px; }
  .search-box { width: 100%; }
  .filter-tabs { align-self: flex-start; }
  .levy-table { min-width: 670px; }
  .levy-table th, .levy-table td { padding-inline: 9px; }
  .table-footnote { font-size: .68rem; line-height: 1.45; }
}
@media (prefers-reduced-motion: reduce) { .filter-tabs button, .action-button { transition: none; } }
</style>
