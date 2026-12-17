<script setup>
import { ref, computed } from 'vue'
import { db } from '@/services/store'
import { KOMODITAS, rupiah } from '@/services/mock'
import StallMap from '@/components/StallMap.vue'
import { useAuth } from '@/composables/useAuth'
import { themePreset } from '@/composables/useTheme'
import Modal from '@/components/Modal.vue'

const { user } = useAuth()
const selectedId = ref(null)
const selectedGoods = ref([])
const customGoods = ref([])
const customInput = ref('')
const formError = ref('')
const submitted = ref(false)
const confirmationOpen = ref(false)
const submitting = ref(false)
const commodityQuery = ref('')
const normalizedName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const toDateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const today = new Date()
today.setHours(0, 0, 0, 0)
const todayKey = toDateKey(today)

const ownedStalls = computed(() => db.milik.filter(stall => stall.pemilik
  ? normalizedName(stall.pemilik) === normalizedName(user.value?.nama)
  : normalizedName(user.value?.nama) === 'bu sri').map(stall => {
  const master = db.lapak.find(item => item.kode === stall.kode)
  return { ...stall, x: master?.x, y: master?.y, w: master?.w, h: master?.h, tipe: master?.tipe, harga: stall.harga || master?.harga || 2250000 }
}))
const selectedStall = computed(() => ownedStalls.value.find(stall => stall.id === selectedId.value) || null)
const selectedMasterStall = computed(() => selectedStall.value && db.lapak.find(stall => stall.kode === selectedStall.value.kode))
const renewalInProgress = computed(() => selectedStall.value
  ? db.pengajuan.some(application =>
    application.tipe === 'perpanjang' &&
    application.kode === selectedStall.value.kode &&
    application.status === 'MENUNGGU' &&
    normalizedName(application.pemohon) === normalizedName(user.value?.nama)
  )
  : false)
const mapStalls = computed(() => db.lapak.map(stall => {
  const owner = ownedStalls.value.find(item => item.kode === stall.kode)
  return owner ? { ...stall, status: 'BOOKED', nama: owner.nama, barang: selectedStall.value?.id === owner.id ? selectedGoods.value : owner.barang } : stall
}))
const rentedInMap = computed(() => mapStalls.value.filter(stall => ownedStalls.value.some(owner => owner.kode === stall.kode)))
const allItems = computed(() => [...selectedGoods.value, ...customGoods.value])
const filteredCommodities = computed(() => Object.entries(KOMODITAS)
  .map(([category, items]) => ({
    category,
    items: items.filter(item => item.toLocaleLowerCase('id').includes(commodityQuery.value.trim().toLocaleLowerCase('id')))
  }))
  .filter(group => group.items.length))
const daysLeft = stall => Math.ceil((new Date(`${stall.akhir}T00:00:00`) - today) / 864e5)
const renewalDate = stall => stall.akhir >= todayKey ? stall.akhir : todayKey
const formatDate = date => new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
const formattedToday = formatDate(todayKey)
const deadlineLabel = stall => {
  const days = daysLeft(stall)
  if (days < 0) return `Lewat ${Math.abs(days)} hari`
  if (days === 0) return 'Berakhir hari ini'
  if (days === 1) return '1 hari lagi'
  return `${days} hari lagi`
}
const deadlineTone = stall => daysLeft(stall) < 0 ? 'overdue' : daysLeft(stall) <= 30 ? 'due-soon' : 'safe'
const selectStall = stall => {
  const owned = ownedStalls.value.find(item => item.kode === stall.kode)
  if (!owned) return
  selectedId.value = owned.id
  selectedGoods.value = [...owned.barang]
  customGoods.value = []
  customInput.value = ''
  commodityQuery.value = ''
  formError.value = ''
  submitted.value = false
}
const toggleGood = item => {
  selectedGoods.value = selectedGoods.value.includes(item)
    ? selectedGoods.value.filter(good => good !== item)
    : [...selectedGoods.value, item]
  formError.value = ''
}
const addCustomGood = () => {
  const item = customInput.value.trim()
  if (!item) return
  const duplicate = [...selectedGoods.value, ...customGoods.value].some(good => good.toLocaleLowerCase('id') === item.toLocaleLowerCase('id'))
  if (duplicate) {
    formError.value = 'Barang tersebut sudah ada dalam daftar.'
    return
  }
  customGoods.value.push(item)
  customInput.value = ''
  formError.value = ''
}
const removeCustomGood = item => { customGoods.value = customGoods.value.filter(good => good !== item) }
const handleMapSelect = stall => {
  if (ownedStalls.value.some(item => item.kode === stall.kode)) selectStall(stall)
}
const submitRenewal = () => {
  if (!selectedStall.value) return
  if (renewalInProgress.value) {
    formError.value = 'Perpanjangan untuk lapak ini sedang menunggu verifikasi UPT Pasar.'
    return
  }
  if (!allItems.value.length) {
    formError.value = 'Pilih setidaknya satu barang dagangan untuk dilanjutkan.'
    return
  }
  confirmationOpen.value = true
}
const closeConfirmation = () => {
  if (!submitting.value) confirmationOpen.value = false
}
const confirmRenewal = async () => {
  if (submitting.value) return
  if (!selectedStall.value || renewalInProgress.value) {
    confirmationOpen.value = false
    return
  }
  submitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  db.pengajuan.push({
    id: Date.now(), tipe: 'perpanjang', kode: selectedStall.value.kode,
    nama: selectedStall.value.nama, pemohon: user.value?.nama || 'Pemohon',
    barang: [...allItems.value], status: 'MENUNGGU', alasan: '', tgl: formattedToday,
    tanggalPerpanjangan: renewalDate(selectedStall.value), harga: selectedStall.value.harga
  })
  const ownedRecord = db.milik.find(stall => stall.id === selectedStall.value.id)
  if (ownedRecord) ownedRecord.barang = [...allItems.value]
  if (selectedMasterStall.value) selectedMasterStall.value.barang = [...allItems.value]
  submitted.value = true
  formError.value = ''
  submitting.value = false
  confirmationOpen.value = false
}
</script>

