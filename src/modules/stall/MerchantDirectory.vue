<script setup>
import { computed, ref } from 'vue'
import { db } from '@/services/store'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'
import { toast } from '@/composables/useToast'
import { themePreset } from '@/composables/useTheme'

const query = ref('')
const statusFilter = ref('SEMUA')
const view = ref('list')
const selectedId = ref(db.registrasi.find(item => item.role === 'PEDAGANG')?.id || null)
const selectedStallId = ref(null)
const detailOpen = ref(false)
const editingStallId = ref(null)
const releaseTarget = ref(null)
const editModalOpen = ref(false)
const savingPosition = ref(false)
const mappingTarget = ref(null)
const mappingSubmitting = ref(false)
const releaseSubmitting = ref(false)

const normalized = value => String(value || '').trim().toLocaleLowerCase('id')
const registeredMerchants = computed(() => db.registrasi.filter(item => item.role === 'PEDAGANG'))
const ownershipFor = stall => db.milik.find(item => item.kode === stall.kode)
const registeredMerchantFor = name => registeredMerchants.value.find(merchant => {
  const merchantName = normalized(merchant.nama)
  const value = normalized(name)
  if (!value) return false
  return value === merchantName || value.includes(merchantName) || merchantName.includes(value)
})
const ownerFor = stall => {
  const record = ownershipFor(stall)
  if (record?.pemilik) return record.pemilik
  if (stall.pemilik) return stall.pemilik
  if (stall.status !== 'BOOKED' && !record) return ''
  return registeredMerchantFor(record?.nama || stall.nama)?.nama || ''
}
const merchants = registeredMerchants
const canonicalStall = stall => {
  const record = ownershipFor(stall)
  const owner = ownerFor(stall)
  const merchantName = record?.nama || stall.nama || owner
  return {
    ...stall,
    ...(stall.status === 'BOOKED'
      ? { nama: merchantName || 'Pedagang belum terdata', pemilik: owner || merchantName, barang: record?.barang || stall.barang || [] }
      : {}),
    ...(record && owner ? { status: 'BOOKED', nama: record.nama, pemilik: owner, barang: record.barang || stall.barang || [] } : {})
  }
}
const assignedStalls = merchant => db.milik.filter(item => {
  const owner = item.pemilik || merchants.value.find(candidate => normalized(item.nama).includes(normalized(candidate.nama)))?.nama
  return normalized(owner) === normalized(merchant?.nama)
})
const merchantStalls = merchant => db.lapak.filter(stall => normalized(ownerFor(stall)) === normalized(merchant?.nama))
const isAvailableForMapping = stall => stall.status === 'AVAILABLE' && !ownershipFor(stall) && !stall.pemilik && !stall.claimed
const filteredMerchants = computed(() => {
  const term = query.value.trim().toLocaleLowerCase('id')
  return merchants.value.filter(merchant => {
    const text = [merchant.nama, merchant.nik, merchant.alamat, merchant.wa].join(' ').toLocaleLowerCase('id')
    return (statusFilter.value === 'SEMUA' || merchant.status === statusFilter.value) && (!term || text.includes(term))
  })
})
const selectedMerchant = computed(() => merchants.value.find(item => item.id === selectedId.value) || filteredMerchants.value[0] || null)
const selectedAssignments = computed(() => {
  const merchant = selectedMerchant.value
  if (!merchant) return []
  const mappedCodes = new Set([...assignedStalls(merchant).map(item => item.kode), ...merchantStalls(merchant).map(item => item.kode)])
  return db.lapak.filter(stall => mappedCodes.has(stall.kode)).map(canonicalStall)
})
const availableStalls = computed(() => db.lapak.filter(isAvailableForMapping).map(canonicalStall))
const mapStalls = computed(() => db.lapak.map(stall => ({ ...canonicalStall(stall), isOwned: selectedAssignments.value.some(item => item.id === stall.id) })))
const selectedMapStall = computed(() => mapStalls.value.find(stall => stall.id === selectedStallId.value) || null)
const approvedCount = computed(() => merchants.value.filter(item => item.status === 'APPROVED').length)
const mappedCount = computed(() => merchants.value.filter(item => selectedAssignmentsFor(item).length).length)
const selectedAssignmentsFor = merchant => {
  const mappedCodes = new Set([...assignedStalls(merchant).map(item => item.kode), ...merchantStalls(merchant).map(item => item.kode)])
  return db.lapak.filter(stall => mappedCodes.has(stall.kode)).map(canonicalStall)
}
const statusLabel = status => ({ APPROVED: 'Terverifikasi', ACTIVE: 'Pedagang aktif', PENDING: 'Menunggu verifikasi', KOREKSI: 'Perlu koreksi' })[status] || status
const formatDate = value => value ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum tercatat'
const chooseMerchant = merchant => { selectedId.value = merchant.id; selectedStallId.value = null }
const startEditStall = stall => {
  editingStallId.value = stall.id
  selectedStallId.value = null
  editModalOpen.value = true
}
const selectOwnedStall = stall => {
  selectedStallId.value = stall.id
  if (!editingStallId.value) toast(`Lapak ${stall.kode} dipilih pada peta.`)
}
const selectMapStall = stall => {
  if (savingPosition.value || mappingSubmitting.value) return
  selectedStallId.value = stall.id
  if (isAvailableForMapping(stall)) return
  if (!selectedAssignments.value.some(item => item.id === stall.id)) toast('Lapak ini belum tersedia untuk dipetakan.', 'err')
}
const clearOwnership = stall => {
  for (let index = db.milik.length - 1; index >= 0; index -= 1) {
    if (db.milik[index].kode === stall.kode) db.milik.splice(index, 1)
  }
  const rawStall = db.lapak.find(item => item.kode === stall.kode)
  if (rawStall) {
    rawStall.status = 'AVAILABLE'
    rawStall.nama = ''
    rawStall.pemilik = ''
    rawStall.barang = []
    rawStall.claimed = false
  }
}
const assignStall = () => {
  const merchant = selectedMerchant.value
  const selectedStall = selectedMapStall.value
  const stall = selectedStall && db.lapak.find(item => item.id === selectedStall.id)
  const isMoving = Boolean(editingStallId.value)
  if (!merchant || !stall) return
  if (merchant.status !== 'APPROVED') return toast('Pedagang harus terverifikasi sebelum dipetakan.', 'err')
  if (!isAvailableForMapping(stall)) return toast('Pilih lapak berstatus tersedia.', 'err')
  if (editingStallId.value) {
    const previous = db.lapak.find(item => item.id === editingStallId.value)
    if (previous) clearOwnership(previous)
  }
  stall.status = 'BOOKED'
  stall.nama = merchant.nama
  stall.pemilik = merchant.nama
  stall.barang = [...(merchant.barang || [])]
  db.milik.push({ id: Date.now(), kode: stall.kode, nama: merchant.nama, barang: [...(merchant.barang || [])], mulai: new Date().toISOString().slice(0, 10), akhir: '', pemilik: merchant.nama })
  selectedStallId.value = null
  editingStallId.value = null
  toast(`${merchant.nama} berhasil ${isMoving ? 'dipindahkan ke' : 'dipetakan ke'} lapak ${stall.kode}.`)
}
const requestAssignStall = () => {
  const merchant = selectedMerchant.value
  const selectedStall = selectedMapStall.value
  const stall = selectedStall && db.lapak.find(item => item.id === selectedStall.id)
  if (!merchant || !stall) return
  if (merchant.status !== 'APPROVED') return toast('Pedagang harus terverifikasi sebelum dipetakan.', 'err')
  if (!isAvailableForMapping(stall)) return toast('Pilih lapak berstatus tersedia.', 'err')
  mappingTarget.value = { merchant, stallId: stall.id, kode: stall.kode, lokasi: stall.lokasi }
}
const closeMappingConfirmation = () => {
  if (!mappingSubmitting.value) mappingTarget.value = null
}
const confirmAssignStall = async () => {
  if (!mappingTarget.value || mappingSubmitting.value) return
  const target = mappingTarget.value
  mappingSubmitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  const stall = db.lapak.find(item => item.id === target.stallId)
  if (target.merchant.status !== 'APPROVED' || !stall || !isAvailableForMapping(stall)) {
    mappingSubmitting.value = false
    mappingTarget.value = null
    return toast('Pemetaan tidak dapat dilanjutkan. Periksa kembali status pedagang dan lapak.', 'err')
  }
  stall.status = 'BOOKED'
  stall.nama = target.merchant.nama
  stall.pemilik = target.merchant.nama
  stall.barang = [...(target.merchant.barang || [])]
  db.milik.push({ id: Date.now(), kode: stall.kode, nama: target.merchant.nama, barang: [...(target.merchant.barang || [])], mulai: new Date().toISOString().slice(0, 10), akhir: '', pemilik: target.merchant.nama })
  selectedStallId.value = null
  mappingTarget.value = null
  mappingSubmitting.value = false
  toast(`${target.merchant.nama} berhasil dipetakan ke lapak ${stall.kode}.`)
}
const closeEditModal = () => {
  if (savingPosition.value) return
  editModalOpen.value = false
  editingStallId.value = null
  selectedStallId.value = null
}
const submitNewPosition = async () => {
  if (savingPosition.value) return
  if (!selectedStallId.value) return toast('Pilih lapak tersedia pada peta terlebih dahulu.', 'err')
  savingPosition.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  assignStall()
  savingPosition.value = false
  editModalOpen.value = false
}
const closeRelease = () => {
  if (!releaseSubmitting.value) releaseTarget.value = null
}
const confirmRelease = async () => {
  if (!releaseTarget.value || releaseSubmitting.value) return
  const target = releaseTarget.value
  releaseSubmitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  clearOwnership(target)
  releaseSubmitting.value = false
  releaseTarget.value = null
  toast(`Lapak ${target.kode} kembali tersedia untuk disewa.`)
}
const openDetails = merchant => { selectedId.value = merchant.id; detailOpen.value = true }
</script>

