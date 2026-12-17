<script setup>
import { ref, computed } from 'vue'
import { db } from '@/services/store'
import { KOMODITAS } from '@/services/mock'
import { useAuth } from '@/composables/useAuth'
import { themePreset } from '@/composables/useTheme'
import { toast } from '@/composables/useToast'
import StallMap from '@/components/StallMap.vue'

const { user } = useAuth()
const selectedId = ref(null)
const editingId = ref(null)
const draftName = ref('')
const draftGoods = ref([])
const otherInput = ref('')
const draftOpenDays = ref([])
const draftOpenTime = ref('')
const draftCloseTime = ref('')
const draftPhotos = ref([])
const commodityQuery = ref('')
const weekDays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']
const normalizedName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const catalogGoods = new Set(Object.values(KOMODITAS).flat())
const ownedStalls = computed(() => db.milik.filter(stall => stall.pemilik
  ? normalizedName(stall.pemilik) === normalizedName(user.value?.nama)
  : normalizedName(user.value?.nama) === 'bu sri'))
const mapStalls = computed(() => db.lapak.map(stall => {
  const owned = ownedStalls.value.find(item => item.kode === stall.kode)
  return owned ? { ...stall, isOwned: true, status: 'BOOKED', nama: owned.nama, barang: owned.barang } : stall
}))
const selectedMapStall = computed(() => mapStalls.value.find(stall => stall.kode === ownedStalls.value.find(item => item.id === selectedId.value)?.kode) || null)
const activeDraftGoods = computed(() => draftGoods.value.filter(good => !catalogGoods.has(good)))
const filteredCommodities = computed(() => Object.entries(KOMODITAS).map(([category, items]) => ({
  category,
  items: items.filter(item => item.toLocaleLowerCase('id').includes(commodityQuery.value.trim().toLocaleLowerCase('id')))
})).filter(group => group.items.length))
const selectedCount = computed(() => ownedStalls.value.reduce((sum, stall) => sum + (stall.barang?.length || 0), 0))
const nearExpiryCount = computed(() => ownedStalls.value.filter(stall => {
  const end = new Date(`${stall.akhir}T00:00:00`)
  return Math.ceil((end - new Date()) / 864e5) <= 30
}).length)
const formatDate = date => new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const selectStall = stall => { selectedId.value = stall.id }
const startEdit = stall => {
  selectedId.value = stall.id
  editingId.value = stall.id
  draftName.value = stall.nama
  draftGoods.value = [...(stall.barang || [])]
  draftOpenDays.value = [...(stall.hariBuka || weekDays)]
  draftOpenTime.value = stall.jamBuka || '08:00'
  draftCloseTime.value = stall.jamTutup || '17:00'
  draftPhotos.value = [...(stall.fotoLapak || [])]
  otherInput.value = ''
  commodityQuery.value = ''
}
const cancelEdit = () => {
  editingId.value = null
  otherInput.value = ''
  draftPhotos.value = []
}
const toggleOpenDay = day => {
  draftOpenDays.value = draftOpenDays.value.includes(day)
    ? draftOpenDays.value.filter(item => item !== day)
    : [...draftOpenDays.value, day]
}
const addPhotos = event => {
  const files = [...(event.target.files || [])]
  event.target.value = ''
  const imageFiles = files.filter(file => file.type.startsWith('image/'))
  if (imageFiles.length !== files.length) toast('File yang dipilih harus berupa gambar.', 'err')
  if (!imageFiles.length) return
  imageFiles.forEach(file => {
    if (file.size > 5 * 1024 * 1024) {
      toast(`Foto ${file.name} melebihi ukuran maksimal 5 MB.`, 'err')
      return
    }
    const reader = new FileReader()
    reader.onload = () => { draftPhotos.value.push(String(reader.result)) }
    reader.readAsDataURL(file)
  })
}
const removePhoto = index => { draftPhotos.value.splice(index, 1) }
const toggleCommodity = item => {
  draftGoods.value = draftGoods.value.includes(item)
    ? draftGoods.value.filter(good => good !== item)
    : [...draftGoods.value, item]
}
const addOtherGood = () => {
  const item = otherInput.value.trim()
  if (!item) return
  if (draftGoods.value.some(good => good.toLocaleLowerCase('id') === item.toLocaleLowerCase('id'))) {
    toast('Barang tersebut sudah ada di daftar.')
    return
  }
  draftGoods.value.push(item)
  otherInput.value = ''
}
const removeGood = item => { draftGoods.value = draftGoods.value.filter(good => good !== item) }
const saveChanges = stall => {
  const name = draftName.value.trim()
  if (!name) {
    toast('Nama lapak atau usaha wajib diisi.', 'err')
    return
  }
  if (!draftGoods.value.length) {
    toast('Pilih setidaknya satu barang dagangan.', 'err')
    return
  }
  if (!draftOpenDays.value.length) {
    toast('Pilih setidaknya satu hari buka.', 'err')
    return
  }
  if (!draftOpenTime.value || !draftCloseTime.value) {
    toast('Jam buka dan jam tutup wajib diisi.', 'err')
    return
  }
  if (draftCloseTime.value <= draftOpenTime.value) {
    toast('Jam tutup harus setelah jam buka.', 'err')
    return
  }
  stall.nama = name
  stall.barang = [...draftGoods.value]
  stall.hariBuka = [...draftOpenDays.value]
  stall.jamBuka = draftOpenTime.value
  stall.jamTutup = draftCloseTime.value
  stall.fotoLapak = [...draftPhotos.value]
  const master = db.lapak.find(item => item.kode === stall.kode)
  if (master) {
    master.nama = name
    master.barang = [...draftGoods.value]
    master.hariBuka = [...draftOpenDays.value]
    master.jamBuka = draftOpenTime.value
    master.jamTutup = draftCloseTime.value
    master.fotoLapak = [...draftPhotos.value]
  }
  editingId.value = null
  otherInput.value = ''
  toast('Profil lapak berhasil diperbarui.')
}
const formatOpeningDays = days => days?.length ? days.join(', ') : 'Hari buka belum diatur'
const openingHours = stall => stall.jamBuka && stall.jamTutup ? `${stall.jamBuka} – ${stall.jamTutup}` : 'Jam buka belum diatur'
</script>

