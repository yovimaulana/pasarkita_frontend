<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import { rupiah, TIPE } from '@/services/mock'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'
import { themePreset } from '@/composables/useTheme'

const mode = ref('tabel')
const f = ref(null)
const isSaving = ref(false)
const query = ref('')
const statusAktif = ref('SEMUA')
const statuses = [
  { key: 'SEMUA', label: 'Semua' },
  { key: 'AVAILABLE', label: 'Tersedia' },
  { key: 'BOOKED', label: 'Disewa' },
  { key: 'NOT_AVAILABLE', label: 'Tidak dibuka' }
]

const stallsFiltered = computed(() => db.lapak.filter(stall => {
  const term = query.value.trim().toLowerCase()
  const matchesSearch = !term || [stall.kode, stall.lokasi, stall.nama, TIPE[stall.tipe]].some(value => String(value || '').toLowerCase().includes(term))
  return matchesSearch && (statusAktif.value === 'SEMUA' || stall.status === statusAktif.value)
}))
const counts = computed(() => ({
  total: db.lapak.length,
  available: db.lapak.filter(stall => stall.status === 'AVAILABLE').length,
  booked: db.lapak.filter(stall => stall.status === 'BOOKED').length,
  closed: db.lapak.filter(stall => stall.status === 'NOT_AVAILABLE').length
}))
const currentStatusLabel = status => ({ AVAILABLE: 'Tersedia', BOOKED: 'Disewa', NOT_AVAILABLE: 'Tidak dibuka' })[status] || status

const baru = () => { f.value = { kode: '', lokasi: '', status: 'AVAILABLE', harga: 0, tipe: 'KIOS', x: 380, y: 380, w: 46, h: 62, barang: [], nama: '' } }
const ubah = stall => { f.value = { ...stall } }
const pin = event => {
  const rect = event.currentTarget.getBoundingClientRect()
  f.value.x = Math.max(0, Math.min(754, Math.round((event.clientX - rect.left) / rect.width * 800 - 23)))
  f.value.y = Math.max(0, Math.min(378, Math.round((event.clientY - rect.top) / rect.height * 440 - 31)))
}
const tutupForm = () => {
  if (!isSaving.value) f.value = null
}
const simpan = async () => {
  if (isSaving.value) return
  const kode = f.value?.kode?.trim()
  const harga = Number(f.value?.harga)
  if (!kode || !Number.isFinite(harga) || harga <= 0) return toast('Kode lapak dan harga sewa wajib diisi.', 'err')
  const duplikat = db.lapak.some(stall => stall.kode.toLowerCase() === kode.toLowerCase() && stall.id !== f.value.id)
  if (duplikat) return toast('Kode lapak sudah digunakan.', 'err')
  isSaving.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  const entry = { ...f.value, kode, harga }
  if (f.value.id !== undefined) Object.assign(db.lapak.find(stall => stall.id === f.value.id), entry)
  else db.lapak.push({ ...entry, id: Date.now() })
  f.value = null
  isSaving.value = false
  toast('Data lapak tersimpan.')
}
</script>