<template>
  <main class="merchant-directory">
    <header class="directory-heading">
      <div><p class="directory-eyebrow"><span></span> OPERASIONAL PASAR</p><h1>Pedagang &amp; lapak</h1><p>Kelola identitas pedagang, periksa dokumen, dan pastikan setiap usaha memiliki lokasi lapak yang jelas.</p></div>
      <div class="directory-metrics"><span><strong>{{ merchants.length }}</strong>pedagang</span><i></i><span><strong>{{ approvedCount }}</strong>terverifikasi</span><i></i><span><strong>{{ mappedCount }}</strong>terpetakan</span></div>
    </header>

    <section class="directory-workspace" aria-label="Direktori pedagang dan pemetaan lapak">
      <aside class="merchant-rail">
        <header class="rail-header"><div><h2>Daftar pedagang</h2><p>{{ filteredMerchants.length }} hasil ditemukan</p></div><span class="rail-count">{{ merchants.length }}</span></header>
        <div class="rail-tools">
          <label class="merchant-search"><span aria-hidden="true">⌕</span><input v-model="query" type="search" placeholder="Cari nama, NIK, alamat..." aria-label="Cari pedagang"></label>
          <select v-model="statusFilter" aria-label="Filter status pedagang"><option value="SEMUA">Semua status</option><option value="APPROVED">Terverifikasi</option><option value="PENDING">Menunggu verifikasi</option></select>
        </div>
        <div class="merchant-list">
          <button v-for="merchant in filteredMerchants" :key="merchant.id" type="button" class="merchant-row" :class="{ active: selectedMerchant?.id === merchant.id }" @click="chooseMerchant(merchant)">
            <span class="merchant-avatar">{{ merchant.nama.charAt(0) }}</span><span class="merchant-row-copy"><strong>{{ merchant.nama }}</strong><small>{{ merchant.wa || 'WhatsApp belum tercatat' }}</small><span :class="['status-chip', merchant.status.toLowerCase()]"><i></i>{{ statusLabel(merchant.status) }}</span></span><span class="merchant-row-stalls">{{ selectedAssignmentsFor(merchant).length }}<small>lapak</small></span>
          </button>
          <div v-if="!filteredMerchants.length" class="directory-empty"><strong>Pedagang tidak ditemukan</strong><span>Ubah kata kunci atau filter status.</span></div>
        </div>
      </aside>

      <section v-if="selectedMerchant" class="merchant-detail">
        <header class="detail-heading"><div class="detail-person"><span class="detail-avatar">{{ selectedMerchant.nama.charAt(0) }}</span><div><p class="detail-kicker">PROFIL PEDAGANG</p><h2>{{ selectedMerchant.nama }}</h2><span>{{ selectedMerchant.status === 'APPROVED' ? 'Akun terverifikasi' : statusLabel(selectedMerchant.status) }} · Bergabung {{ formatDate(selectedMerchant.diajukanPada) }}</span></div></div><div class="detail-actions"><button type="button" class="outline-button" @click="detailOpen = true">Lihat profil lengkap <span>↗</span></button><button type="button" class="view-toggle-button" :class="{ active: view === 'map' }" @click="view = view === 'map' ? 'list' : 'map'">{{ view === 'map' ? 'Daftar' : 'Peta' }}</button></div></header>
        <div class="detail-summary"><div><span>Nomor identitas</span><strong>{{ selectedMerchant.nik || 'Belum tercatat' }}</strong></div><div><span>WhatsApp</span><strong>{{ selectedMerchant.wa || 'Belum tercatat' }}</strong></div><div><span>Lapak terhubung</span><strong>{{ selectedAssignments.length }} lokasi</strong></div><div><span>Pengajuan</span><strong>{{ selectedMerchant.status === 'APPROVED' ? 'Disetujui' : statusLabel(selectedMerchant.status) }}</strong></div></div>

        <section class="mapping-section" aria-labelledby="mapping-heading">
          <header class="section-header"><div><p class="section-kicker">PEMETAAN LOKASI USAHA</p><h3 id="mapping-heading">Posisi lapak {{ selectedMerchant.nama }}</h3><p>Klik kartu lapak terhubung untuk menyorot posisinya di peta.</p></div><div v-if="selectedMapStall" class="selection-note"><strong>{{ selectedMapStall.kode }}</strong><span>{{ selectedMapStall.status === 'BOOKED' ? `Disewa oleh ${selectedMapStall.nama}` : selectedMapStall.status === 'AVAILABLE' ? 'Siap dipetakan' : 'Tidak tersedia' }}</span></div></header>
          <div class="mapping-layout" :class="{ 'map-first': view === 'map' }">
            <div class="mapping-list"><div v-if="selectedAssignments.length" class="assigned-block"><span class="block-label">Lapak terhubung</span><button v-for="stall in selectedAssignments" :key="stall.id" type="button" class="assigned-stall" :class="{ selected: selectedStallId === stall.id }" @click="selectOwnedStall(stall)"><span class="stall-code">{{ stall.kode }}</span><span class="assigned-copy"><strong>{{ stall.nama || selectedMerchant.nama }}</strong><small>{{ stall.lokasi }} · {{ stall.tipe }}</small></span><span class="assigned-actions"><em>Terpetakan</em><span role="presentation" @click.stop="startEditStall(stall)">Ubah posisi</span><span role="presentation" class="release-button" @click.stop="releaseTarget = stall">Lepaskan</span></span></button></div><div v-else class="directory-empty assigned-empty"><strong>Belum ada lapak terhubung</strong><span>Pilih posisi lapak melalui peta.</span></div></div>
            <div class="map-wrap"><StallMap :stalls="mapStalls" :selected="selectedMapStall" :dark-theme="themePreset === 'emerald-dark'" legend-mode="owned" @select="selectMapStall" /><button type="button" class="assign-button" :disabled="!selectedMapStall || !isAvailableForMapping(selectedMapStall)" @click="requestAssignStall">Petakan ke lapak terpilih <span>→</span></button></div>
          </div>
        </section>
      </section>
      <div v-else class="directory-empty main-empty"><strong>Pilih pedagang untuk mulai</strong><span>Detail profil dan pemetaan lapak akan tampil di sini.</span></div>
    </section>

    <Modal :open="detailOpen && !!selectedMerchant" title="Profil lengkap pedagang" @close="detailOpen = false">
      <div v-if="selectedMerchant" class="profile-modal">
        <div class="modal-profile-head"><span class="detail-avatar">{{ selectedMerchant.nama.charAt(0) }}</span><div><h3>{{ selectedMerchant.nama }}</h3><span :class="['status-chip', selectedMerchant.status.toLowerCase()]"><i></i>{{ statusLabel(selectedMerchant.status) }}</span></div></div>
        <dl class="profile-facts"><div><dt>NIK</dt><dd>{{ selectedMerchant.nik || 'Belum tercatat' }}</dd></div><div><dt>WhatsApp</dt><dd>{{ selectedMerchant.wa || 'Belum tercatat' }}</dd></div><div><dt>Alamat</dt><dd>{{ selectedMerchant.alamat || 'Belum tercatat' }}</dd></div><div><dt>Diajukan pada</dt><dd>{{ formatDate(selectedMerchant.diajukanPada) }}</dd></div></dl>
        <section class="document-panel"><header><div><h4>Dokumen registrasi</h4><p>File yang diunggah pedagang saat pendaftaran.</p></div><span>{{ selectedMerchant.fotoKtp || selectedMerchant.dokumenPendukung ? 'Tersedia' : 'Belum lengkap' }}</span></header><div class="document-grid"><a v-if="selectedMerchant.fotoKtp" :href="selectedMerchant.fotoKtp" target="_blank" rel="noopener noreferrer" class="document-card"><strong>Foto KTP</strong><small>Buka dokumen ↗</small><img :src="selectedMerchant.fotoKtp" alt="Pratinjau foto KTP"></a><div v-else class="document-card missing"><strong>Foto KTP</strong><small>Belum diunggah</small></div><div class="document-card" :class="{ missing: !selectedMerchant.dokumenPendukung }"><strong>Dokumen pendukung</strong><small>{{ selectedMerchant.dokumenPendukung || 'Belum diunggah' }}</small></div></div></section>
      </div>
    </Modal>
    <Modal :open="editModalOpen && !!selectedMerchant" title="Pindahkan posisi lapak" @close="closeEditModal">
      <div v-if="selectedMerchant" class="position-modal">
        <div class="position-current"><span class="block-label">LAPAK SAAT INI</span><strong>{{ db.lapak.find(stall => stall.id === editingStallId)?.kode }}</strong><span>{{ db.lapak.find(stall => stall.id === editingStallId)?.lokasi }}</span></div>
        <p class="position-instruction">Pilih marker berwarna hijau muda pada peta untuk menjadi posisi baru {{ selectedMerchant.nama }}. Lapak yang sedang disewa atau tidak dibuka tidak dapat dipilih.</p>
        <StallMap :stalls="mapStalls" :selected="selectedMapStall" :dark-theme="themePreset === 'emerald-dark'" legend-mode="owned" @select="selectMapStall" />
        <div v-if="selectedMapStall" class="position-selection"><span>Posisi baru dipilih</span><strong>{{ selectedMapStall.kode }}</strong><small>{{ selectedMapStall.lokasi }}</small></div>
        <div v-if="savingPosition" class="mapping-progress" role="status" aria-label="Sedang menyimpan perubahan posisi"><span></span></div>
        <p v-if="savingPosition" class="mapping-progress-label">Menyimpan perubahan posisi lapak…</p>
        <div class="modal-actions"><button type="button" class="outline-button" :disabled="savingPosition" @click="closeEditModal">Batal</button><button type="button" class="assign-button modal-submit" :disabled="savingPosition || !selectedMapStall || !isAvailableForMapping(selectedMapStall)" :aria-busy="savingPosition" @click="submitNewPosition"><span>{{ savingPosition ? 'Menyimpan…' : 'Submit posisi baru' }}</span><span v-if="savingPosition" class="mapping-spinner" aria-hidden="true"></span><span v-else>→</span></button></div>
      </div>
    </Modal>
    <Modal :open="!!mappingTarget" title="Konfirmasi pemetaan lapak" @close="closeMappingConfirmation">
      <section v-if="mappingTarget" class="mapping-confirmation">
        <div class="mapping-confirmation-heading"><span class="mapping-confirmation-icon" aria-hidden="true">⌖</span><div><h3>Petakan lapak ini?</h3><p>Pastikan pedagang dan lokasi lapak sudah sesuai sebelum disimpan.</p></div></div>
        <div class="mapping-confirmation-summary"><span>Pedagang</span><strong>{{ mappingTarget.merchant.nama }}</strong><span>Lapak terpilih</span><strong>{{ mappingTarget.kode }}<small>{{ mappingTarget.lokasi }}</small></strong></div>
        <div v-if="mappingSubmitting" class="mapping-confirm-progress" role="status" aria-label="Sedang memetakan lapak"><span></span></div>
        <p v-if="mappingSubmitting" class="mapping-confirm-progress-label">Menyimpan pemetaan lapak…</p>
        <footer class="mapping-confirm-actions"><button class="outline-button" type="button" :disabled="mappingSubmitting" @click="closeMappingConfirmation">Periksa lagi</button><button class="assign-button" type="button" :disabled="mappingSubmitting" :aria-busy="mappingSubmitting" @click="confirmAssignStall"><span>{{ mappingSubmitting ? 'Memproses…' : 'Ya, petakan' }}</span><span v-if="mappingSubmitting" class="mapping-confirm-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">✓</span></button></footer>
      </section>
    </Modal>
    <Modal :open="!!releaseTarget" title="Lepaskan kepemilikan lapak" @close="closeRelease">
      <div v-if="releaseTarget" class="release-modal"><p>Lapak <strong>{{ releaseTarget.kode }}</strong> akan dilepaskan dari <strong>{{ selectedMerchant?.nama }}</strong> dan kembali berstatus tersedia untuk disewa.</p><div v-if="releaseSubmitting" class="release-progress" role="status" aria-label="Sedang melepaskan kepemilikan lapak"><span></span></div><p v-if="releaseSubmitting" class="release-progress-label">Memperbarui status lapak…</p><div class="modal-actions"><button type="button" class="outline-button" :disabled="releaseSubmitting" @click="closeRelease">Batal</button><button type="button" class="release-confirm-button" :disabled="releaseSubmitting" :aria-busy="releaseSubmitting" @click="confirmRelease"><span>{{ releaseSubmitting ? 'Memproses…' : 'Lepaskan kepemilikan' }}</span><span v-if="releaseSubmitting" class="release-spinner" aria-hidden="true"></span></button></div></div>
    </Modal>
  </main>
