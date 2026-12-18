<script setup>
import { ref, computed, onMounted } from 'vue'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { db } from '@/services/store'
import { rupiah, TIPE, KOMODITAS } from '@/services/mock'
import { useAuth } from '@/composables/useAuth'
import { themePreset } from '@/composables/useTheme'

const { user } = useAuth()
const stalls = ref([])
const sel = ref(null)
const nama = ref('')
const barang = ref([])
const otherItems = ref([])
const otherItemInput = ref('')
const sent = ref(false)
const confirmOpen = ref(false)
const submitting = ref(false)
const formError = ref('')
const selectedType = ref('')
const minPrice = ref('')
const maxPrice = ref('')
const commodityQuery = ref('')
const normalizedName = name => (name || '').replace(/\s*\([^)]*\)$/, '').trim().toLocaleLowerCase('id')
const activeApplicationStatuses = ['MENUNGGU', 'PROSES', 'DIPROSES', 'DALAM_PROSES']
const activeApplication = computed(() => db.pengajuan.find(application =>
  user.value?.nama &&
  application.tipe === 'baru' &&
  activeApplicationStatuses.includes(application.status) &&
  normalizedName(application.pemohon) === normalizedName(user.value?.nama)
))
const hasActiveApplication = computed(() => Boolean(activeApplication.value))
onMounted(() => {
  stalls.value = db.lapak.map(stall => {
    const owned = db.milik.find(item => item.kode === stall.kode)
    const myApplication = db.pengajuan.find(application =>
      application.tipe === 'baru' &&
      activeApplicationStatuses.includes(application.status) &&
      application.kode === stall.kode &&
      normalizedName(application.pemohon) === normalizedName(user.value?.nama)
    )
    return {
      ...stall,
      ...(owned ? { status: 'BOOKED', nama: owned.nama, barang: [...owned.barang], claimed: true } : {}),
      isMyApplication: Boolean(myApplication),
      myApplication
    }
  })
})

const priceBounds = computed(() => {
  if (!stalls.value.length) return { min: 0, max: 0 }
  const prices = stalls.value.map(stall => stall.harga)
  return { min: Math.min(...prices), max: Math.max(...prices) }
})
const rangeInvalid = computed(() => minPrice.value !== '' && maxPrice.value !== '' && Number(minPrice.value) > Number(maxPrice.value))
const filteredStalls = computed(() => stalls.value.filter(stall => {
  const typeMatches = !selectedType.value || stall.tipe === selectedType.value
  const minMatches = minPrice.value === '' || stall.harga >= Number(minPrice.value)
  const maxMatches = maxPrice.value === '' || stall.harga <= Number(maxPrice.value)
  return typeMatches && minMatches && maxMatches && !rangeInvalid.value
}))
const selectedItems = computed(() => [...barang.value, ...otherItems.value])
const availableTypes = computed(() => [...new Set(stalls.value.map(stall => stall.tipe))])
const filteredCommodities = computed(() => Object.entries(KOMODITAS).map(([category, items]) => ({
  category,
  items: items.filter(item => item.toLocaleLowerCase('id').includes(commodityQuery.value.trim().toLocaleLowerCase('id')))
})).filter(group => group.items.length))
const typeLabel = type => TIPE[type] || type
const pick = stall => {
  if (hasActiveApplication.value && !stall.isMyApplication) {
    formError.value = 'Anda masih memiliki pengajuan lapak yang sedang diproses. Tunggu sampai selesai sebelum mengajukan lapak lain.'
    return
  }
  sel.value = stall
  sent.value = false
  formError.value = ''
}
const toggle = item => {
  barang.value = barang.value.includes(item) ? barang.value.filter(value => value !== item) : [...barang.value, item]
  formError.value = ''
}
const addOtherItem = () => {
  const item = otherItemInput.value.trim()
  if (!item) return
  const exists = [...barang.value, ...otherItems.value].some(value => value.toLocaleLowerCase('id') === item.toLocaleLowerCase('id'))
  if (exists) {
    formError.value = 'Barang tersebut sudah ada dalam daftar.'
    return
  }
  otherItems.value.push(item)
  otherItemInput.value = ''
  formError.value = ''
}
const removeOtherItem = item => { otherItems.value = otherItems.value.filter(value => value !== item) }
const resetFilters = () => { selectedType.value = ''; minPrice.value = ''; maxPrice.value = '' }
const requestConfirmation = () => {
  if (hasActiveApplication.value) {
    formError.value = 'Pengajuan lapak baru belum dapat dibuat karena pengajuan sebelumnya masih diproses.'
    return
  }
  if (!sel.value || sel.value.status !== 'AVAILABLE' || sel.value.claimed) {
    formError.value = 'Pilih lapak yang masih tersedia sebelum melanjutkan.'
    return
  }
  if (!nama.value.trim()) {
    formError.value = 'Nama lapak atau usaha wajib diisi.'
    return
  }
  if (!selectedItems.value.length) {
    formError.value = 'Pilih atau tambahkan setidaknya satu barang dagangan.'
    return
  }
  formError.value = ''
  confirmOpen.value = true
}
const closeConfirmation = () => {
  if (!submitting.value) confirmOpen.value = false
}
const confirmApplication = async () => {
  if (submitting.value) return
  submitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  const application = {
    id: Date.now(), tipe: 'baru', kode: sel.value.kode, nama: nama.value.trim(),
    pemohon: user.value?.nama || 'Pemohon', barang: [...selectedItems.value],
    status: 'MENUNGGU', alasan: '', tgl: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }), harga: sel.value.harga
  }
  db.pengajuan.push(application)
  sel.value.claimed = true
  sel.value.isMyApplication = true
  sel.value.myApplication = application
  submitting.value = false
  confirmOpen.value = false
  sent.value = true
}
</script>