<template>
  <main class="stall-page">
    <header class="stall-heading">
      <div>
        <p class="stall-kicker"><span></span> PENGELOLAAN PASAR</p>
        <h1>Master lapak</h1>
        <p class="stall-intro">Pantau ketersediaan lapak, lokasi di denah, dan informasi sewanya.</p>
      </div>
      <div class="heading-actions">
        <div class="view-switch" role="group" aria-label="Pilih tampilan lapak">
          <button type="button" :class="{ active: mode === 'tabel' }" :aria-pressed="mode === 'tabel'" @click="mode = 'tabel'"><span aria-hidden="true">☷</span> Daftar</button>
          <button type="button" :class="{ active: mode === 'peta' }" :aria-pressed="mode === 'peta'" @click="mode = 'peta'"><span aria-hidden="true">⌖</span> Denah</button>
        </div>
        <button class="btn add-stall" type="button" @click="baru"><span aria-hidden="true">＋</span> Tambah lapak</button>
      </div>
    </header>

    <section class="stall-overview" aria-label="Ringkasan lapak">
      <div class="overview-title"><span class="overview-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 10.5 12 4l9 6.5V21H3V10.5Z"></path><path d="M8 21v-7h8v7M3 10.5h18"></path></svg></span><div><span class="overview-caption">TOTAL LAPAK</span><strong>{{ counts.total }}</strong></div></div>
      <button v-for="item in statuses.slice(1)" :key="item.key" class="overview-stat" :class="`stat-${item.key.toLowerCase()}`" type="button" @click="statusAktif = statusAktif === item.key ? 'SEMUA' : item.key">
        <span class="stat-indicator"></span><span class="stat-label">{{ item.label }}</span><strong>{{ counts[item.key === 'AVAILABLE' ? 'available' : item.key === 'BOOKED' ? 'booked' : 'closed'] }}</strong><span class="stat-hint">{{ item.key === 'AVAILABLE' ? 'siap disewakan' : item.key === 'BOOKED' ? 'sedang digunakan' : 'nonaktif' }}</span>
      </button>
    </section>

    <section class="stall-workspace" aria-labelledby="stall-list-heading">
      <div class="workspace-heading">
        <div><p class="section-kicker">INVENTARIS PASAR</p><h2 id="stall-list-heading">Data lapak</h2></div>
        <span class="result-count">Menampilkan <b>{{ stallsFiltered.length }}</b> dari {{ counts.total }} lapak</span>
      </div>
      <div class="workspace-tools">
        <label class="search-box">
          <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg>
          <input v-model="query" type="search" placeholder="Cari kode, lokasi, atau penyewa…" aria-label="Cari lapak">
        </label>
        <div class="status-filters" role="group" aria-label="Filter status lapak">
          <button v-for="item in statuses" :key="item.key" type="button" :class="{ active: statusAktif === item.key }" :aria-pressed="statusAktif === item.key" @click="statusAktif = item.key">{{ item.label }}</button>
        </div>
      </div>

      <div v-if="mode === 'peta'" class="map-panel">
        <div class="map-instruction"><span aria-hidden="true">⌖</span><p>Pilih penanda lapak di denah untuk melihat dan mengubah datanya.</p><small>{{ stallsFiltered.length }} penanda ditampilkan</small></div>
        <StallMap :stalls="db.lapak" :filter="stall => stallsFiltered.some(item => item.id === stall.id)" :dark-theme="themePreset === 'emerald-dark'" @select="ubah" />
      </div>

      <div v-else class="table-scroll">
        <table class="stall-table">
          <thead><tr><th scope="col">Lapak</th><th scope="col">Lokasi</th><th scope="col">Tipe</th><th scope="col">Status</th><th scope="col" class="numeric">Sewa / 6 bulan</th><th scope="col"><span class="visually-hidden">Aksi</span></th></tr></thead>
          <tbody v-if="stallsFiltered.length">
            <tr v-for="stall in stallsFiltered" :key="stall.id">
              <td><span class="stall-code">{{ stall.kode }}</span><small v-if="stall.nama" class="tenant-name">{{ stall.nama }}</small></td>
              <td class="location-cell">{{ stall.lokasi || '—' }}</td>
              <td><span class="type-chip">{{ TIPE[stall.tipe] || stall.tipe }}</span></td>
              <td><span class="status-chip" :class="`status-${stall.status.toLowerCase()}`"><i></i>{{ currentStatusLabel(stall.status) }}</span></td>
              <td class="numeric rent-cell">{{ rupiah(stall.harga) }}</td>
              <td class="action-cell"><button type="button" class="edit-button" :aria-label="`Ubah lapak ${stall.kode}`" @click="ubah(stall)">Ubah <span aria-hidden="true">↗</span></button></td>
            </tr>
          </tbody>
        </table>
        <div v-if="!stallsFiltered.length" class="empty-state"><span aria-hidden="true">⌕</span><strong>Lapak tidak ditemukan</strong><p>Coba kata kunci atau status yang berbeda.</p><button type="button" @click="query = ''; statusAktif = 'SEMUA'">Hapus pencarian dan filter</button></div>
      </div>
      <footer class="workspace-footer"><span><i class="available-dot"></i>{{ counts.available }} tersedia</span><span><i class="booked-dot"></i>{{ counts.booked }} disewa</span><span><i class="closed-dot"></i>{{ counts.closed }} tidak dibuka</span><small>Pilih “Ubah” untuk memperbarui informasi lapak.</small></footer>
    </section>

    <Modal :open="!!f" :title="f?.id !== undefined ? `Ubah lapak ${f.kode}` : 'Lapak baru'" @close="tutupForm">
      <form v-if="f" class="stall-form" @submit.prevent="simpan">
        <p class="form-intro">Atur informasi dasar dan posisi lapak pada denah pasar.</p>
        <div class="form-grid">
          <div class="field"><label for="stall-code-input">Kode lapak</label><input id="stall-code-input" v-model="f.kode" :disabled="isSaving" maxlength="20" placeholder="Contoh: A-17" required></div>
          <div class="field"><label for="stall-type-input">Tipe lapak</label><select id="stall-type-input" v-model="f.tipe" :disabled="isSaving"><option v-for="(label, key) in TIPE" :key="key" :value="key">{{ label }}</option></select></div>
          <div class="field form-wide"><label for="stall-location-input">Lokasi</label><input id="stall-location-input" v-model="f.lokasi" :disabled="isSaving" maxlength="80" placeholder="Contoh: Blok A, baris 2"></div>
          <div class="field"><label for="stall-status-input">Status</label><select id="stall-status-input" v-model="f.status" :disabled="isSaving"><option value="AVAILABLE">Tersedia</option><option value="BOOKED">Disewa</option><option value="NOT_AVAILABLE">Tidak dibuka</option></select></div>
          <div class="field"><label for="stall-rent-input">Sewa per 6 bulan</label><div class="currency-input"><span>Rp</span><input id="stall-rent-input" v-model.number="f.harga" :disabled="isSaving" type="number" min="1" step="1" inputmode="numeric" placeholder="0" required></div></div>
        </div>
        <div class="position-field"><div class="position-heading"><div><label>Posisi pada denah</label><small>Klik area denah untuk memindahkan penanda.</small></div><span>{{ f.kode || 'Lapak baru' }}</span></div>
          <svg class="position-map" :class="{ disabled: isSaving, 'dark-theme': themePreset === 'emerald-dark' }" viewBox="0 0 800 440" role="img" aria-label="Pilih lokasi lapak pada denah pasar" @click="!isSaving && pin($event)"><rect width="800" height="440" rx="12" :fill="themePreset === 'emerald-dark' ? '#18181b' : '#f6f8f4'"/><path d="M269 50v355M531 50v355M24 311h752" :stroke="themePreset === 'emerald-dark' ? '#303036' : '#e6ece3'" stroke-width="18" stroke-linecap="round"/><text x="40" y="39">BLOK A</text><text x="300" y="39">BLOK B</text><text x="560" y="39">BLOK C</text><rect v-for="stall in db.lapak" :key="stall.id" :x="stall.x" :y="stall.y" :width="stall.w" :height="stall.h" rx="5" :fill="themePreset === 'emerald-dark' ? '#303036' : '#dce9d9'" :stroke="themePreset === 'emerald-dark' ? '#52525b' : '#fff'" stroke-width="2"/><rect :x="f.x" :y="f.y" :width="f.w" :height="f.h" rx="6" :fill="themePreset === 'emerald-dark' ? '#065f46' : '#6f946c'" :stroke="themePreset === 'emerald-dark' ? '#6ee7b7' : '#fff'" stroke-width="3"/><text class="position-code" :x="f.x + f.w / 2" :y="f.y + f.h / 2 + 3">{{ f.kode || '?' }}</text></svg>
        </div>
        <div v-if="isSaving" class="stall-save-progress" role="status" aria-label="Sedang menyimpan data lapak"><span></span></div>
        <p v-if="isSaving" class="stall-save-progress-label">Menyimpan perubahan lapak…</p>
        <button class="btn save-stall" type="submit" :disabled="isSaving" :aria-busy="isSaving"><span>{{ isSaving ? 'Menyimpan…' : 'Simpan lapak' }}</span><span v-if="isSaving" class="stall-save-spinner" aria-hidden="true"></span></button>
      </form>
    </Modal>
  </main>