</template>

<style scoped>
.merchant-directory { --ink:#28392d; --muted:#7d8a7e; --line:#e1e9df; --green:#4c7653; --soft:#f5f8f3; display:grid; gap:18px; width:100%; max-width:1420px; margin:0 auto; color:var(--ink); }
.directory-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; }.directory-eyebrow,.section-kicker,.detail-kicker { display:flex; align-items:center; gap:7px; margin:0 0 7px; color:#6f856f; font-size:9px; font-weight:800; letter-spacing:.12em; }.directory-eyebrow span { width:7px; height:7px; border-radius:50%; background:#6b956b; }.directory-heading h1 { font-size:clamp(25px,3vw,35px); letter-spacing:-.045em; }.directory-heading p:last-child { max-width:630px; margin-top:6px; color:var(--muted); font-size:12px; line-height:1.45; }.directory-metrics { display:flex; align-items:center; gap:13px; border:1px solid var(--line); border-radius:9px; padding:10px 13px; background:#fff; }.directory-metrics span { display:grid; gap:2px; color:#849185; font-size:9px; }.directory-metrics strong { color:#3e5b42; font-size:17px; }.directory-metrics i { width:1px; height:26px; background:#e8eee6; }
.directory-workspace { display:grid; grid-template-columns:320px minmax(0,1fr); min-height:700px; overflow:hidden; border:1px solid var(--line); border-radius:12px; background:#fff; }.merchant-rail { display:grid; grid-template-rows:auto auto minmax(0,1fr); min-height:0; border-right:1px solid var(--line); background:#fafcf9; }.rail-header,.section-header { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; }.rail-header { padding:16px 15px 11px; }.rail-header h2 { font-size:15px; letter-spacing:-.025em; }.rail-header p { margin-top:3px; color:var(--muted); font-size:9px; }.rail-count { border-radius:99px; padding:4px 7px; color:#557459; background:#eaf3e8; font-size:9px; font-weight:750; }.rail-tools { display:grid; gap:7px; padding:0 12px 12px; border-bottom:1px solid #e8eee6; }.merchant-search { display:flex; align-items:center; gap:7px; min-height:34px; border:1px solid #dfe7dd; border-radius:6px; padding:0 8px; background:#fff; color:#879388; }.merchant-search span { font-size:18px; }.merchant-search input { width:100%; border:0; outline:0; background:transparent; color:#405343; font-size:10px; }.rail-tools select { min-height:31px; border:1px solid #dfe7dd; border-radius:6px; padding:0 8px; color:#546557; background:#fff; font-size:9px; }
.merchant-list { overflow:auto; padding:6px; }.merchant-row { display:flex; width:100%; align-items:center; gap:9px; border:1px solid transparent; border-radius:8px; padding:9px 8px; background:transparent; text-align:left; cursor:pointer; }.merchant-row:hover { background:#f0f5ef; }.merchant-row.active { border-color:#d6e5d4; background:#edf5eb; }.merchant-avatar,.detail-avatar { display:grid; flex:none; place-items:center; border-radius:10px; color:#4f7956; background:#e3f0e2; font-weight:800; }.merchant-avatar { width:32px; height:32px; font-size:12px; }.merchant-row-copy { display:grid; min-width:0; flex:1; gap:3px; }.merchant-row-copy strong { overflow:hidden; color:#3b4e3e; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }.merchant-row-copy small { overflow:hidden; color:#8a958b; font-size:8px; text-overflow:ellipsis; white-space:nowrap; }.merchant-row-stalls { display:grid; justify-items:end; color:#4c7653; font-size:12px; font-weight:750; }.merchant-row-stalls small { color:#89958a; font-size:7px; font-weight:500; }.status-chip { display:inline-flex; align-items:center; gap:4px; width:max-content; color:#4d7653; font-size:7px; font-weight:700; }.status-chip i { width:5px; height:5px; border-radius:50%; background:currentColor; }.status-chip.pending { color:#a1722c; }.directory-empty { display:grid; justify-items:center; gap:5px; padding:35px 15px; color:#879287; text-align:center; }.directory-empty strong { color:#4a5d4c; font-size:11px; }.directory-empty span { font-size:9px; }.main-empty { grid-column:2; align-content:center; min-height:400px; }
.merchant-detail { min-width:0; padding:20px; }.detail-heading { display:flex; align-items:center; justify-content:space-between; gap:15px; padding-bottom:17px; border-bottom:1px solid #e8eee6; }.detail-person { display:flex; align-items:center; gap:11px; min-width:0; }.detail-avatar { width:44px; height:44px; font-size:16px; }.detail-person > div { display:grid; gap:3px; min-width:0; }.detail-kicker { margin:0; font-size:8px; }.detail-person h2 { overflow:hidden; font-size:20px; letter-spacing:-.04em; text-overflow:ellipsis; white-space:nowrap; }.detail-person span:last-child { color:#879287; font-size:9px; }.detail-actions { display:flex; align-items:center; gap:7px; }.outline-button,.view-toggle-button { min-height:31px; border:1px solid #dce7da; border-radius:6px; padding:6px 9px; color:#527657; background:#fff; font-size:8px; font-weight:700; }.outline-button:hover,.view-toggle-button:hover,.view-toggle-button.active { background:#f0f6ee; }.detail-summary { display:grid; grid-template-columns:repeat(4,1fr); gap:0; margin:16px 0 20px; border:1px solid var(--line); border-radius:8px; background:#fbfcfa; }.detail-summary div { display:grid; gap:4px; padding:11px 12px; border-right:1px solid var(--line); }.detail-summary div:last-child { border-right:0; }.detail-summary span { color:#879287; font-size:8px; }.detail-summary strong { color:#4a5e4d; font-size:10px; overflow-wrap:anywhere; }
.section-header { margin-bottom:13px; }.section-header h3 { font-size:15px; letter-spacing:-.025em; }.section-header > div > p:last-child { margin-top:4px; color:#879287; font-size:9px; }.selection-note { display:grid; gap:3px; border-radius:7px; padding:7px 9px; color:#5b7c5e; background:#edf5eb; text-align:right; }.selection-note strong { font-size:11px; }.selection-note span { font-size:8px; }.mapping-layout { display:grid; grid-template-columns:minmax(230px,.78fr) minmax(0,1.22fr); gap:13px; }.mapping-layout.map-first { grid-template-columns:minmax(0,1.22fr) minmax(230px,.78fr); }.mapping-layout.map-first .map-wrap { grid-column:1; grid-row:1; }.mapping-layout.map-first .mapping-list { grid-column:2; grid-row:1; }.mapping-list { display:grid; align-content:start; gap:12px; }.block-label { display:block; margin-bottom:6px; color:#859187; font-size:8px; font-weight:750; letter-spacing:.08em; }.edit-step { display:grid; gap:3px; border:1px solid #e8d8ae; border-radius:7px; padding:9px; color:#866b38; background:#fffaf0; font-size:8px; line-height:1.4; }.edit-step strong { font-size:9px; }.assigned-stall,.available-stall { display:flex; width:100%; align-items:center; gap:8px; border:1px solid #e1e9df; border-radius:7px; padding:9px; background:#fff; text-align:left; }.assigned-stall { cursor:pointer; font:inherit; }.assigned-stall + .assigned-stall,.available-stall + .available-stall { margin-top:6px; }.stall-code { display:grid; width:34px; height:34px; flex:none; place-items:center; border-radius:7px; color:#476d4d; background:#e5f1e3; font-size:9px; font-weight:800; }.assigned-stall > .assigned-copy,.available-stall span:nth-child(2) { display:grid; min-width:0; flex:1; gap:3px; }.assigned-stall strong,.available-stall strong { color:#4b5e4d; font-size:9px; }.assigned-stall small,.available-stall small { color:#8a958b; font-size:8px; }.assigned-stall em { color:#5a855f; font-size:7px; font-style:normal; }.assigned-stall:hover,.assigned-stall.selected { border-color:#74a578; background:#edf7eb; }.assigned-actions { display:grid; flex:none; justify-items:end; gap:4px; }.assigned-actions span { border:0; padding:0; color:#527657; background:transparent; font-size:7px; font-weight:700; cursor:pointer; }.assigned-actions .release-button { color:#a4674e; }.available-stall { cursor:pointer; }.available-stall:hover,.available-stall.selected { border-color:#a9c5a6; background:#f1f7ef; }.available-stall i { color:#5b845e; font-size:15px; font-style:normal; }.no-stall { color:#9a8b64; font-size:9px; }.assigned-empty { padding:18px 10px; border:1px dashed #dfe8de; border-radius:7px; }.map-wrap { min-width:0; }.edit-hint { margin:8px 0 0; color:#8b6c37; font-size:8px; line-height:1.4; }.assign-button { display:flex; width:100%; min-height:35px; align-items:center; justify-content:space-between; margin-top:9px; border:1px solid #47734f; border-radius:6px; padding:7px 10px; color:#fff; background:#47734f; font-size:9px; font-weight:750; }.assign-button:hover:not(:disabled) { background:#345f3d; }.assign-button:disabled { cursor:not-allowed; opacity:.45; }
.release-modal { display:grid; gap:18px; }.release-modal p { color:#59695b; font-size:11px; line-height:1.55; }.modal-actions { display:flex; justify-content:flex-end; gap:8px; }.release-confirm-button { min-height:31px; border:1px solid #a4674e; border-radius:6px; padding:6px 10px; color:#fff; background:#a4674e; font-size:8px; font-weight:700; }
.release-modal .modal-actions button:disabled { opacity:.65; cursor:wait; }
.release-progress { height:4px; overflow:hidden; border-radius:999px; background:#f2e8e4; }
.release-progress > span { display:block; width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#a4674e,#cf9278); transform:scaleX(0); transform-origin:left; animation:release-submit-progress 1.1s ease-out forwards; }
.release-progress-label { margin:0; color:#93644f !important; font-size:9px !important; font-weight:700; }
.release-spinner { display:inline-block; width:12px; height:12px; margin-left:5px; border:2px solid rgb(255 255 255 / 45%); border-top-color:#fff; border-radius:50%; vertical-align:middle; animation:release-submit-spin .65s linear infinite; }
@keyframes release-submit-progress { to { transform:scaleX(1); } }
@keyframes release-submit-spin { to { transform:rotate(360deg); } }
.mapping-confirmation { display:grid; gap:15px; }
.mapping-confirmation-heading { display:flex; align-items:flex-start; gap:10px; }
.mapping-confirmation-icon { display:grid; width:36px; height:36px; flex:none; place-items:center; border:1px solid #dce8da; border-radius:10px; color:#527657; background:#f0f6ee; font-size:18px; }
.mapping-confirmation-heading h3 { color:#364a39; font-size:14px; }
.mapping-confirmation-heading p { margin-top:4px; color:#718071; font-size:10px; line-height:1.5; }
.mapping-confirmation-summary { display:grid; grid-template-columns:1fr 1.4fr; gap:6px 10px; border:1px solid #e1e9df; border-radius:8px; padding:11px 12px; background:#f8faf7; }
.mapping-confirmation-summary > span { color:#849084; font-size:9px; }
.mapping-confirmation-summary > strong { display:grid; gap:2px; color:#405743; font-size:10px; }
.mapping-confirmation-summary small { color:#7e8b7f; font-size:8px; font-weight:400; }
.mapping-confirm-progress { height:4px; overflow:hidden; border-radius:999px; background:#e6eee4; }
.mapping-confirm-progress > span { display:block; width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#47734f,#8aaa75); transform:scaleX(0); transform-origin:left; animation:mapping-confirm-progress 1.1s ease-out forwards; }
.mapping-confirm-progress-label { color:#527657; font-size:9px; font-weight:700; }
.mapping-confirm-actions { display:flex; justify-content:flex-end; gap:8px; }
.mapping-confirm-actions button { min-height:34px; padding:6px 10px; border-radius:7px; font-size:9px; font-weight:700; }
.mapping-confirm-actions button:disabled { opacity:.65; cursor:wait; }
.mapping-confirm-actions .assign-button { width:auto; min-width:110px; margin:0; }
.mapping-confirm-actions .outline-button { border:1px solid #dce7da; color:#527657; background:#fff; }
.mapping-confirm-spinner { display:inline-block; width:12px; height:12px; border:2px solid rgb(255 255 255 / 45%); border-top-color:#fff; border-radius:50%; vertical-align:middle; animation:mapping-confirm-spin .65s linear infinite; }
@keyframes mapping-confirm-progress { to { transform:scaleX(1); } }
@keyframes mapping-confirm-spin { to { transform:rotate(360deg); } }
.position-modal { display:grid; gap:12px; }.position-current { display:grid; gap:3px; border:1px solid #dfe9dd; border-radius:7px; padding:10px; background:#f6faf5; }.position-current .block-label { margin:0; }.position-current strong { color:#416647; font-size:14px; }.position-current span:last-child { color:#89958b; font-size:9px; }.position-instruction { color:#59695b; font-size:10px; line-height:1.5; }.position-selection { display:grid; grid-template-columns:auto auto 1fr; align-items:center; gap:7px; border:1px solid #a9c5a6; border-radius:7px; padding:8px 10px; color:#527657; background:#edf7eb; }.position-selection span { font-size:8px; }.position-selection strong { font-size:11px; }.position-selection small { color:#718473; font-size:8px; }.modal-submit { width:auto; min-width:150px; margin:0; }
.mapping-progress { height:4px; overflow:hidden; border-radius:999px; background:#e6eee4; }
.mapping-progress > span { display:block; width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#47734f,#8aaa75); transform:scaleX(0); transform-origin:left; animation:mapping-save-progress 1.1s ease-out forwards; }
.mapping-progress-label { margin:0; color:#527657; font-size:9px; font-weight:700; }
.mapping-spinner { display:inline-block; width:12px; height:12px; border:2px solid rgb(255 255 255 / 45%); border-top-color:#fff; border-radius:50%; vertical-align:middle; animation:mapping-save-spin .65s linear infinite; }
.modal-actions button:disabled { opacity:.65; cursor:wait; }
@keyframes mapping-save-progress { to { transform:scaleX(1); } }
@keyframes mapping-save-spin { to { transform:rotate(360deg); } }
.profile-modal { display:grid; gap:15px; }.modal-profile-head { display:flex; align-items:center; gap:10px; }.modal-profile-head h3 { color:#364a39; font-size:15px; }.profile-facts { display:grid; grid-template-columns:1fr 1fr; gap:10px; border-radius:8px; padding:12px; background:#f6f9f5; }.profile-facts div { display:grid; gap:4px; }.profile-facts dt { color:#859187; font-size:8px; }.profile-facts dd { color:#4a5c4c; font-size:9px; overflow-wrap:anywhere; }.document-panel { display:grid; gap:9px; }.document-panel header { display:flex; justify-content:space-between; gap:10px; }.document-panel h4 { color:#405443; font-size:11px; }.document-panel p { margin-top:3px; color:#89958a; font-size:8px; }.document-panel header > span { color:#5c805f; font-size:8px; font-weight:700; }.document-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; }.document-card { display:grid; gap:4px; overflow:hidden; border:1px solid #dfe8de; border-radius:7px; padding:9px; color:#4e7453; background:#fff; text-decoration:none; }.document-card strong { font-size:9px; }.document-card small { color:#849085; font-size:8px; }.document-card img { width:100%; max-height:130px; margin-top:4px; border-radius:5px; object-fit:cover; }.document-card.missing { border-style:dashed; color:#9a8a62; background:#fffaf0; }
@media (max-width:980px) { .directory-workspace { grid-template-columns:280px minmax(0,1fr); }.mapping-layout,.mapping-layout.map-first { grid-template-columns:1fr; }.mapping-layout.map-first .map-wrap,.mapping-layout.map-first .mapping-list { grid-column:auto; grid-row:auto; }.detail-summary { grid-template-columns:repeat(2,1fr); }.detail-summary div:nth-child(2) { border-right:0; }.detail-summary div:nth-child(-n+2) { border-bottom:1px solid var(--line); } }
@media (max-width:680px) { .directory-heading { align-items:flex-start; flex-direction:column; }.directory-metrics { width:100%; justify-content:space-between; }.directory-workspace { display:block; min-height:0; }.merchant-rail { min-height:350px; border-right:0; border-bottom:1px solid var(--line); }.merchant-detail { padding:14px; }.detail-heading { align-items:flex-start; flex-direction:column; }.detail-actions { width:100%; }.detail-actions button { flex:1; }.detail-summary { margin-top:13px; }.selected-price-heading h2 { font-size:1.05rem; }.document-grid,.profile-facts { grid-template-columns:1fr; } }
</style>