<template>
  <div class="apply-page">
    <header class="apply-heading">
      <p class="apply-eyebrow"><span></span> MULAI USAHA DI PASAR</p>
      <h1>Pengajuan lapak</h1>
      <p class="apply-intro">Temukan lapak yang sesuai kebutuhan usaha Anda, lalu ajukan dengan beberapa langkah mudah.</p>
    </header>

    <section class="application-flow" aria-labelledby="application-flow-title">
      <div class="flow-heading">
        <div><p class="section-eyebrow">SEBELUM MENGAJUKAN</p><h2 id="application-flow-title">Alur pengajuan lapak</h2></div>
        <p>Ikuti prosesnya sampai lapak resmi menjadi milik Anda.</p>
      </div>
      <ol class="flow-steps">
        <li><span class="flow-step-number">1</span><div><strong>Pilih lapak dan isi form</strong><p>Pilih lapak kosong di peta, lalu lengkapi nama usaha dan barang yang dijual.</p></div></li>
        <li><span class="flow-step-number">2</span><div><strong>Tunggu verifikasi UPT Pasar</strong><p>Pengajuan akan diperiksa oleh UPT Pasar sebelum mendapat keputusan.</p></div></li>
        <li><span class="flow-step-number">3</span><div><strong>Lakukan pembayaran jika disetujui</strong><p>Pembayaran harus dilakukan maksimal 3 hari. Jika lewat, lapak dilepas kembali ke publik.</p></div></li>
        <li><span class="flow-step-number">4</span><div><strong>Lapak menjadi milik Anda</strong><p>Setelah pembayaran berhasil diverifikasi, lapak resmi tercatat sebagai milik Anda.</p></div></li>
        <li class="flow-step-rejected"><span class="flow-step-number">5</span><div><strong>Jika ditolak, ajukan ulang</strong><p>Periksa alasan penolakan dan kirim pengajuan ulang dengan form yang lebih lengkap dan benar.</p></div></li>
      </ol>
    </section>

    <aside v-if="hasActiveApplication" class="active-application-notice" role="status">
      <span class="notice-icon" aria-hidden="true">i</span>
      <div><strong>Pengajuan Anda sedang diproses</strong><p>Anda belum dapat mengajukan lapak lain sampai pengajuan <b>{{ activeApplication.kode }}</b> selesai diverifikasi UPT Pasar.</p></div>
      <router-link to="/riwayat-pengajuan">Lihat status <span aria-hidden="true">→</span></router-link>
    </aside>

    <section class="filter-panel" aria-label="Filter lapak">
      <div class="filter-heading">
        <div><h2>Temukan lapak yang sesuai</h2><p>Gunakan filter untuk mempersempit pilihan.</p></div>
        <button class="reset-filter" type="button" @click="resetFilters">Atur ulang</button>
      </div>
      <div class="filter-controls">
        <label class="filter-field type-field"><span>Tipe lapak</span>
          <select v-model="selectedType" aria-label="Filter berdasarkan tipe lapak">
            <option value="">Semua tipe</option>
            <option v-for="type in availableTypes" :key="type" :value="type">{{ typeLabel(type) }}</option>
          </select>
        </label>
        <fieldset class="price-range-field">
          <legend>Rentang harga sewa <small>per 6 bulan</small></legend>
          <div class="price-inputs">
            <label><span class="sr-only">Harga minimum</span><span class="currency-prefix">Rp</span><input v-model="minPrice" type="number" min="0" step="50000" :placeholder="String(priceBounds.min)" aria-label="Harga sewa minimum"></label>
            <span class="range-separator" aria-hidden="true">—</span>
            <label><span class="sr-only">Harga maksimum</span><span class="currency-prefix">Rp</span><input v-model="maxPrice" type="number" min="0" step="50000" :placeholder="String(priceBounds.max)" aria-label="Harga sewa maksimum"></label>
          </div>
          <p v-if="rangeInvalid" class="filter-error" role="alert">Harga minimum tidak boleh melebihi harga maksimum.</p>
          <p v-else class="price-hint">{{ rupiah(priceBounds.min) }} – {{ rupiah(priceBounds.max) }}</p>
        </fieldset>
        <div class="filter-result"><strong>{{ filteredStalls.length }}</strong><span>lapak cocok</span></div>
      </div>
    </section>

    <div class="apply-layout">
      <section class="apply-map-section" aria-label="Pilih lokasi lapak">
        <div class="section-title-row"><div><p class="section-eyebrow">LANGKAH 1</p><h2>Pilih lokasi lapak</h2></div><span class="map-instruction">{{ hasActiveApplication ? 'Lapak berwarna biru adalah pengajuan Anda' : 'Pilih lapak hijau yang tersedia' }}</span></div>
        <StallMap :stalls="stalls" :filter="stall => filteredStalls.some(item => item.id === stall.id)" :selected="sel" :dark-theme="themePreset === 'emerald-dark'" :legend-mode="hasActiveApplication ? 'my-application' : undefined" legend-top @select="pick" />
        <p v-if="!rangeInvalid && !filteredStalls.length" class="no-stalls-message">Tidak ada lapak yang sesuai dengan filter. Coba atur ulang tipe atau rentang harga.</p>
      </section>

      <aside class="application-panel">
        <template v-if="!sel">
          <div class="form-empty-state"><span class="step-number">LANGKAH 2</span><div class="empty-icon" aria-hidden="true">✳</div><h2>Lengkapi pengajuan</h2><p>Pilih lapak tersedia di denah untuk mulai mengisi detail usaha Anda.</p></div>
        </template>
        <section v-else-if="sent" class="success-state" role="status">
          <div class="success-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 4.5 4.5L19 7"></path></svg></div>
          <p class="section-eyebrow">PENGAJUAN TERCATAT</p><h2>Pengajuan terkirim</h2>
          <p>Pengajuan untuk lapak <strong>{{ sel.kode }}</strong> sedang menunggu verifikasi UPT Pasar.</p>
          <router-link class="btn alt success-link" to="/riwayat-pengajuan">Lihat status pengajuan <span aria-hidden="true">→</span></router-link>
        </section>
        <template v-else>
          <div class="form-panel-heading"><span class="step-number">LANGKAH 2</span><h2>Detail pengajuan</h2><p>Pastikan informasi usaha Anda sudah benar.</p></div>
          <div class="selected-stall-card">
            <div class="selected-stall-top"><span class="selected-stall-code">{{ sel.kode }}</span><span :class="['availability-pill', sel.status === 'AVAILABLE' && !sel.claimed ? 'is-available' : 'is-unavailable']"><i></i>{{ sel.status === 'AVAILABLE' && !sel.claimed ? 'Tersedia' : 'Tidak tersedia' }}</span></div>
            <p class="selected-stall-location">{{ typeLabel(sel.tipe) }} <span>·</span> {{ sel.lokasi }}</p>
            <div class="rent-price"><strong>{{ rupiah(sel.harga) }}</strong><span>/ 6 bulan</span></div>
            <p class="rent-note">Belum termasuk retribusi bulanan.</p>
          </div>

          <div v-if="hasActiveApplication || sel.status !== 'AVAILABLE' || sel.claimed" class="unavailable-message" :class="{ 'active-application-message': hasActiveApplication }" role="alert">
            <span aria-hidden="true">!</span>{{ hasActiveApplication ? 'Anda masih memiliki pengajuan yang sedang diproses. Tunggu keputusan UPT Pasar sebelum mengajukan lapak lain.' : sel.claimed ? 'Lapak ini sudah diajukan orang lain. Silakan pilih lapak lain.' : 'Lapak ini tidak tersedia untuk pengajuan.' }}
          </div>
          <form class="application-form" @submit.prevent="requestConfirmation">
            <fieldset :disabled="hasActiveApplication || sel.status !== 'AVAILABLE' || sel.claimed">
              <label class="form-field"><span>Nama lapak / usaha <b>*</b></span><input v-model="nama" type="text" placeholder="Contoh: Warung Berkah" autocomplete="organization" required></label>
              <fieldset class="goods-fieldset">
                <legend>Barang yang dijual <b>*</b><span>{{ selectedItems.length }} dipilih</span></legend>
                <div class="goods-picker">
                  <label class="goods-search"><span class="sr-only">Cari barang</span><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"></circle><path d="m13 13 4 4"></path></svg><input v-model="commodityQuery" type="search" placeholder="Cari komoditas..." autocomplete="off"></label>
                  <div v-if="filteredCommodities.length" class="goods-list" aria-label="Daftar komoditas">
                    <div v-for="group in filteredCommodities" :key="group.category" class="goods-category">
                      <h3>{{ group.category }}</h3>
                      <div class="goods-options">
                    <button v-for="item in group.items" :key="item" type="button" :class="['goods-chip', { selected: barang.includes(item) }]" :aria-pressed="barang.includes(item)" @click="toggle(item)">
                      <span class="chip-check" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m2 6 2.5 2.5L10 3"></path></svg></span>{{ item }}
                    </button>
                      </div>
                    </div>
                  </div>
                  <p v-else class="goods-empty">Komoditas tidak ditemukan. Tambahkan melalui kolom “Barang lainnya”.</p>
                </div>
                <div v-if="otherItems.length" class="custom-goods">
                  <span v-for="item in otherItems" :key="item" class="custom-good-chip">{{ item }}<button type="button" :aria-label="`Hapus ${item}`" @click="removeOtherItem(item)">×</button></span>
                </div>
              </fieldset>
              <label class="form-field other-item-field"><span>Barang lainnya</span><span class="input-with-button"><input v-model="otherItemInput" type="text" placeholder="Tulis nama barang lain" @keydown.enter.prevent="addOtherItem"><button type="button" class="add-item-button" :disabled="!otherItemInput.trim()" @click="addOtherItem">Tambah</button></span></label>
            </fieldset>
            <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
            <button class="btn alt submit-button" type="submit" :disabled="hasActiveApplication || sel.status !== 'AVAILABLE' || sel.claimed">Tinjau pengajuan <span aria-hidden="true">→</span></button>
            <p class="privacy-note"><span aria-hidden="true">◇</span> Informasi Anda hanya digunakan untuk proses pengajuan lapak.</p>
          </form>
        </template>
      </aside>
    </div>
  </div>

  <Modal :open="confirmOpen" title="Konfirmasi pengajuan" @close="closeConfirmation">
    <section class="confirmation-content">
      <div class="confirmation-intro"><span class="confirmation-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 7h14M7 4h10l1 16H6L7 4Z"></path><path d="M9 10h6m-6 3h6"></path></svg></span><div><h3>Periksa kembali detailnya</h3><p>Pastikan semua informasi sudah sesuai sebelum dikirim.</p></div></div>
      <div class="confirmation-section"><span class="confirmation-label">PEMOHON</span><strong>{{ user?.nama || 'Pemohon' }}</strong></div>
      <div class="confirmation-section"><span class="confirmation-label">LAPAK YANG DIAJUKAN</span><div class="confirmation-stall"><span class="confirmation-code">{{ sel?.kode }}</span><div><strong>{{ nama.trim() }}</strong><span>{{ typeLabel(sel?.tipe) }} · {{ sel?.lokasi }}</span></div></div></div>
      <div class="confirmation-section"><div class="confirmation-label-row"><span class="confirmation-label">BARANG DAGANGAN</span><span>{{ selectedItems.length }} jenis</span></div><div class="confirmation-goods"><span v-for="item in selectedItems" :key="item">{{ item }}</span></div></div>
      <div class="confirmation-rent"><div><span>Biaya sewa</span><strong>{{ rupiah(sel?.harga || 0) }}</strong></div><span>untuk 6 bulan</span></div>
      <p class="confirmation-note"><span aria-hidden="true">i</span> Biaya tersebut belum termasuk retribusi bulanan. Pengajuan akan dikirim ke UPT Pasar untuk ditinjau.</p>
      <div v-if="submitting" class="application-progress" role="status" aria-label="Sedang mengirim pengajuan"><span></span></div>
      <p v-if="submitting" class="application-progress-label">Mengirim pengajuan lapak ke UPT Pasar…</p>
      <div class="confirmation-actions"><button class="btn ghost" type="button" :disabled="submitting" @click="closeConfirmation">Kembali mengubah</button><button class="btn alt" type="button" :disabled="submitting" :aria-busy="submitting" @click="confirmApplication"><span>{{ submitting ? 'Mengirim…' : 'Ya, kirim pengajuan' }}</span><span v-if="submitting" class="application-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">→</span></button></div>
    </section>
  </Modal>