<template>
  <div class="renewal-page">
    <header class="renewal-heading">
      <div>
        <p class="renewal-eyebrow"><span></span> KELOLA USAHA ANDA</p>
        <h1>Perpanjangan lapak</h1>
        <p class="renewal-intro">Pilih lapak yang ingin diperpanjang, perbarui barang dagangan, lalu ajukan untuk verifikasi UPT Pasar.</p>
      </div>
      <router-link class="history-shortcut" to="/riwayat-perpanjangan"><span class="history-shortcut-icon" aria-hidden="true">↗</span><span>Lihat riwayat pengajuan</span></router-link>
    </header>

    <section class="renewal-summary" aria-label="Ringkasan masa sewa lapak">
      <div class="summary-total"><strong>{{ ownedStalls.length }}</strong><span>Lapak aktif Anda</span></div>
      <div class="summary-divider"></div>
      <div class="summary-deadline"><span class="summary-dot urgent-dot"></span><div><strong>{{ ownedStalls.filter(stall => daysLeft(stall) <= 30).length }}</strong><span>Perlu diperpanjang dalam 30 hari</span></div></div>
      <p class="summary-footnote"><span aria-hidden="true">i</span> Ajukan lebih awal agar aktivitas usaha tetap lancar.</p>
    </section>

    <div class="renewal-workspace">
      <div class="renewal-main-column">
        <section class="owned-stalls-section" aria-label="Daftar lapak yang disewa">
          <div class="section-heading">
            <div><p class="section-step">LANGKAH 1</p><h2>Lapak yang Anda sewa</h2><p>Pilih lapak untuk melihat lokasinya dan mulai perpanjangan.</p></div>
            <span class="section-count">{{ ownedStalls.length }} lapak</span>
          </div>
          <div v-if="ownedStalls.length" class="owned-stall-list">
            <button v-for="stall in ownedStalls" :key="stall.id" type="button" :class="['owned-stall-card', { selected: selectedId === stall.id }]" :aria-pressed="selectedId === stall.id" @click="selectStall(stall)">
              <span class="owned-stall-symbol" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 20V9l2-5h12l2 5v11M3 9h18M8 20v-6h8v6M7 9v3m5-3v3m5-3v3"></path></svg></span>
              <span class="owned-stall-info"><span class="owned-stall-code">LAPAK {{ stall.kode }}</span><strong>{{ stall.nama }}</strong><span class="owned-stall-location">{{ stall.lokasi || `Blok ${stall.kode.split('-')[0]}` }}</span></span>
              <span class="owned-stall-deadline"><span :class="['deadline-badge', deadlineTone(stall)]"><i></i>{{ deadlineLabel(stall) }}</span><span class="deadline-caption">Berakhir {{ formatDate(stall.akhir) }}</span></span>
              <span class="stall-select-arrow" aria-hidden="true">{{ selectedId === stall.id ? '✓' : '→' }}</span>
            </button>
          </div>
          <div v-else class="empty-owned-stalls"><strong>Belum ada lapak terdaftar</strong><span>Lapak yang aktif disewa akan muncul di sini untuk diperpanjang.</span></div>
        </section>

        <section class="location-section" aria-label="Peta lokasi lapak">
          <div class="section-heading location-heading">
            <div><p class="section-step">LOKASI LAPAK</p><h2>Peta lapak Anda</h2><p>Pilih penanda berwarna untuk memilih lapak yang ingin diperpanjang.</p></div>
            <span class="map-owned-legend"><i></i>Lapak Anda</span>
          </div>
          <StallMap :stalls="mapStalls" :selected="selectedStall" :filter="stall => ownedStalls.some(owned => owned.kode === stall.kode)" :dark-theme="themePreset === 'emerald-dark'" @select="handleMapSelect" />
          <p class="map-location-note"><span aria-hidden="true">⌖</span> Denah membantu Anda mengenali lokasi setiap lapak di dalam pasar.</p>
        </section>
      </div>

      <aside class="renewal-form-panel" aria-live="polite">
        <template v-if="submitted && selectedStall">
          <div class="renewal-success">
            <div class="success-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"></path></svg></div>
            <p class="form-step">PENGAJUAN TERCATAT</p>
            <h2>Perpanjangan berhasil diajukan</h2>
            <p>Pengajuan untuk lapak <strong>{{ selectedStall.kode }}</strong> kini menunggu verifikasi Petugas/UPT Pasar.</p>
            <div class="success-next-step"><span class="next-step-icon" aria-hidden="true">↗</span><p>Silakan buka menu <strong>Riwayat Pengajuan Perpanjangan Lapak</strong> untuk melihat progres pengajuan perpanjangan Anda.</p></div>
            <router-link class="btn alt success-history-link" to="/riwayat-perpanjangan">Lihat riwayat perpanjangan <span aria-hidden="true">→</span></router-link>
            <button class="another-renewal" type="button" @click="submitted = false; selectedId = null">Ajukan perpanjangan lapak lain</button>
          </div>
        </template>
        <template v-else-if="selectedStall">
          <header class="form-panel-heading"><p class="form-step">LANGKAH 2</p><h2>Form perpanjangan</h2><p>Lapak dipilih dan tanggal perpanjangan terisi otomatis.</p></header>
          <form class="renewal-form" @submit.prevent="submitRenewal">
            <div v-if="renewalInProgress" class="renewal-pending-notice" role="status"><span aria-hidden="true">!</span><div><strong>Perpanjangan sedang diverifikasi</strong><p>Anda sudah mengajukan perpanjangan untuk lapak ini. Tunggu keputusan UPT Pasar sebelum mengajukan kembali.</p><router-link to="/riwayat-perpanjangan">Lihat riwayat perpanjangan <span aria-hidden="true">→</span></router-link></div></div>
            <label class="renewal-field"><span>Lapak yang diajukan</span><span class="readonly-field stall-readonly"><span class="readonly-code">{{ selectedStall.kode }}</span><span>{{ selectedStall.nama }}</span><svg viewBox="0 0 20 20" aria-label="Tidak dapat diubah"><rect x="4" y="8" width="12" height="9" rx="2"></rect><path d="M7 8V6a3 3 0 0 1 6 0v2"></path></svg></span></label>
            <label class="renewal-field"><span>Tanggal perpanjangan</span><span class="readonly-field date-readonly"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="2"></rect><path d="M6.5 3v3m7-3v3M3 8h14"></path></svg>{{ formatDate(renewalDate(selectedStall)) }}<span class="auto-tag">OTOMATIS</span></span><small v-if="daysLeft(selectedStall) >= 0">Pengajuan sebelum masa sewa berakhir mengikuti tanggal akhir sewa.</small><small v-else class="overdue-help">Masa sewa telah berakhir. Tanggal perpanjangan mengikuti hari ini.</small></label>

            <fieldset class="renewal-goods-fieldset">
              <legend>Barang yang dijual <b>*</b><span>Perbarui daftar barang dagangan lapak ini.</span></legend>
              <div class="goods-picker">
                <label class="goods-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"></circle><path d="m13 13 4 4"></path></svg><input v-model="commodityQuery" type="search" placeholder="Cari komoditas..." autocomplete="off"></label>
                <div v-if="filteredCommodities.length" class="goods-list" aria-label="Daftar komoditas">
                  <div v-for="group in filteredCommodities" :key="group.category" class="goods-category">
                    <h3>{{ group.category }}</h3>
                    <div class="goods-options"><button v-for="good in group.items" :key="good" type="button" :class="['goods-chip', { selected: selectedGoods.includes(good) }]" :aria-pressed="selectedGoods.includes(good)" @click="toggleGood(good)"><span class="chip-check" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m2 6 2.5 2.5L10 3"></path></svg></span>{{ good }}</button></div>
                  </div>
                </div>
                <p v-else class="goods-empty">Komoditas tidak ditemukan. Tambahkan melalui kolom “Komoditas lainnya”.</p>
              </div>
              <div v-if="customGoods.length" class="custom-goods"><span v-for="good in customGoods" :key="good" class="custom-good-chip">{{ good }}<button type="button" :aria-label="`Hapus ${good}`" @click="removeCustomGood(good)">×</button></span></div>
            </fieldset>

            <label class="renewal-field custom-field"><span>Komoditas lainnya</span><span class="custom-input-row"><input v-model="customInput" type="text" placeholder="Tambah barang yang belum tersedia" @keydown.enter.prevent="addCustomGood"><button class="add-good-button" type="button" :disabled="!customInput.trim()" @click="addCustomGood">Tambah</button></span></label>
            <div v-if="allItems.length" class="selected-goods-summary"><span>Barang terpilih</span><strong>{{ allItems.length }} jenis</strong><div><span v-for="good in allItems" :key="good">{{ good }}</span></div></div>
            <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
            <button class="btn alt submit-renewal" type="submit" :disabled="renewalInProgress">Ajukan perpanjangan <span aria-hidden="true">→</span></button>
            <p class="form-note"><span aria-hidden="true">i</span> Pengajuan Anda akan ditinjau oleh Petugas/UPT Pasar.</p>
          </form>
        </template>
        <div v-else class="renewal-empty-state">
          <div class="empty-visual" aria-hidden="true"><svg viewBox="0 0 112 100"><path d="M15 81h82M23 81V42h66v39M19 42h74L84 25H28L19 42Z"></path><path d="M25 42v8h62v-8M34 50v31m22-31v31m22-31v31M33 25v-9h14v9m18 0v-9h14v9"></path><circle cx="56" cy="65" r="5"></circle></svg></div>
          <p class="form-step">LANGKAH 2</p><h2>Pilih lapak untuk memulai</h2><p>Pilih dari daftar lapak atau penanda di peta untuk membuka form perpanjangan.</p>
          <div class="empty-tip"><span>01</span> Pilih lapak milik Anda</div><div class="empty-tip"><span>02</span> Perbarui barang dagangan</div><div class="empty-tip"><span>03</span> Ajukan untuk diverifikasi</div>
        </div>
      </aside>
    </div>
    <p class="renewal-footnote"><span aria-hidden="true">i</span> Perpanjangan dapat diajukan sebelum atau sesudah masa sewa berakhir. Tanggal pengajuan akan disesuaikan secara otomatis.</p>
    <Modal :open="confirmationOpen" title="Konfirmasi perpanjangan" @close="closeConfirmation">
      <div v-if="selectedStall" class="renewal-confirmation">
        <p>Periksa kembali data sebelum mengirim pengajuan perpanjangan ke UPT Pasar.</p>
        <dl class="confirmation-details">
          <div><dt>Lapak</dt><dd>{{ selectedStall.kode }} · {{ selectedStall.nama }}</dd></div>
          <div><dt>Lokasi</dt><dd>{{ selectedStall.lokasi || `Blok ${selectedStall.kode.split('-')[0]}` }}</dd></div>
          <div><dt>Tanggal perpanjangan</dt><dd>{{ formatDate(renewalDate(selectedStall)) }}</dd></div>
          <div><dt>Harga sewa 6 bulan</dt><dd>{{ rupiah(selectedStall.harga) }}</dd></div>
          <div class="confirmation-goods"><dt>Barang dagangan</dt><dd>{{ allItems.join(', ') }}</dd></div>
        </dl>
        <p class="confirmation-note"><span aria-hidden="true">i</span> Setelah dikirim, pengajuan tidak dapat diajukan ulang selama masih dalam proses verifikasi.</p>
        <div v-if="submitting" class="renewal-progress" role="status" aria-label="Sedang mengirim pengajuan perpanjangan"><span></span></div>
        <p v-if="submitting" class="renewal-progress-label">Mengirim pengajuan perpanjangan ke UPT Pasar…</p>
        <div class="confirmation-actions"><button type="button" class="btn ghost" :disabled="submitting" @click="closeConfirmation">Periksa lagi</button><button type="button" class="btn alt" :disabled="submitting" :aria-busy="submitting" @click="confirmRenewal"><span>{{ submitting ? 'Mengirim…' : 'Ya, ajukan perpanjangan' }}</span><span v-if="submitting" class="renewal-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">→</span></button></div>
      </div>
    </Modal>
  </div>