<template>
  <div class="merchant-profile">
    <header class="profile-heading">
      <div>
        <p class="profile-eyebrow"><span></span> IDENTITAS USAHA ANDA</p>
        <h1>Profil usaha</h1>
        <p class="profile-intro">Kelola informasi pedagang dan barang dagangan untuk setiap lapak yang Anda sewa.</p>
      </div>
      <router-link class="renewal-link" to="/perpanjangan"><span aria-hidden="true">↗</span>Kelola masa sewa</router-link>
    </header>

    <section class="profile-overview" aria-label="Ringkasan profil usaha">
      <div class="overview-metric"><strong>{{ ownedStalls.length }}</strong><span>Lapak yang dimiliki</span></div>
      <div class="overview-rule"></div>
      <div class="overview-metric"><strong>{{ selectedCount }}</strong><span>Jenis barang dagangan</span></div>
      <div class="overview-rule"></div>
      <div class="overview-metric"><strong>{{ nearExpiryCount }}</strong><span>Masa sewa ≤ 30 hari</span></div>
      <div class="overview-note"><span class="overview-note-dot"></span>Profil ditampilkan pada direktori pasar</div>
    </section>

    <section class="profile-map-section" aria-label="Peta lokasi lapak usaha">
      <header class="section-heading">
        <div><p class="section-kicker">LOKASI USAHA</p><h2>Lapak Anda di pasar</h2><p>Pilih penanda hijau untuk menemukan informasi lapak terkait.</p></div>
        <span class="map-owned-pill"><i></i>{{ ownedStalls.length }} lokasi</span>
      </header>
      <StallMap :stalls="mapStalls" :selected="selectedMapStall" :filter="stall => stall.isOwned" :dark-theme="themePreset === 'emerald-dark'" legend-mode="owned" @select="selectStall(ownedStalls.find(item => item.kode === $event.kode))" />
      <div v-if="!ownedStalls.length" class="map-empty-overlay">Lapak yang sudah aktif disewa akan ditandai di peta ini.</div>
      <div v-if="selectedMapStall" class="map-selection-summary"><span class="selection-pin" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M16 8.3c0 4.2-6 9.2-6 9.2S4 12.5 4 8.3a6 6 0 1 1 12 0Z"></path><circle cx="10" cy="8" r="2"></circle></svg></span><div><strong>{{ selectedMapStall.nama }}</strong><span>Lapak {{ selectedMapStall.kode }} · {{ selectedMapStall.lokasi }}</span></div><button type="button" @click="startEdit(ownedStalls.find(item => item.kode === selectedMapStall.kode))">Edit detail <span aria-hidden="true">→</span></button></div>
    </section>

    <section class="owned-businesses" aria-label="Detail lapak usaha">
      <header class="business-list-heading"><div><p class="section-kicker">RINGKASAN USAHA</p><h2>Informasi setiap lapak</h2><p>Perbarui nama dan komoditas yang dijual. Periode sewa tercatat dari pembayaran.</p></div><span class="business-count">{{ ownedStalls.length }} lapak</span></header>

      <div v-if="ownedStalls.length" class="business-grid">
        <article v-for="(stall, index) in ownedStalls" :key="stall.id" :class="['business-card', { selected: selectedId === stall.id, editing: editingId === stall.id }]">
          <header class="business-card-header">
            <div class="business-identity">
              <span class="business-avatar" aria-hidden="true">{{ stall.kode.split('-')[0] }}</span>
              <div><span class="business-code">LAPAK {{ stall.kode }} <i>·</i> {{ stall.lokasi || `Blok ${stall.kode.split('-')[0]}` }}</span><h3 v-if="editingId !== stall.id">{{ stall.nama }}</h3><span v-else class="editing-label">Mengubah informasi usaha</span></div>
            </div>
            <button v-if="editingId !== stall.id" class="edit-profile-button" type="button" :aria-label="`Edit ${stall.nama}`" @click="startEdit(stall)"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.8 4.2 3 3M4 16l3.5-.7 8.7-8.7a2.1 2.1 0 0 0-3-3l-8.7 8.7L4 16Z"></path></svg><span>Edit</span></button>
            <span v-else class="editing-badge"><i></i>Mode edit</span>
          </header>

          <div class="lease-period"><span class="lease-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><rect x="3" y="4.5" width="14" height="12" rx="2"></rect><path d="M6.5 3v3m7-3v3M3 8h14"></path></svg></span><div><span>Masa sewa</span><strong>{{ formatDate(stall.mulai) }} <i>—</i> {{ formatDate(stall.akhir) }}</strong></div><span :class="['lease-status', new Date(`${stall.akhir}T00:00:00`) - new Date() <= 30 * 864e5 ? 'near' : 'active']"><i></i>{{ new Date(`${stall.akhir}T00:00:00`) - new Date() <= 30 * 864e5 ? 'Segera berakhir' : 'Aktif' }}</span></div>

          <div v-if="editingId !== stall.id" class="goods-display">
            <div class="opening-display">
              <div class="goods-heading"><h4>Jam operasional</h4><span>{{ openingHours(stall) }}</span></div>
              <p>{{ formatOpeningDays(stall.hariBuka) }}</p>
            </div>
            <div class="goods-heading"><h4>Barang yang dijual</h4><span>{{ stall.barang?.length || 0 }} jenis</span></div>
            <div v-if="stall.barang?.length" class="goods-tags"><span v-for="good in stall.barang" :key="good">{{ good }}</span></div>
            <p v-else class="goods-empty">Belum ada barang dagangan tercatat.</p>
            <div style="margin-top: 1rem" v-if="stall.fotoLapak?.length" class="stall-photo-gallery" aria-label="Foto lapak">
              <img v-for="(photo, photoIndex) in stall.fotoLapak" :key="`${stall.id}-${photoIndex}`" :src="photo" :alt="`Foto lapak ${stall.kode} ${photoIndex + 1}`">
            </div>
          </div>

          <form v-else class="business-edit-form" @submit.prevent="saveChanges(stall)">
            <label class="profile-field"><span>Nama lapak / usaha</span><input v-model="draftName" type="text" placeholder="Nama usaha" required></label>
            <fieldset class="opening-editor">
              <legend>Hari dan jam buka</legend>
              <div class="day-choices">
                <button v-for="day in weekDays" :key="day" type="button" :class="['day-chip', { chosen: draftOpenDays.includes(day) }]" :aria-pressed="draftOpenDays.includes(day)" @click="toggleOpenDay(day)">{{ day.slice(0, 3) }}</button>
              </div>
              <div class="time-fields">
                <label class="profile-field"><span>Jam buka</span><input v-model="draftOpenTime" type="time" required></label>
                <label class="profile-field"><span>Jam tutup</span><input v-model="draftCloseTime" type="time" required></label>
              </div>
            </fieldset>
            <div class="photo-editor">
              <div class="photo-editor-heading"><span>Foto lapak</span><small>Pilih satu atau beberapa foto, maksimal 5 MB per file.</small></div>
              <input :id="`stall-photos-${stall.id}`" class="visually-hidden" type="file" accept="image/*" multiple @change="addPhotos">
              <label class="photo-picker" :for="`stall-photos-${stall.id}`">Tambah foto <span aria-hidden="true">＋</span></label>
              <div v-if="draftPhotos.length" class="draft-photo-grid">
                <div v-for="(photo, photoIndex) in draftPhotos" :key="`${photo}-${photoIndex}`" class="draft-photo">
                  <img :src="photo" :alt="`Pratinjau foto lapak ${photoIndex + 1}`">
                  <button type="button" :aria-label="`Hapus foto ${photoIndex + 1}`" @click="removePhoto(photoIndex)">×</button>
                </div>
              </div>
              <p v-else class="photo-empty">Belum ada foto lapak.</p>
            </div>
            <fieldset class="commodity-editor">
              <legend>Barang yang dijual <span>{{ draftGoods.length }} dipilih</span></legend>
              <label class="goods-search"><span class="search-label">Cari barang dagangan</span><span class="search-input-wrap"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"></circle><path d="m13 13 4 4"></path></svg><input v-model="commodityQuery" type="search" placeholder="Ketik nama komoditas..." autocomplete="off"></span></label>
              <div v-if="filteredCommodities.length" class="goods-list" aria-label="Daftar komoditas">
                <div v-for="group in filteredCommodities" :key="group.category" class="goods-category">
                  <h5>{{ group.category }}</h5>
                  <div class="goods-options"><button v-for="item in group.items" :key="item" type="button" :class="['commodity-chip', { chosen: draftGoods.includes(item) }]" :aria-pressed="draftGoods.includes(item)" @click="toggleCommodity(item)"><span aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m2 6 2.5 2.5L10 3"></path></svg></span>{{ item }}</button></div>
                </div>
              </div>
              <p v-else class="goods-empty">Komoditas tidak ditemukan. Tambahkan melalui kolom “Barang lainnya”.</p>
              <div v-if="activeDraftGoods.length" class="custom-current-goods"><span v-for="item in activeDraftGoods" :key="item" class="custom-item-chip">{{ item }}<button type="button" :aria-label="`Hapus ${item}`" @click="removeGood(item)">×</button></span></div>
            </fieldset>
            <label class="profile-field other-good-field"><span>Barang lainnya</span><span class="other-good-input"><input v-model="otherInput" type="text" placeholder="Masukkan satu barang" @keydown.enter.prevent="addOtherGood"><button type="button" :disabled="!otherInput.trim()" @click="addOtherGood">Tambah</button></span></label>
            <div v-if="draftGoods.length" class="draft-summary"><span>Daftar terbaru</span><strong>{{ draftGoods.length }} jenis barang</strong><div><span v-for="item in draftGoods" :key="item">{{ item }}</span></div></div>
            <footer class="edit-actions"><button class="cancel-edit-button" type="button" @click="cancelEdit">Batal</button><button class="btn alt save-edit-button" type="submit">Simpan perubahan <span aria-hidden="true">✓</span></button></footer>
          </form>

          <footer class="business-card-footer"><span><span class="footer-dot"></span>Terdaftar di direktori PasarKita</span><button type="button" @click="selectedId = stall.id">{{ selectedId === stall.id ? 'Lokasi dipilih' : 'Lihat di peta' }} <span aria-hidden="true">↗</span></button></footer>
        </article>
      </div>

      <div v-else class="profile-empty-state"><div class="empty-stall-art" aria-hidden="true"><svg viewBox="0 0 112 100"><path d="M15 81h82M23 81V42h66v39M19 42h74L84 25H28L19 42Z"></path><path d="M25 42v8h62v-8M34 50v31m22-31v31m22-31v31"></path></svg></div><span class="section-kicker">PROFIL USAHA</span><h3>Belum ada lapak di profil Anda</h3><p>Lapak yang berhasil dibayar akan tampil di sini bersama lokasinya pada denah pasar.</p><router-link class="btn alt" to="/pencarian">Jelajahi pasar <span aria-hidden="true">→</span></router-link></div>
    </section>
    <p class="profile-footnote"><span aria-hidden="true">i</span>Nama dan daftar barang yang tampil pada profil dapat dilihat pengunjung direktori pasar.</p>
  </div>