</template>

<style scoped>
.apply-page { display: grid; gap: 20px; }
.apply-heading { padding-top: 2px; }
.apply-eyebrow, .section-eyebrow { color: var(--daun-dark); font-size: .67rem; font-weight: 700; letter-spacing: .12em; }
.apply-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; }
.apply-eyebrow span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.apply-heading h1 { font-size: clamp(2rem, 3.2vw, 2.7rem); letter-spacing: -.04em; }
.apply-intro { max-width: 62ch; margin-top: 7px; color: var(--ink2); font-size: .9rem; }
.application-flow { padding: 17px 19px 18px; border: 1px solid #dfe9dc; border-radius: 15px; background: #f7faf6; }
.flow-heading { display: flex; align-items: end; justify-content: space-between; gap: 14px; }
.flow-heading h2 { margin-top: 4px; font-size: 1rem; }
.flow-heading > p { max-width: 30ch; color: var(--ink2); font-size: .74rem; text-align: right; }
.flow-steps { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 0; margin: 16px 0 0; padding: 0; list-style: none; }
.flow-steps li { position: relative; display: grid; grid-template-rows: auto 1fr; gap: 8px; min-width: 0; padding: 0 14px; }
.flow-steps li:first-child { padding-left: 0; }
.flow-steps li:last-child { padding-right: 0; }
.flow-steps li:not(:last-child)::after { position: absolute; top: 12px; right: -1px; left: 37px; height: 1px; background: #d3e2d0; content: ''; }
.flow-step-number { position: relative; z-index: 1; display: grid; width: 25px; height: 25px; place-items: center; border: 1px solid #c9ddc7; border-radius: 50%; background: #e8f2e6; color: var(--daun-dark); font: 700 .68rem var(--f-d); }
.flow-steps strong { display: block; max-width: 19ch; color: var(--ink-strong); font-size: .72rem; line-height: 1.3; }
.flow-steps p { max-width: 23ch; margin-top: 4px; color: var(--ink2); font-size: .64rem; line-height: 1.45; }
.flow-step-rejected .flow-step-number { border-color: #e7d4ca; background: #fff3ee; color: #9a5743; }
.flow-step-rejected strong { color: #71483d; }
.active-application-notice { display: flex; align-items: flex-start; gap: 10px; padding: 12px 14px; border: 1px solid #d5e0ed; border-radius: 12px; background: #f1f6fb; color: #355a7d; }
.active-application-notice .notice-icon { display: grid; width: 19px; height: 19px; flex: none; place-items: center; border: 1px solid #b9cee2; border-radius: 50%; font-size: .68rem; font-weight: 700; }
.active-application-notice div { min-width: 0; }
.active-application-notice strong { font-size: .77rem; }
.active-application-notice p { margin-top: 3px; color: #5d7081; font-size: .72rem; line-height: 1.45; }
.active-application-notice a { margin-left: auto; flex: none; color: #355a7d; font-size: .7rem; font-weight: 650; text-decoration: none; }
.active-application-notice a span { margin-left: 3px; }
.filter-panel, .apply-map-section, .application-panel { min-width: 0; border: 1px solid var(--line); border-radius: 15px; background: #fff; }
.filter-panel { padding: 17px 19px; }
.filter-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.filter-heading h2 { font-size: 1rem; }
.filter-heading p { margin-top: 3px; color: var(--ink2); font-size: .78rem; }
.reset-filter { padding: 6px 9px; border: 1px solid var(--line); border-radius: 8px; background: #fff; color: var(--ink2); font-size: .75rem; font-weight: 600; }
.filter-controls { display: grid; grid-template-columns: minmax(200px, .75fr) minmax(360px, 1.4fr) auto; align-items: start; gap: 17px; }
.filter-field, .price-range-field { min-width: 0; margin: 0; padding: 0; border: 0; }
.filter-field > span, .price-range-field legend { display: block; margin-bottom: 7px; color: var(--ink); font-size: .77rem; font-weight: 650; }
.price-range-field legend small { margin-left: 4px; color: var(--ink2); font-size: .7rem; font-weight: 400; }
.filter-field select { width: 100%; height: 40px; padding: 0 11px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--ink); font-size: .82rem; }
.price-inputs { display: flex; align-items: center; gap: 8px; }
.price-inputs label { position: relative; display: flex; min-width: 0; height: 40px; flex: 1; align-items: center; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; }
.currency-prefix { padding-left: 10px; color: var(--ink2); font-size: .73rem; }
.price-inputs input { width: 100%; min-width: 0; height: 100%; padding: 0 8px 0 5px; border: 0; outline: 0; background: transparent; color: var(--ink-strong); font-size: .79rem; }
.range-separator { flex: none; color: #96a095; }
.price-hint { margin-top: 4px; color: var(--ink2); font-size: .68rem; }
.filter-error { margin-top: 4px; color: var(--bad-ink); font-size: .7rem; }
.filter-result { display: grid; min-width: 82px; height: 40px; align-self: end; align-content: center; justify-items: end; }
.filter-result strong { color: var(--ink-strong); font: 700 1rem var(--f-d); font-variant-numeric: tabular-nums; }
.filter-result span { color: var(--ink2); font-size: .68rem; }
.apply-layout { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(320px, .85fr); align-items: start; gap: 18px; }
.apply-map-section { overflow: hidden; padding: 17px; }
.section-title-row { display: flex; align-items: end; justify-content: space-between; gap: 10px; margin-bottom: 13px; }
.section-title-row .section-eyebrow { margin-bottom: 4px; font-size: .61rem; }
.section-title-row h2 { font-size: 1.05rem; }
.map-instruction { color: var(--ink2); font-size: .73rem; }
.no-stalls-message { padding: 15px 7px 0; color: var(--ink2); font-size: .78rem; }
.application-panel { position: sticky; top: 18px; padding: 20px; }
.step-number { color: #89948a; font-size: .62rem; font-weight: 700; letter-spacing: .11em; }
.form-empty-state { display: grid; justify-items: start; padding: 4px 1px 5px; }
.empty-icon { display: grid; width: 55px; height: 55px; place-items: center; margin: 20px 0 14px; border: 1px solid #e1ebdf; border-radius: 16px; background: #f3f8f2; color: var(--daun); font-size: 1.7rem; }
.form-empty-state h2, .success-state h2 { font-size: 1.24rem; }
.form-empty-state > p { max-width: 32ch; margin-top: 6px; color: var(--ink2); font-size: .82rem; }
.form-panel-heading { margin-bottom: 15px; }
.form-panel-heading h2 { margin-top: 5px; font-size: 1.25rem; }
.form-panel-heading p { margin-top: 4px; color: var(--ink2); font-size: .78rem; }
.selected-stall-card { padding: 13px 14px; border: 1px solid #dfe9dc; border-radius: 12px; background: linear-gradient(140deg, #f3f8f1, #fbfcfa 78%); }
.selected-stall-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.selected-stall-code { padding: 4px 7px; border-radius: 6px; background: #e4efe1; color: var(--daun-dark); font-size: .73rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.availability-pill { display: inline-flex; align-items: center; gap: 5px; font-size: .68rem; font-weight: 650; }
.availability-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.is-available { color: #356a43; }
.is-unavailable { color: var(--bad-ink); }
.selected-stall-location { margin-top: 7px; color: var(--ink2); font-size: .75rem; }
.selected-stall-location span { padding-inline: 3px; color: #a0aaa0; }
.rent-price { display: flex; align-items: baseline; gap: 5px; margin-top: 12px; }
.rent-price strong { color: var(--daun-dark); font: 700 1.35rem/1.1 var(--f-d); font-variant-numeric: tabular-nums; }
.rent-price span, .rent-note { color: var(--ink2); font-size: .71rem; }
.rent-note { margin-top: 3px; }
.unavailable-message { display: flex; align-items: flex-start; gap: 8px; margin-top: 12px; padding: 10px; border: 1px solid #f0d7d1; border-radius: 9px; background: #fff6f3; color: var(--bad-ink); font-size: .75rem; }
.unavailable-message > span { display: grid; width: 17px; height: 17px; flex: none; place-items: center; border-radius: 50%; background: #f4dfda; font-size: .68rem; font-weight: 700; }
.active-application-message { border-color: #d5e0ed; background: #f1f6fb; color: #355a7d; }
.active-application-message > span { background: #dce8f5; }
.application-form { margin-top: 17px; }
.application-form > fieldset { min-width: 0; margin: 0; padding: 0; border: 0; }
.form-field { display: grid; gap: 6px; margin-bottom: 15px; }
.form-field > span:first-child, .goods-fieldset > legend { color: var(--ink); font-size: .78rem; font-weight: 650; }
.form-field > span:first-child b, .goods-fieldset > legend b { color: var(--cabai); }
.form-field > input, .input-with-button input { width: 100%; min-width: 0; height: 40px; padding: 0 11px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--ink-strong); font-size: .82rem; }
.form-field input::placeholder, .input-with-button input::placeholder { color: #9aa49a; }
.goods-fieldset { min-width: 0; margin: 0 0 14px; padding: 0; border: 0; }
.goods-fieldset > legend { margin-bottom: 9px; }
.goods-fieldset > legend span { margin-left: 5px; color: var(--ink2); font-size: .69rem; font-weight: 400; }
.goods-picker { overflow: hidden; border: 1px solid #e1e7df; border-radius: 10px; background: #fbfcfa; }
.goods-search { display: flex; height: 36px; align-items: center; gap: 7px; padding: 0 10px; border-bottom: 1px solid #e7ece5; background: #fff; }
.goods-search svg { width: 15px; flex: none; fill: none; stroke: #829083; stroke-linecap: round; stroke-width: 1.4; }
.goods-search input { width: 100%; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--ink-strong); font-size: .72rem; }
.goods-search input::placeholder { color: #9aa49a; }
.goods-list { max-height: 214px; overflow-y: auto; padding: 10px; scrollbar-color: #c8d8c6 transparent; scrollbar-width: thin; }
.goods-empty { padding: 8px 2px; color: var(--ink2); font-size: .7rem; line-height: 1.45; }
.goods-category + .goods-category { margin-top: 11px; }
.goods-category h3 { margin-bottom: 6px; color: #829083; font: 600 .68rem var(--f-b); letter-spacing: .02em; }
.goods-options { display: flex; flex-wrap: wrap; gap: 6px; }
.goods-chip { display: inline-flex; min-height: 31px; align-items: center; gap: 5px; padding: 4px 8px 4px 5px; border: 1px solid #e1e7df; border-radius: 999px; background: #fff; color: #657165; font-size: .69rem; line-height: 1.2; text-align: left; transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 140ms var(--ease-out); }
.chip-check { display: grid; width: 18px; height: 18px; flex: none; place-items: center; border: 1px solid #d6ded4; border-radius: 50%; background: #f8faf7; }
.chip-check svg { width: 10px; fill: none; stroke: transparent; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.goods-chip.selected { border-color: #9fbea0; background: #eaf3e8; color: #285d3d; font-weight: 650; }
.goods-chip.selected .chip-check { border-color: var(--daun); background: var(--daun); }
.goods-chip.selected .chip-check svg { stroke: #fff; }
.goods-chip:active { transform: scale(.97); }
.custom-goods { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
.custom-good-chip { display: inline-flex; min-height: 29px; align-items: center; gap: 6px; padding: 3px 6px 3px 9px; border: 1px solid #d8e6d5; border-radius: 999px; background: #f0f6ee; color: #365e3a; font-size: .72rem; font-weight: 600; }
.custom-good-chip button { display: grid; width: 19px; height: 19px; place-items: center; padding: 0; border: 0; border-radius: 50%; background: #e0ecdd; color: #49644a; font-size: .95rem; line-height: 1; }
.other-item-field { margin-bottom: 12px; }
.input-with-button { display: flex; height: 40px; gap: 6px; }
.input-with-button input { height: 40px; }
.add-item-button { flex: none; padding: 0 10px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--daun-dark); font-size: .72rem; font-weight: 650; }
.add-item-button:disabled { opacity: .48; cursor: not-allowed; }
.form-error { margin: 0 0 10px; color: var(--bad-ink); font-size: .75rem; }
.submit-button { width: 100%; justify-content: center; min-height: 43px; font-size: .82rem; }
.submit-button span, .success-link span, .confirmation-actions .btn span { margin-left: 3px; }
.submit-button:disabled { cursor: not-allowed; }
.privacy-note { display: flex; align-items: flex-start; gap: 6px; margin-top: 11px; color: #89948a; font-size: .67rem; }
.privacy-note span { color: var(--daun); }
.success-state { display: grid; justify-items: start; padding: 17px 1px 12px; }
.success-icon { display: grid; width: 48px; height: 48px; place-items: center; margin-bottom: 17px; border: 1px solid #d3e6d1; border-radius: 15px; background: #e9f4e8; }
.success-icon svg { width: 23px; fill: none; stroke: var(--daun-dark); stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.success-state h2 { margin-top: 5px; }
.success-state > p:not(.section-eyebrow) { margin-top: 7px; color: var(--ink2); font-size: .81rem; }
.success-link { width: 100%; justify-content: center; margin-top: 19px; font-size: .78rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }

.confirmation-content { display: grid; gap: 16px; }
.confirmation-intro { display: flex; align-items: center; gap: 12px; padding: 13px; border: 1px solid #e1ebdf; border-radius: 12px; background: #f5f9f3; }
.confirmation-icon { display: grid; width: 40px; height: 40px; flex: none; place-items: center; border: 1px solid #dce8da; border-radius: 11px; background: #fff; }
.confirmation-icon svg { width: 20px; fill: none; stroke: var(--daun-dark); stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.5; }
.confirmation-intro h3 { font-size: .94rem; }
.confirmation-intro p { margin-top: 3px; color: var(--ink2); font-size: .74rem; }
.confirmation-section { display: grid; gap: 7px; }
.confirmation-label { color: #849084; font-size: .62rem; font-weight: 700; letter-spacing: .09em; }
.confirmation-section > strong { color: var(--ink-strong); font-size: .85rem; }
.confirmation-stall { display: flex; align-items: center; gap: 9px; }
.confirmation-code { padding: 6px 8px; border-radius: 7px; background: var(--daun-bg); color: var(--daun-dark); font-size: .75rem; font-weight: 700; }
.confirmation-stall > div { display: grid; gap: 2px; }
.confirmation-stall strong { color: var(--ink-strong); font-size: .83rem; }
.confirmation-stall div span { color: var(--ink2); font-size: .72rem; }
.confirmation-label-row { display: flex; justify-content: space-between; gap: 8px; }
.confirmation-label-row > span:last-child { color: var(--ink2); font-size: .68rem; }
.confirmation-goods { display: flex; flex-wrap: wrap; gap: 6px; }
.confirmation-goods span { padding: 5px 8px; border: 1px solid #e2e9df; border-radius: 999px; background: #f5f8f3; color: #455849; font-size: .7rem; }
.confirmation-rent { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 12px 13px; border: 1px solid #dce8da; border-radius: 11px; background: var(--daun-soft); }
.confirmation-rent > div { display: grid; gap: 2px; }
.confirmation-rent > div span, .confirmation-rent > span { color: var(--ink2); font-size: .7rem; }
.confirmation-rent strong { color: var(--daun-dark); font: 700 1.17rem var(--f-d); font-variant-numeric: tabular-nums; }
.confirmation-note { display: flex; align-items: flex-start; gap: 7px; color: var(--ink2); font-size: .72rem; line-height: 1.5; }
.confirmation-note > span { display: grid; width: 16px; height: 16px; flex: none; place-items: center; border: 1px solid #ccd8c9; border-radius: 50%; color: var(--daun-dark); font-size: .65rem; font-weight: 700; }
.confirmation-actions { display: flex; justify-content: flex-end; gap: 8px; padding-top: 3px; }
.confirmation-actions .btn { min-height: 39px; padding: 8px 11px; font-size: .74rem; }
.confirmation-actions .btn:disabled { opacity: .7; cursor: wait; }
.application-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6ece4; }
.application-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #39744f, #8aaa75); transform: scaleX(0); transform-origin: left; animation: application-submit-progress 1.2s ease-out forwards; }
.application-progress-label { margin-top: -9px; color: var(--daun-dark); font-size: .7rem; font-weight: 650; }
.application-spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; vertical-align: middle; animation: application-submit-spin .65s linear infinite; }
@keyframes application-submit-progress { to { transform: scaleX(1); } }
@keyframes application-submit-spin { to { transform: rotate(360deg); } }
@media (hover: hover) and (pointer: fine) {
  .reset-filter:hover, .add-item-button:not(:disabled):hover { background: var(--daun-soft); }
  .goods-chip:not(.selected):hover { border-color: #b6cbb3; background: #f7faf6; color: var(--daun-dark); }
  .custom-good-chip button:hover { background: #d3e4cf; }
}
@media (max-width: 1050px) {
  .flow-steps { grid-template-columns: repeat(3, minmax(0, 1fr)); row-gap: 18px; }
  .flow-steps li:nth-child(3)::after { display: none; }
  .filter-controls { grid-template-columns: minmax(190px, .7fr) minmax(310px, 1.3fr); }
  .filter-result { grid-column: 2; grid-row: 1; justify-self: end; align-self: start; height: auto; }
  .price-range-field { grid-column: 2; }
  .type-field { grid-row: 1; }
  .filter-result { display: none; }
  .apply-layout { grid-template-columns: minmax(0, 1.25fr) minmax(300px, .9fr); }
}
@media (max-width: 760px) {
  .apply-page { gap: 16px; }
  .flow-heading { display: block; }
  .flow-heading > p { margin-top: 5px; text-align: left; }
  .flow-steps { grid-template-columns: 1fr; gap: 0; margin-top: 15px; }
  .flow-steps li, .flow-steps li:first-child, .flow-steps li:last-child { grid-template-columns: auto 1fr; grid-template-rows: auto; gap: 10px; padding: 0 0 15px; }
  .flow-steps li:not(:last-child)::after { top: 25px; right: auto; bottom: 0; left: 12px; width: 1px; height: auto; }
  .flow-steps strong, .flow-steps p { max-width: none; }
  .filter-controls { grid-template-columns: minmax(0, 1fr); gap: 13px; }
  .type-field, .price-range-field { grid-column: auto; grid-row: auto; }
  .apply-layout { grid-template-columns: minmax(0, 1fr); }
  .application-panel { position: static; }
}
@media (max-width: 520px) {
  .filter-panel { padding: 14px; }
  .filter-heading { align-items: flex-start; }
  .apply-map-section { padding: 12px; }
  .section-title-row { align-items: flex-start; flex-direction: column; }
  .application-panel { padding: 16px; }
  .goods-options { gap: 5px; }
  .goods-chip { min-height: 30px; font-size: .67rem; }
  .confirmation-actions { flex-direction: column-reverse; }
  .confirmation-actions .btn { width: 100%; }
}
</style>