</template>

<style scoped>
.stall-page { --stall-ink: #263c2d; --stall-muted: #788479; --stall-line: #e5eae3; --stall-green: #496c4d; width: 100%; max-width: 1160px; margin: 0 auto; }
.stall-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; margin-bottom: 26px; }
.stall-kicker, .section-kicker { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; color: #718171; font-size: .68rem; font-weight: 750; letter-spacing: .13em; }
.stall-kicker > span { width: 7px; height: 7px; border-radius: 50%; background: #628d63; }
.stall-heading h1 { margin: 0; color: var(--stall-ink); font-size: clamp(1.9rem, 3.2vw, 2.55rem); }
.stall-intro { margin-top: 8px; color: var(--stall-muted); font-size: .92rem; }
.heading-actions { display: flex; align-items: center; gap: 10px; }
.view-switch { display: flex; padding: 3px; border: 1px solid #e5e9e3; border-radius: 10px; background: #fff; }
.view-switch button { display: inline-flex; min-height: 36px; align-items: center; gap: 6px; padding: 6px 11px; border: 0; border-radius: 7px; background: transparent; color: #7a867b; font-size: .76rem; font-weight: 650; transition: background .16s ease, color .16s ease; }
.view-switch button.active { background: #edf3eb; color: #3c6541; }
.view-switch button span { font-size: 1rem; }
.add-stall { min-height: 44px; border-radius: 10px; }
.add-stall span { font-size: 1.2rem; line-height: 1; }
.stall-overview { display: grid; grid-template-columns: 1.05fr repeat(3, 1fr); margin-bottom: 23px; border: 1px solid var(--stall-line); border-radius: 15px; background: #fff; overflow: hidden; }
.overview-title, .overview-stat { display: flex; min-width: 0; align-items: center; gap: 12px; padding: 17px 20px; border-right: 1px solid var(--stall-line); }
.overview-title { background: #f8faf7; }
.overview-title > div { display: grid; gap: 4px; }
.overview-icon { display: grid; width: 37px; height: 37px; flex: none; place-items: center; border: 1px solid #dce6d9; border-radius: 10px; color: #608365; }
.overview-icon svg { width: 19px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.overview-caption, .stat-label { color: #879187; font-size: .62rem; font-weight: 750; letter-spacing: .075em; }
.overview-title strong { color: var(--stall-ink); font-size: 1.3rem; line-height: 1; }
.overview-stat { position: relative; flex-wrap: wrap; gap: 0 8px; border-top: 0; border-bottom: 0; border-left: 0; background: #fff; text-align: left; cursor: pointer; transition: background .16s ease; }
.overview-stat:hover { background: #fbfcfa; }
.overview-stat:last-child { border-right: 0; }
.stat-indicator { width: 7px; height: 7px; border-radius: 50%; background: var(--kosong-bar); }
.stat-booked .stat-indicator { background: var(--disewa-bar); }
.stat-not_available .stat-indicator { background: var(--tutup-bar); }
.stat-label { color: #788479; font-size: .72rem; letter-spacing: 0; }
.overview-stat strong { width: 100%; margin: 5px 0 0 15px; color: var(--stall-ink); font-size: 1.18rem; line-height: 1; }
.stat-hint { width: 100%; margin: 4px 0 0 15px; color: #9aa39a; font-size: .67rem; }
.stall-workspace { padding: 24px 26px 14px; border: 1px solid var(--stall-line); border-radius: 15px; background: #fff; }
.workspace-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
.section-kicker { margin-bottom: 6px; font-size: .61rem; }
.workspace-heading h2 { color: var(--stall-ink); font-size: 1.28rem; letter-spacing: -.02em; }
.result-count { color: #899389; font-size: .74rem; }
.result-count b { color: #536b56; }
.workspace-tools { display: flex; align-items: center; justify-content: space-between; gap: 15px; margin: 19px 0 8px; }
.search-box { display: flex; width: min(100%, 355px); height: 40px; align-items: center; gap: 9px; padding: 0 11px; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.search-box:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.search-box svg { width: 17px; height: 17px; flex: none; fill: none; stroke: #879187; stroke-width: 1.6; stroke-linecap: round; }
.search-box input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--stall-ink); font-size: .8rem; }
.search-box input::placeholder { color: #a0a89f; }
.search-box input::-webkit-search-cancel-button { cursor: pointer; }
.status-filters { display: flex; gap: 3px; padding: 3px; border-radius: 9px; background: #f4f6f2; }
.status-filters button { min-height: 31px; padding: 5px 11px; border: 0; border-radius: 7px; background: transparent; color: #7c877d; font-size: .72rem; font-weight: 600; white-space: nowrap; transition: background .16s ease, color .16s ease, box-shadow .16s ease; }
.status-filters button.active { background: var(--kosong-bg); color: var(--ink); box-shadow: 0 1px 3px #20302012; }
.table-scroll { overflow-x: auto; }
.stall-table { width: 100%; border-collapse: collapse; text-align: left; }
.stall-table th { padding: 12px 12px; border-bottom: 1px solid #e9ece7; color: #889288; font-size: .64rem; font-weight: 700; letter-spacing: .075em; text-transform: uppercase; white-space: nowrap; }
.stall-table td { padding: 12px 12px; border-bottom: 1px solid #eef0ec; color: #637064; font-size: .8rem; white-space: nowrap; }
.stall-table tbody tr:last-child td { border-bottom: 0; }
.stall-table th:first-child, .stall-table td:first-child { padding-left: 3px; }
.stall-table th:last-child, .stall-table td:last-child { padding-right: 3px; }
.stall-table .numeric { text-align: right; }
.stall-code { display: block; color: #304536; font-weight: 700; }
.tenant-name { display: block; margin-top: 2px; color: #909a91; font-size: .68rem; }
.location-cell { color: #788479 !important; font-size: .76rem !important; }
.type-chip { display: inline-flex; padding: 4px 8px; border: 1px solid #e9ede7; border-radius: 6px; background: #fafbf9; color: #667267; font-size: .7rem; }
.status-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px; border-radius: 6px; background: var(--kosong-bg); color: var(--ink); font-size: .69rem; font-weight: 650; }
.status-chip i { width: 6px; height: 6px; border-radius: 50%; background: var(--kosong-bar); }
.status-chip.status-booked { background: var(--disewa-bg); }
.status-chip.status-booked i { background: var(--disewa-bar); }
.status-chip.status-not_available { background: var(--tutup-bg); }
.status-chip.status-not_available i { background: var(--tutup-bar); }
.rent-cell { color: #344b38 !important; font-variant-numeric: tabular-nums; font-weight: 650; }
.action-cell { text-align: right; }
.edit-button { padding: 6px 8px; border: 0; border-radius: 6px; background: transparent; color: #527557; font-size: .74rem; font-weight: 650; transition: background .16s ease; }
.edit-button:hover { background: #f1f5ef; }
.edit-button span { margin-left: 2px; }
.empty-state { display: grid; justify-items: center; gap: 7px; padding: 37px 18px 42px; text-align: center; }
.empty-state > span { color: #82937f; font-size: 2rem; line-height: 1; }
.empty-state strong { color: var(--stall-ink); font-size: .95rem; }
.empty-state p { color: #859087; font-size: .78rem; }
.empty-state button { margin-top: 3px; padding: 5px 8px; border: 0; background: transparent; color: #527557; font-size: .78rem; font-weight: 650; }
.workspace-footer { display: flex; align-items: center; gap: 15px; min-height: 40px; margin-top: 7px; padding-top: 10px; border-top: 1px solid #eef0ec; color: #758075; font-size: .7rem; }
.workspace-footer > span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.workspace-footer i { width: 7px; height: 7px; border-radius: 50%; }
.available-dot { background: #79a276; }.booked-dot { background: #c49a4a; }.closed-dot { background: #98a199; }
.workspace-footer small { margin-left: auto; color: #9aa39a; font-size: .67rem; }
.map-panel { margin-top: 8px; }
.map-instruction { display: flex; align-items: center; gap: 8px; padding: 0 0 10px; color: #718071; }
.map-instruction > span { color: #648667; font-size: 1.1rem; }
.map-instruction p { font-size: .76rem; }
.map-instruction small { margin-left: auto; color: #929b92; font-size: .68rem; white-space: nowrap; }
.stall-form { padding-top: 1px; }
.form-intro { margin-bottom: 17px; color: #7b867c; font-size: .82rem; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 13px; }
.stall-form .field { margin-bottom: 14px; }
.stall-form .field label, .position-heading label { color: #405044; font-size: .79rem; font-weight: 600; }
.stall-form .field input, .stall-form .field select { min-height: 43px; border-color: #e1e6df; border-radius: 9px; font-size: .83rem; }
.form-wide { grid-column: 1 / -1; }
.currency-input { display: flex; height: 43px; align-items: center; border: 1px solid #e1e6df; border-radius: 9px; background: #fff; }
.currency-input:focus-within { border-color: #8da98b; box-shadow: 0 0 0 3px #edf4eb; }
.currency-input > span { padding: 0 11px; border-right: 1px solid #edf0eb; color: #718071; font-size: .8rem; font-weight: 650; }
.stall-form .currency-input input { min-width: 0; border: 0; outline: 0; box-shadow: none; }
.position-field { margin: 0 0 17px; }
.position-heading { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 8px; }
.position-heading > div { display: grid; gap: 3px; }
.position-heading small { color: #939c93; font-size: .68rem; }
.position-heading > span { padding: 4px 8px; border-radius: 6px; background: #edf4eb; color: #456d49; font-size: .7rem; font-weight: 700; }
.position-map { display: block; width: 100%; max-height: 215px; border: 1px solid #e5eae3; border-radius: 11px; cursor: crosshair; }
.position-map.disabled { cursor: wait; opacity: .75; }
.position-map > text { fill: #718171; font: 700 10px var(--f-b); letter-spacing: 1.2px; }
.position-map .position-code { fill: #fff; font: 700 10px var(--f-b); text-anchor: middle; pointer-events: none; }
.save-stall { width: 100%; }
.save-stall:disabled { opacity: .75; cursor: wait; }
.stall-save-progress { height: 5px; overflow: hidden; margin: 2px 0; border-radius: 999px; background: #e6ece4; }
.stall-save-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #496c4d, #8aaa75); transform: scaleX(0); transform-origin: left; animation: stall-save-progress 1.1s ease-out forwards; }
.stall-save-progress-label { margin: 0 0 8px; color: #496c4d; font-size: .72rem; line-height: 1.45; font-weight: 650; }
.stall-save-spinner { display: inline-block; width: 14px; height: 14px; margin-left: 7px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: stall-save-spin .65s linear infinite; }
@keyframes stall-save-progress { to { transform: scaleX(1); } }
@keyframes stall-save-spin { to { transform: rotate(360deg); } }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
@media (max-width: 1000px) {
  .stall-overview { grid-template-columns: repeat(4, 1fr); }
  .overview-title, .overview-stat { padding: 15px 13px; }
  .overview-title { gap: 9px; }
  .overview-icon { width: 32px; height: 32px; }
  .overview-stat { gap: 0 6px; }
}
@media (max-width: 760px) {
  .stall-heading { align-items: flex-start; flex-direction: column; gap: 16px; margin-bottom: 20px; }
  .stall-intro { max-width: 42ch; font-size: .85rem; }
  .heading-actions { width: 100%; justify-content: space-between; }
  .stall-overview { grid-template-columns: 1fr 1fr; margin-bottom: 17px; }
  .overview-title, .overview-stat { min-height: 76px; padding: 13px; border-bottom: 1px solid var(--stall-line); }
  .overview-title, .overview-stat:nth-child(2) { border-right: 1px solid var(--stall-line); }
  .overview-stat:nth-child(3) { border-right: 0; }
  .overview-stat:nth-child(4) { border-bottom: 0; border-right: 0; }
  .overview-title { border-bottom: 0; }
  .overview-stat strong { font-size: 1.05rem; }
  .stall-workspace { padding: 19px 14px 12px; border-radius: 13px; }
  .workspace-heading { align-items: flex-start; flex-direction: column; gap: 5px; }
  .workspace-heading h2 { font-size: 1.15rem; }
  .workspace-tools { align-items: stretch; flex-direction: column; gap: 9px; margin-top: 15px; }
  .search-box { width: 100%; }
  .status-filters { align-self: flex-start; max-width: 100%; overflow-x: auto; }
  .stall-table { min-width: 690px; }
  .stall-table th, .stall-table td { padding-inline: 9px; }
  .workspace-footer { flex-wrap: wrap; gap: 8px 13px; }
  .workspace-footer small { width: 100%; margin: 0; }
  .map-instruction { flex-wrap: wrap; }
  .map-instruction small { margin-left: auto; }
}
@media (max-width: 430px) {
  .heading-actions { align-items: stretch; flex-direction: column; }
  .view-switch { justify-content: stretch; }
  .view-switch button { flex: 1; justify-content: center; }
  .add-stall { width: 100%; }
  .form-grid { grid-template-columns: 1fr; }
  .form-wide { grid-column: auto; }
}
@media (prefers-reduced-motion: reduce) { .view-switch button, .overview-stat, .status-filters button, .edit-button { transition: none; } }
</style>