</template>

<style scoped>
.merchant-profile { --profile-line: #e3e9e1; display: grid; gap: 20px; }
.profile-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.profile-eyebrow, .section-kicker { color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .11em; }
.profile-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.profile-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.profile-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.profile-intro { max-width: 64ch; margin-top: 7px; color: var(--ink2); font-size: .87rem; }
.renewal-link { display: inline-flex; min-height: 39px; flex: none; align-items: center; gap: 7px; padding: 7px 11px; border: 1px solid var(--profile-line); border-radius: 9px; background: #fff; color: var(--daun-dark); font-size: .72rem; font-weight: 650; text-decoration: none; }
.renewal-link > span { font-size: .9rem; }
.profile-overview { display: flex; min-height: 75px; align-items: center; gap: 0; padding: 12px 17px; border: 1px solid var(--profile-line); border-radius: 14px; background: #fff; }
.overview-metric { display: grid; min-width: 155px; gap: 2px; padding: 0 18px; border-right: 1px solid var(--profile-line); }
.overview-metric:first-child { padding-left: 2px; }
.overview-metric strong { color: var(--ink-strong); font: 700 1.18rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.overview-metric span { color: var(--ink2); font-size: .69rem; }
.overview-rule { display: none; }
.overview-note { display: flex; align-items: center; gap: 7px; margin-left: auto; color: var(--ink2); font-size: .69rem; }
.overview-note-dot { width: 6px; height: 6px; border-radius: 50%; background: #649367; }
.profile-map-section, .owned-businesses { min-width: 0; overflow: hidden; border: 1px solid var(--profile-line); border-radius: 15px; background: #fff; }
.profile-map-section { padding: 17px; }
.section-heading, .business-list-heading { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 13px; }
.section-heading h2, .business-list-heading h2 { margin-top: 4px; font-size: 1.04rem; letter-spacing: -.02em; }
.section-heading > div > p:last-child, .business-list-heading > div > p:last-child { margin-top: 3px; color: var(--ink2); font-size: .72rem; }
.map-owned-pill { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid #dce8da; border-radius: 999px; background: #f3f8f2; color: #426d47; font-size: .65rem; font-weight: 600; }
.map-owned-pill i { width: 6px; height: 6px; border-radius: 50%; background: #39744f; }
.map-empty-overlay { display: grid; justify-items: center; gap: 5px; padding: 18px; border-top: 1px solid var(--profile-line); color: var(--ink2); font-size: .74rem; text-align: center; }
.map-selection-summary { display: flex; align-items: center; gap: 9px; margin-top: 10px; padding: 10px; border: 1px solid #deeadb; border-radius: 10px; background: #f7faf6; }
.selection-pin { display: grid; width: 31px; height: 31px; flex: none; place-items: center; border-radius: 9px; background: #e7f1e4; }
.selection-pin svg { width: 17px; fill: none; stroke: #527854; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.map-selection-summary > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.map-selection-summary > div strong { overflow: hidden; color: var(--ink-strong); font-size: .75rem; text-overflow: ellipsis; white-space: nowrap; }
.map-selection-summary > div span { color: var(--ink2); font-size: .66rem; }
.map-selection-summary > button { flex: none; padding: 5px 7px; border: 1px solid #d8e4d5; border-radius: 7px; background: #fff; color: var(--daun-dark); font-size: .65rem; font-weight: 650; }
.map-selection-summary > button span { margin-left: 3px; }
.owned-businesses { padding: 18px; }
.business-list-heading { margin-bottom: 14px; }
.business-count { flex: none; padding: 5px 8px; border: 1px solid var(--profile-line); border-radius: 999px; background: #fafbf9; color: var(--ink2); font-size: .66rem; }
.business-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.business-card { min-width: 0; overflow: hidden; border: 1px solid #e6ebe4; border-radius: 13px; background: #fff; transition: border-color 150ms ease, background 150ms ease; }
.business-card.selected { border-color: #b6cdb2; background: #fcfefb; }
.business-card.editing { border-color: #9fbea0; box-shadow: 0 0 0 2px #edf5eb; }
.business-card-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 14px 14px 11px; }
.business-identity { display: flex; min-width: 0; align-items: center; gap: 10px; }
.business-avatar { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 1px solid #dce8da; border-radius: 11px; background: #f2f7f0; color: var(--daun-dark); font: 700 .8rem var(--f-d); }
.business-identity > div { min-width: 0; }
.business-code { display: block; overflow: hidden; color: #879287; font-size: .56rem; font-weight: 700; letter-spacing: .055em; text-overflow: ellipsis; white-space: nowrap; }
.business-code i { padding-inline: 2px; color: #a7b0a5; font-style: normal; }
.business-identity h3 { overflow: hidden; margin-top: 3px; color: var(--ink-strong); font-size: .9rem; text-overflow: ellipsis; white-space: nowrap; }
.editing-label { display: block; margin-top: 3px; color: var(--daun-dark); font-size: .68rem; }
.edit-profile-button { display: inline-flex; min-height: 31px; flex: none; align-items: center; gap: 5px; padding: 5px 8px; border: 1px solid var(--profile-line); border-radius: 8px; background: #fff; color: #657365; font-size: .67rem; font-weight: 600; }
.edit-profile-button svg { width: 14px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.editing-badge { display: inline-flex; flex: none; align-items: center; gap: 5px; padding: 5px 7px; border: 1px solid #dce8da; border-radius: 999px; background: #f3f8f2; color: #426d47; font-size: .61rem; font-weight: 650; }
.editing-badge i { width: 5px; height: 5px; border-radius: 50%; background: #5d8a5c; }
.lease-period { display: flex; min-width: 0; align-items: center; gap: 8px; margin: 0 14px; padding: 10px 0; border-top: 1px solid #edf0eb; border-bottom: 1px solid #edf0eb; }
.lease-icon { display: grid; width: 29px; height: 29px; flex: none; place-items: center; border: 1px solid #e7ece5; border-radius: 8px; background: #fafbf9; }
.lease-icon svg { width: 15px; fill: none; stroke: #758474; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.lease-period > div { display: grid; min-width: 0; flex: 1; gap: 2px; }
.lease-period > div > span { color: var(--ink2); font-size: .61rem; }
.lease-period > div > strong { overflow: hidden; color: var(--ink-strong); font-size: .66rem; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.lease-period > div > strong i { color: #8e998e; font-style: normal; }
.lease-status { display: inline-flex; flex: none; align-items: center; gap: 4px; padding: 4px 6px; border: 1px solid transparent; border-radius: 999px; font-size: .56rem; font-weight: 650; white-space: nowrap; }
.lease-status i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.lease-status.active { border-color: #dce8da; background: #f0f6ee; color: #426d47; }
.lease-status.near { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.goods-display { padding: 12px 14px 14px; }
.goods-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.goods-heading h4 { margin: 0; color: var(--ink-strong); font: 650 .73rem var(--f-b); }
.goods-heading > span { color: #829083; font-size: .62rem; }
.goods-tags { display: flex; flex-wrap: wrap; gap: 5px; }
.goods-tags > span { padding: 4px 7px; border: 1px solid #e4eae2; border-radius: 999px; background: #f8faf7; color: #536154; font-size: .62rem; }
.goods-empty { color: var(--ink2); font-size: .67rem; }
.opening-display { margin-bottom: 13px; padding-bottom: 10px; border-bottom: 1px solid #edf0eb; }
.opening-display p { margin-top: 5px; color: var(--ink2); font-size: .65rem; }
.opening-editor { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; }
.opening-editor legend { color: var(--ink); font-size: .69rem; font-weight: 650; }
.day-choices { display: flex; flex-wrap: wrap; gap: 4px; }
.day-chip { min-width: 39px; min-height: 28px; padding: 3px 6px; border: 1px solid #e1e7df; border-radius: 7px; background: #fff; color: #647064; font-size: .61rem; font-weight: 600; }
.day-chip.chosen { border-color: #9fbea0; background: #eaf3e8; color: #285d3d; }
.time-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.photo-editor { display: grid; gap: 8px; }
.photo-editor-heading { display: grid; gap: 2px; color: var(--ink); font-size: .69rem; font-weight: 650; }
.photo-editor-heading small { color: var(--ink2); font-size: .61rem; font-weight: 400; }
.photo-picker { display: inline-flex; justify-self: start; min-height: 30px; align-items: center; padding: 5px 9px; border: 1px solid #d6e3d3; border-radius: 8px; background: #f7fbf6; color: var(--daun-dark); font-size: .64rem; font-weight: 650; cursor: pointer; }
.photo-picker span { margin-left: 3px; font-size: .85rem; }
.draft-photo-grid, .stall-photo-gallery { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
.draft-photo, .stall-photo-gallery img { position: relative; aspect-ratio: 1; overflow: hidden; border-radius: 7px; background: #f1f5ef; }
.draft-photo img, .stall-photo-gallery img { width: 100%; height: 100%; object-fit: cover; }
.draft-photo button { position: absolute; top: 3px; right: 3px; display: grid; width: 20px; height: 20px; place-items: center; border: 0; border-radius: 50%; color: #fff; background: rgba(36,53,42,.75); font-size: 15px; line-height: 1; }
.photo-empty { color: var(--ink2); font-size: .65rem; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.business-edit-form { display: grid; gap: 12px; padding: 12px 14px 14px; border-top: 1px solid #edf0eb; }
.profile-field { display: grid; gap: 5px; }
.profile-field > span:first-child, .commodity-editor > legend { color: var(--ink); font-size: .69rem; font-weight: 650; }
.profile-field > input, .other-good-input > input { width: 100%; min-width: 0; height: 36px; padding: 0 9px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--ink-strong); font-size: .72rem; }
.commodity-editor { display: grid; max-height: 230px; gap: 9px; overflow-y: auto; margin: 0; padding: 0 4px 0 0; border: 0; scrollbar-color: #d7dfd5 transparent; }
.commodity-editor > legend { position: sticky; top: 0; z-index: 1; width: 100%; padding: 4px 0; background: #fff; }
.commodity-editor > legend span { display: block; margin-top: 2px; color: var(--ink2); font-size: .62rem; font-weight: 400; }
.goods-search { display: grid; gap: 5px; margin: 0 -4px 10px; padding: 9px 10px 10px; border: 1px solid #b9d1b6; border-radius: 9px; background: #f5faf4; color: #3d6142; font-size: .65rem; font-weight: 700; }
.search-input-wrap { display: flex; height: 37px; align-items: center; gap: 8px; padding: 0 10px; border: 1px solid #d2e1cf; border-radius: 7px; background: #fff; }
.goods-search svg { width: 16px; flex: none; fill: none; stroke: #527854; stroke-linecap: round; stroke-width: 1.5; }
.goods-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ink-strong); font-size: .74rem; }
.goods-search input::placeholder { color: #879b89; }
.goods-list { max-height: 210px; overflow-y: auto; padding-right: 4px; }
.goods-category + .goods-category { margin-top: 9px; }
.goods-options { display: flex; flex-wrap: wrap; gap: 4px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.commodity-category + .commodity-category { margin-top: 1px; }
.commodity-category h5 { margin: 0 0 5px; color: #829083; font: 600 .61rem var(--f-b); }
.commodity-choices { display: flex; flex-wrap: wrap; gap: 4px; }
.commodity-chip { display: inline-flex; min-height: 27px; align-items: center; gap: 4px; padding: 3px 6px 3px 4px; border: 1px solid #e1e7df; border-radius: 999px; background: #fff; color: #647064; font-size: .61rem; text-align: left; transition: background 130ms ease, border-color 130ms ease, color 130ms ease; }
.commodity-chip > span { display: grid; width: 14px; height: 14px; flex: none; place-items: center; border: 1px solid #d6ded4; border-radius: 50%; background: #f8faf7; }
.commodity-chip svg { width: 8px; fill: none; stroke: transparent; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.commodity-chip.chosen { border-color: #9fbea0; background: #eaf3e8; color: #285d3d; font-weight: 650; }
.commodity-chip.chosen > span { border-color: var(--daun); background: var(--daun); }
.commodity-chip.chosen svg { stroke: #fff; }
.custom-current-goods { display: flex; flex-wrap: wrap; gap: 5px; padding-top: 3px; }
.custom-item-chip { display: inline-flex; min-height: 25px; align-items: center; gap: 5px; padding: 3px 5px 3px 7px; border: 1px solid #d8e6d5; border-radius: 999px; background: #f0f6ee; color: #365e3a; font-size: .63rem; font-weight: 600; }
.custom-item-chip button { display: grid; width: 17px; height: 17px; place-items: center; padding: 0; border: 0; border-radius: 50%; background: #e0ecdd; color: #49644a; font-size: .88rem; line-height: 1; }
.other-good-input { display: flex; height: 36px; gap: 5px; }
.other-good-input > input { height: 36px; }
.other-good-input > button { flex: none; padding: 0 8px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--daun-dark); font-size: .64rem; font-weight: 650; }
.other-good-input > button:disabled { opacity: .48; cursor: not-allowed; }
.draft-summary { display: grid; grid-template-columns: 1fr auto; gap: 5px; padding: 8px; border: 1px solid #e5ebe3; border-radius: 8px; background: #fafcf9; }
.draft-summary > span { color: var(--ink2); font-size: .62rem; }
.draft-summary > strong { color: var(--daun-dark); font-size: .62rem; }
.draft-summary > div { display: flex; grid-column: 1 / -1; flex-wrap: wrap; gap: 4px; }
.draft-summary > div > span { padding: 3px 6px; border-radius: 999px; background: #edf3ea; color: #536653; font-size: .59rem; }
.edit-actions { display: flex; justify-content: flex-end; gap: 7px; }
.edit-actions button { min-height: 32px; padding: 6px 9px; border-radius: 8px; font-size: .66rem; font-weight: 650; }
.cancel-edit-button { border: 1px solid var(--profile-line); background: #fff; color: var(--ink2); }
.save-edit-button { min-height: 32px !important; padding: 6px 9px !important; }
.save-edit-button span { margin-left: 3px; }
.business-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 14px; border-top: 1px solid #edf0eb; background: #fbfcfa; }
.business-card-footer > span { display: inline-flex; align-items: center; gap: 5px; color: #829083; font-size: .59rem; }
.footer-dot { width: 5px; height: 5px; border-radius: 50%; background: #639568; }
.business-card-footer > button { border: 0; background: transparent; color: var(--daun-dark); font-size: .62rem; font-weight: 650; }
.business-card-footer > button span { margin-left: 3px; }
.profile-empty-state { display: grid; justify-items: center; padding: 38px 20px 42px; text-align: center; }
.empty-stall-art { display: grid; width: 75px; height: 75px; place-items: center; margin-bottom: 16px; border: 1px solid #e2ebe0; border-radius: 21px; background: #f5f9f3; }
.empty-stall-art svg { width: 53px; fill: none; stroke: #618064; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.profile-empty-state h3 { margin-top: 5px; font-size: 1rem; }
.profile-empty-state > p { max-width: 45ch; margin-top: 6px; color: var(--ink2); font-size: .75rem; }
.profile-empty-state .btn { min-height: 36px; margin-top: 15px; padding: 7px 11px; font-size: .69rem; }
.profile-empty-state .btn span { margin-left: 3px; }
.profile-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .67rem; }
.profile-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .58rem; font-weight: 700; }
@media (hover: hover) and (pointer: fine) {
  .renewal-link:hover, .edit-profile-button:hover, .other-good-input > button:not(:disabled):hover { background: #f3f8f1; }
  .commodity-chip:not(.chosen):hover { border-color: #b6cbb3; background: #f7faf6; color: var(--daun-dark); }
  .business-card-footer > button:hover { text-decoration: underline; text-underline-offset: 3px; }
  .custom-item-chip button:hover { background: #d3e4cf; }
}
@media (max-width: 900px) {
  .business-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 620px) {
  .merchant-profile { gap: 16px; }
  .profile-heading { align-items: flex-start; flex-direction: column; gap: 12px; }
  .profile-heading h1 { font-size: 2rem; }
  .profile-intro { font-size: .81rem; }
  .profile-overview { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 8px; padding: 12px; }
  .overview-metric { min-width: 0; padding: 0 8px; border-right: 0; }
  .overview-metric:first-child { grid-column: 1; grid-row: 1; padding-left: 0; border-right: 1px solid var(--profile-line); }
  .overview-metric:nth-child(3) { grid-column: 1; grid-row: 2; padding: 9px 0 0; border-top: 1px solid var(--profile-line); }
  .overview-metric:nth-child(2) { grid-column: 2; grid-row: 1; padding-left: 10px; }
  .overview-note { grid-column: 2; grid-row: 2; align-self: stretch; margin: 0; padding: 9px 0 0 10px; border-top: 1px solid var(--profile-line); font-size: .64rem; }
  .profile-map-section, .owned-businesses { padding: 13px; }
  .section-heading > div > p:last-child, .business-list-heading > div > p:last-child { max-width: 34ch; }
  .business-card-header { padding-inline: 11px; }
  .lease-period { flex-wrap: wrap; margin-inline: 11px; }
  .lease-status { margin-left: 37px; }
  .goods-display, .business-edit-form { padding-inline: 11px; }
  .business-card-footer { padding-inline: 11px; }
  .profile-footnote { align-items: flex-start; line-height: 1.45; }
}
</style>