</template>

<style scoped>
.renewal-page { --renewal-line: #e3e9e1; display: grid; gap: 20px; }
.renewal-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 24px; padding-top: 2px; }
.renewal-eyebrow, .section-step, .form-step { color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .11em; }
.renewal-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.renewal-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.renewal-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.renewal-intro { max-width: 68ch; margin-top: 7px; color: var(--ink2); font-size: .87rem; }
.history-shortcut { display: inline-flex; min-height: 39px; flex: none; align-items: center; gap: 8px; padding: 7px 11px; border: 1px solid var(--renewal-line); border-radius: 9px; background: #fff; color: var(--daun-dark); font-size: .74rem; font-weight: 650; text-decoration: none; }
.history-shortcut-icon { display: grid; width: 21px; height: 21px; place-items: center; border-radius: 6px; background: #eff5ed; font-size: .85rem; }
.renewal-summary { display: flex; min-height: 72px; align-items: center; gap: 17px; padding: 11px 17px; border: 1px solid var(--renewal-line); border-radius: 13px; background: #fff; }
.summary-total { display: grid; gap: 1px; padding-right: 20px; border-right: 1px solid var(--renewal-line); }
.summary-total strong { color: var(--ink-strong); font: 700 1.24rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.summary-total span { color: var(--ink2); font-size: .71rem; }
.summary-divider { display: none; }
.summary-deadline { display: flex; align-items: center; gap: 9px; }
.summary-dot { width: 8px; height: 8px; border-radius: 50%; }
.urgent-dot { background: #c49336; }
.summary-deadline > div { display: grid; gap: 1px; }
.summary-deadline strong { color: var(--ink-strong); font: 700 1.05rem var(--f-d); font-variant-numeric: tabular-nums; }
.summary-deadline span:last-child { color: var(--ink2); font-size: .7rem; }
.summary-footnote { display: flex; align-items: center; gap: 6px; margin-left: auto; color: #788579; font-size: .69rem; }
.summary-footnote > span { display: grid; width: 15px; height: 15px; place-items: center; border: 1px solid #d5dfd2; border-radius: 50%; font-size: .58rem; font-weight: 700; }
.renewal-workspace { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(345px, .85fr); align-items: start; gap: 18px; }
.renewal-main-column { display: grid; min-width: 0; gap: 17px; }
.owned-stalls-section, .location-section, .renewal-form-panel { min-width: 0; border: 1px solid var(--renewal-line); border-radius: 15px; background: #fff; }
.owned-stalls-section, .location-section { padding: 17px; }
.section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 13px; }
.section-heading h2 { margin-top: 4px; font-size: 1.02rem; letter-spacing: -.02em; }
.section-heading > div > p:last-child { margin-top: 3px; color: var(--ink2); font-size: .72rem; }
.section-step { color: #859186; font-size: .59rem; }
.section-count { flex: none; padding: 5px 8px; border: 1px solid var(--renewal-line); border-radius: 999px; background: #fafbf9; color: var(--ink2); font-size: .67rem; }
.owned-stall-list { display: grid; gap: 8px; }
.owned-stall-card { display: flex; width: 100%; min-width: 0; align-items: center; gap: 10px; padding: 11px; border: 1px solid #e8ede6; border-radius: 11px; background: #fff; text-align: left; cursor: pointer; transition: background 150ms ease, border-color 150ms ease; }
.owned-stall-card.selected { border-color: #9fbea0; background: #f7faf6; box-shadow: inset 0 0 0 1px #e4eee2; }
.owned-stall-symbol { display: grid; width: 37px; height: 37px; flex: none; place-items: center; border: 1px solid #e1e9df; border-radius: 10px; background: #f4f8f2; }
.owned-stall-symbol svg { width: 20px; fill: none; stroke: #668068; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.owned-stall-info { display: grid; min-width: 0; flex: 1; gap: 2px; }
.owned-stall-code { color: #859186; font-size: .57rem; font-weight: 700; letter-spacing: .08em; }
.owned-stall-info > strong { overflow: hidden; color: var(--ink-strong); font-size: .81rem; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
.owned-stall-location { overflow: hidden; color: var(--ink2); font-size: .67rem; text-overflow: ellipsis; white-space: nowrap; }
.owned-stall-deadline { display: grid; flex: none; justify-items: end; gap: 3px; }
.deadline-badge { display: inline-flex; align-items: center; gap: 5px; padding: 4px 7px; border: 1px solid transparent; border-radius: 999px; font-size: .62rem; font-weight: 650; white-space: nowrap; }
.deadline-badge i { width: 5px; height: 5px; border-radius: 50%; background: currentColor; }
.deadline-badge.safe { border-color: #dce8da; background: #eff6ed; color: #426d47; }
.deadline-badge.due-soon { border-color: #efe3c1; background: #fff7df; color: #785c1c; }
.deadline-badge.overdue { border-color: #efd7d1; background: #fff1ed; color: #923d30; }
.deadline-caption { color: #8b968b; font-size: .62rem; white-space: nowrap; }
.stall-select-arrow { display: grid; width: 25px; height: 25px; flex: none; place-items: center; border-radius: 8px; background: #f5f7f3; color: #748174; font-size: .77rem; }
.owned-stall-card.selected .stall-select-arrow { background: var(--daun); color: #fff; }
.empty-owned-stalls { display: grid; gap: 4px; padding: 20px; border: 1px dashed var(--renewal-line); border-radius: 10px; text-align: center; }
.empty-owned-stalls strong { color: var(--ink-strong); font-size: .82rem; }
.empty-owned-stalls span { color: var(--ink2); font-size: .72rem; }
.location-heading { align-items: flex-start; }
.map-owned-legend { display: inline-flex; flex: none; align-items: center; gap: 6px; padding: 5px 8px; border: 1px solid #dce8da; border-radius: 999px; background: #f3f8f2; color: #426d47; font-size: .66rem; font-weight: 600; }
.map-owned-legend i { width: 7px; height: 7px; border-radius: 50%; background: #5d8a5c; }
.map-location-note { display: flex; align-items: center; gap: 6px; margin-top: 9px; color: #859186; font-size: .68rem; }
.map-location-note > span { color: var(--daun); font-size: .9rem; }
.renewal-form-panel { position: sticky; top: 16px; max-height: calc(100dvh - 32px); overflow: auto; padding: 19px; scrollbar-color: #d7dfd5 transparent; }
.form-panel-heading { margin-bottom: 17px; }
.form-step { color: #859186; font-size: .6rem; }
.form-panel-heading h2 { margin-top: 5px; font-size: 1.22rem; letter-spacing: -.025em; }
.form-panel-heading > p:last-child { margin-top: 4px; color: var(--ink2); font-size: .72rem; }
.renewal-form { display: grid; gap: 14px; }
.renewal-pending-notice { display: flex; gap: 9px; padding: 11px; border: 1px solid #ead9b5; border-radius: 9px; background: #fff8e8; color: #765d2b; }
.renewal-pending-notice > span { display: grid; width: 21px; height: 21px; flex: none; place-items: center; border-radius: 50%; background: #e8c66f; color: #fff; font-weight: 800; }
.renewal-pending-notice strong { font-size: .75rem; }
.renewal-pending-notice p { margin-top: 3px; font-size: .68rem; line-height: 1.45; }
.renewal-pending-notice a { display: inline-block; margin-top: 6px; color: #5f773e; font-size: .68rem; font-weight: 700; }
.renewal-field { display: grid; min-width: 0; gap: 6px; }
.renewal-field > span:first-child, .renewal-goods-fieldset legend { color: var(--ink); font-size: .75rem; font-weight: 650; }
.readonly-field { display: flex; min-height: 40px; align-items: center; gap: 8px; padding: 7px 10px; border: 1px solid #e2e8e0; border-radius: 9px; background: #f7f9f6; color: #4c594d; font-size: .75rem; }
.stall-readonly > span:nth-child(2) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.readonly-code { flex: none; padding: 4px 6px; border-radius: 5px; background: #e5eee2; color: var(--daun-dark); font-size: .65rem; font-weight: 700; }
.stall-readonly svg { width: 15px; height: 15px; flex: none; margin-left: auto; fill: none; stroke: #8a968a; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.date-readonly { color: var(--ink-strong); font-weight: 600; }
.date-readonly svg { width: 16px; height: 16px; flex: none; fill: none; stroke: #748274; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.3; }
.auto-tag { margin-left: auto; padding: 3px 5px; border-radius: 5px; background: #e8efe5; color: #6b7b6a; font-size: .52rem; font-weight: 700; letter-spacing: .06em; }
.renewal-field > small { color: var(--ink2); font-size: .65rem; line-height: 1.4; }
.renewal-field > small.overdue-help { color: #8d5a40; }
.renewal-goods-fieldset { display: grid; gap: 9px; min-width: 0; max-height: 280px; overflow-y: auto; margin: 0; padding: 0 5px 0 0; border: 0; scrollbar-color: #d7dfd5 transparent; }
.renewal-goods-fieldset legend { width: 100%; margin-bottom: 1px; }
.renewal-goods-fieldset legend b { color: var(--cabai); }
.renewal-goods-fieldset legend span { display: block; margin-top: 3px; color: var(--ink2); font-size: .67rem; font-weight: 400; }
.goods-picker { overflow: hidden; border: 1px solid #e3e9e1; border-radius: 9px; background: #fafcf9; }
.goods-search { display: flex; height: 36px; align-items: center; gap: 7px; padding: 0 10px; border-bottom: 1px solid #e7ece5; background: #fff; }
.goods-search svg { width: 15px; flex: none; fill: none; stroke: #829083; stroke-linecap: round; stroke-width: 1.4; }
.goods-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ink-strong); font-size: .72rem; }
.goods-search input::placeholder { color: #9aa49a; }
.goods-list { max-height: 205px; overflow-y: auto; padding: 9px; scrollbar-color: #d7dfd5 transparent; }
.goods-list .goods-category + .goods-category { margin-top: 10px; }
.goods-list .goods-category h3 { margin-bottom: 6px; }
.goods-empty { padding: 14px 10px; color: var(--ink2); font-size: .7rem; line-height: 1.45; }
.goods-category + .goods-category { margin-top: 3px; }
.goods-category h3 { margin-bottom: 6px; color: #859186; font: 600 .65rem var(--f-b); }
.goods-options { display: flex; flex-wrap: wrap; gap: 5px; }
.goods-chip { display: inline-flex; min-height: 29px; align-items: center; gap: 5px; padding: 4px 8px 4px 5px; border: 1px solid #e1e7df; border-radius: 999px; background: #fff; color: #657165; font-size: .65rem; line-height: 1.2; text-align: left; transition: background 140ms ease, border-color 140ms ease, color 140ms ease; }
.chip-check { display: grid; width: 16px; height: 16px; flex: none; place-items: center; border: 1px solid #d6ded4; border-radius: 50%; background: #f8faf7; }
.chip-check svg { width: 9px; fill: none; stroke: transparent; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.goods-chip.selected { border-color: #9fbea0; background: #eaf3e8; color: #285d3d; font-weight: 650; }
.goods-chip.selected .chip-check { border-color: var(--daun); background: var(--daun); }
.goods-chip.selected .chip-check svg { stroke: #fff; }
.custom-goods { display: flex; flex-wrap: wrap; gap: 5px; padding-top: 2px; }
.custom-good-chip { display: inline-flex; min-height: 27px; align-items: center; gap: 5px; padding: 3px 5px 3px 8px; border: 1px solid #d8e6d5; border-radius: 999px; background: #f0f6ee; color: #365e3a; font-size: .69rem; font-weight: 600; }
.custom-good-chip button { display: grid; width: 18px; height: 18px; place-items: center; padding: 0; border: 0; border-radius: 50%; background: #e0ecdd; color: #49644a; font-size: .92rem; line-height: 1; }
.custom-input-row { display: flex; height: 38px; gap: 6px; }
.custom-input-row input { width: 100%; min-width: 0; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--ink-strong); font-size: .75rem; }
.custom-input-row input::placeholder { color: #9aa49a; }
.add-good-button { flex: none; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: 8px; background: #fff; color: var(--daun-dark); font-size: .7rem; font-weight: 650; }
.add-good-button:disabled { opacity: .48; cursor: not-allowed; }
.selected-goods-summary { display: grid; grid-template-columns: 1fr auto; gap: 5px; padding: 10px; border: 1px solid #e4ebe1; border-radius: 9px; background: #fafcf9; }
.selected-goods-summary > span { color: var(--ink2); font-size: .68rem; }
.selected-goods-summary > strong { color: var(--daun-dark); font-size: .68rem; }
.selected-goods-summary > div { display: flex; grid-column: 1 / -1; flex-wrap: wrap; gap: 4px; }
.selected-goods-summary > div span { padding: 3px 6px; border-radius: 999px; background: #edf3ea; color: #536653; font-size: .62rem; }
.form-error { margin: -5px 0 0; color: var(--bad-ink); font-size: .72rem; }
.submit-renewal { width: 100%; min-height: 41px; justify-content: center; font-size: .75rem; }
.submit-renewal:disabled { opacity: .5; cursor: not-allowed; }
.submit-renewal span, .success-history-link span { margin-left: 3px; }
.renewal-confirmation { display: grid; gap: 16px; }
.renewal-confirmation > p { color: var(--ink2); font-size: .78rem; line-height: 1.5; }
.confirmation-details { display: grid; gap: 0; margin: 0; border: 1px solid #e3e9e1; border-radius: 9px; overflow: hidden; }
.confirmation-details > div { display: grid; grid-template-columns: 145px 1fr; gap: 12px; padding: 10px 12px; background: #fafcf9; }
.confirmation-details > div + div { border-top: 1px solid #e8ede6; }
.confirmation-details dt { color: #7d897e; font-size: .69rem; }
.confirmation-details dd { margin: 0; color: var(--ink-strong); font-size: .75rem; font-weight: 650; overflow-wrap: anywhere; }
.confirmation-note { display: flex; gap: 7px; padding: 9px 10px; border-radius: 8px; background: #f1f6ef; color: #587258 !important; font-size: .7rem !important; }
.confirmation-note > span { font-weight: 800; }
.confirmation-actions { display: flex; justify-content: flex-end; gap: 8px; }
.confirmation-actions .btn { min-height: 39px; padding: 8px 12px; font-size: .72rem; }
.confirmation-actions .btn:disabled { opacity: .7; cursor: wait; }
.renewal-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6ece4; }
.renewal-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #39744f, #8aaa75); transform: scaleX(0); transform-origin: left; animation: renewal-submit-progress 1.2s ease-out forwards; }
.renewal-progress-label { margin-top: -9px; color: var(--daun-dark); font-size: .7rem !important; font-weight: 650; }
.renewal-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: renewal-submit-spin .65s linear infinite; }
@keyframes renewal-submit-progress { to { transform: scaleX(1); } }
@keyframes renewal-submit-spin { to { transform: rotate(360deg); } }
.form-note { display: flex; align-items: flex-start; gap: 6px; margin-top: -6px; color: #889388; font-size: .66rem; }
.form-note > span { display: grid; width: 14px; height: 14px; flex: none; place-items: center; border: 1px solid #d3ddd0; border-radius: 50%; color: #738373; font-size: .55rem; font-weight: 700; }
.renewal-empty-state { display: flex; min-height: 390px; flex-direction: column; align-items: flex-start; justify-content: center; padding: 5px; }
.empty-visual { display: grid; width: 70px; height: 70px; place-items: center; margin-bottom: 18px; border: 1px solid #e1ebdf; border-radius: 20px; background: #f3f8f2; }
.empty-visual svg { width: 52px; fill: none; stroke: #58805b; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.renewal-empty-state h2 { margin-top: 5px; font-size: 1.17rem; }
.renewal-empty-state > p:not(.form-step) { max-width: 34ch; margin-top: 6px; color: var(--ink2); font-size: .76rem; }
.empty-tip { display: flex; align-items: center; gap: 8px; margin-top: 17px; color: #667368; font-size: .7rem; }
.empty-tip + .empty-tip { margin-top: 9px; }
.empty-tip span { color: #94a093; font-size: .62rem; font-variant-numeric: tabular-nums; }
.renewal-success { display: grid; justify-items: start; padding: 13px 2px; }
.success-check { display: grid; width: 47px; height: 47px; place-items: center; margin-bottom: 17px; border: 1px solid #d3e6d1; border-radius: 15px; background: #e9f4e8; }
.success-check svg { width: 22px; fill: none; stroke: var(--daun-dark); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.renewal-success h2 { margin-top: 5px; font-size: 1.25rem; }
.renewal-success > p:not(.form-step) { margin-top: 7px; color: var(--ink2); font-size: .78rem; line-height: 1.5; }
.renewal-success > p strong { color: var(--ink-strong); }
.success-next-step { display: flex; align-items: flex-start; gap: 9px; margin-top: 18px; padding: 12px; border: 1px solid #dfe9dc; border-radius: 10px; background: #f5f9f3; }
.next-step-icon { display: grid; width: 25px; height: 25px; flex: none; place-items: center; border-radius: 7px; background: #e5efe2; color: var(--daun-dark); font-size: .82rem; }
.success-next-step p { color: #657265; font-size: .72rem; line-height: 1.5; }
.success-next-step p strong { color: var(--ink-strong); }
.success-history-link { width: 100%; min-height: 40px; justify-content: center; margin-top: 15px; font-size: .73rem; }
.another-renewal { justify-self: center; margin-top: 12px; padding: 5px; border: 0; background: transparent; color: var(--ink2); font-size: .7rem; }
.renewal-footnote { display: flex; align-items: center; gap: 7px; color: #879287; font-size: .68rem; }
.renewal-footnote > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #cdd8ca; border-radius: 50%; color: #738373; font-size: .58rem; font-weight: 700; }
@media (hover: hover) and (pointer: fine) {
  .history-shortcut:hover, .add-good-button:not(:disabled):hover { background: #f3f8f1; }
  .owned-stall-card:not(.selected):hover { border-color: #ccdaca; background: #fbfcfa; }
  .goods-chip:not(.selected):hover { border-color: #b6cbb3; background: #f7faf6; color: var(--daun-dark); }
  .another-renewal:hover { color: var(--daun-dark); text-decoration: underline; text-underline-offset: 3px; }
  .custom-good-chip button:hover { background: #d3e4cf; }
}
@media (max-width: 1080px) {
  .renewal-workspace { grid-template-columns: minmax(0, 1.1fr) minmax(325px, .9fr); gap: 13px; }
  .renewal-form-panel { padding: 15px; }
  .summary-footnote { max-width: 38%; text-align: right; }
}
@media (max-width: 820px) {
  .renewal-workspace { grid-template-columns: minmax(0, 1fr); }
  .renewal-form-panel { position: static; max-height: none; }
  .renewal-goods-fieldset { max-height: 360px; }
  .renewal-empty-state { min-height: 270px; }
}
@media (max-width: 560px) {
  .renewal-page { gap: 16px; }
  .renewal-heading { align-items: flex-start; flex-direction: column; gap: 12px; }
  .renewal-heading h1 { font-size: 2rem; }
  .renewal-intro { font-size: .81rem; }
  .renewal-summary { flex-wrap: wrap; gap: 11px; padding: 12px; }
  .summary-total { min-width: 92px; padding-right: 12px; }
  .summary-deadline { flex: 1; gap: 7px; }
  .summary-deadline span:last-child { font-size: .66rem; }
  .summary-footnote { max-width: none; width: 100%; margin: 0; padding-top: 9px; border-top: 1px solid var(--renewal-line); text-align: left; }
  .owned-stalls-section, .location-section { padding: 13px; }
  .owned-stall-card { flex-wrap: wrap; gap: 8px; padding: 9px; }
  .owned-stall-symbol { width: 34px; height: 34px; }
  .owned-stall-info { min-width: calc(100% - 130px); }
  .owned-stall-deadline { margin-left: 42px; align-items: start; justify-items: start; }
  .stall-select-arrow { margin-left: auto; }
  .section-heading > div > p:last-child { max-width: 34ch; }
  .map-owned-legend { font-size: .61rem; }
  .renewal-form-panel { padding: 15px; }
  .renewal-goods-fieldset { max-height: 320px; }
  .renewal-footnote { align-items: flex-start; line-height: 1.45; }
}
</style>
