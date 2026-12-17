<script setup>
import { reactive, ref, computed, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { db } from '@/services/store'
import { stalls } from '@/services/mock'
import { useAuth } from '@/composables/useAuth'
import { themePreset } from '@/composables/useTheme'
import { toast } from '@/composables/useToast'
import StallMap from '@/components/StallMap.vue'
import Modal from '@/components/Modal.vue'

const { user } = useAuth()
const router = useRouter()
const form = reactive({ description: '', category: '', customCategory: '', urgency: 'Sedang', location: '', locationDetail: '' })
const errors = reactive({})
const photos = ref([])
const photoInput = ref(null)
const selectedMapStall = ref(null)
const isDragging = ref(false)
const submitting = ref(false)
const confirmOpen = ref(false)
const successTicket = ref(null)
const copiedTicket = ref(false)
const maxPhotoSize = 5 * 1024 * 1024
const maxPhotos = 5
const draftStatus = ref('')
const draftStorageWarningShown = ref(false)
const categories = ['Saluran Air', 'Kelistrikan', 'Atap & Bangunan', 'Sanitasi', 'Lainnya']
const locations = ['Blok A', 'Blok B', 'Blok C', 'Area parkir', 'Toilet umum', 'Pintu utama', 'Lainnya']
const urgencyOptions = [
  { value: 'Rendah', label: 'Rendah', help: 'Gangguan kecil, layanan masih berjalan', icon: '○' },
  { value: 'Sedang', label: 'Sedang', help: 'Aktivitas terganggu, perlu segera ditangani', icon: '◉' },
  { value: 'Tinggi', label: 'Tinggi', help: 'Risiko keselamatan atau layanan terhenti', icon: '!' }
]
const reportCategory = computed(() => form.category === 'Lainnya' ? form.customCategory.trim() : form.category)
const locationLabel = computed(() => [form.location, form.locationDetail.trim()].filter(Boolean).join(' · '))
const characterCount = computed(() => form.description.length)
const photoPreviews = computed(() => photos.value.map(item => item.preview))
const draftKey = computed(() => `pasarkita-report-draft:${user.value?.id || user.value?.nik || 'guest'}`)
const mapStalls = computed(() => stalls.map(stall => ({ ...stall, status: selectedMapStall.value?.id === stall.id ? 'AVAILABLE' : stall.status })))

const setError = (key, message = '') => { errors[key] = message }
const chooseLocation = location => {
  form.location = location
  setError('location')
  setError('locationDetail')
  selectedMapStall.value = null
}
const chooseMapStall = stall => {
  selectedMapStall.value = stall
  form.location = stall.lokasi.split(',')[0]
  form.locationDetail = `Dekat lapak ${stall.kode}${stall.nama ? ` — ${stall.nama}` : ''}`
  setError('location')
}

const openPhotoPicker = () => photoInput.value?.click()
const readPhoto = file => {
  if (!file) return
  if (!file.type.startsWith('image/')) {
    setError('photo', 'Pilih file gambar seperti JPG, PNG, atau WEBP.')
    return
  }
  if (file.size > maxPhotoSize) {
    setError('photo', 'Ukuran setiap foto maksimal 5 MB. Pilih foto yang lebih kecil.')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    photos.value.push({
      file,
      preview: String(reader.result || ''),
      name: file.name,
      size: file.size,
      type: file.type
    })
    setError('photo')
  }
  reader.onerror = () => setError('photo', 'Foto tidak dapat dibaca. Coba pilih file lain.')
  reader.readAsDataURL(file)
}
const addPhotos = files => {
  const availableSlots = maxPhotos - photos.value.length
  const selectedFiles = Array.from(files || [])
  if (selectedFiles.length > availableSlots) {
    setError('photo', `Maksimal ${maxPhotos} foto dapat dilampirkan pada satu laporan.`)
  }
  selectedFiles.slice(0, availableSlots).forEach(readPhoto)
}
const handleFileChange = event => {
  addPhotos(event.target.files)
  event.target.value = ''
}
const handleDrop = event => {
  isDragging.value = false
  addPhotos(event.dataTransfer?.files)
}
const removePhoto = index => {
  photos.value.splice(index, 1)
  if (photoInput.value) photoInput.value.value = ''
  setError('photo')
}

const hasDraftContent = () => Object.values(form).some(value => String(value).trim()) || photos.value.length > 0
const saveDraft = () => {
  if (!hasDraftContent()) {
    localStorage.removeItem(draftKey.value)
    draftStatus.value = ''
    return
  }
  const draft = {
    form: { ...form },
    photos: photos.value.map(({ preview, name, size, type }) => ({ preview, name, size, type })),
    savedAt: new Date().toISOString()
  }
  try {
    localStorage.setItem(draftKey.value, JSON.stringify(draft))
    draftStatus.value = 'Draft tersimpan otomatis'
  } catch {
    try {
      localStorage.setItem(draftKey.value, JSON.stringify({ ...draft, photos: [] }))
      draftStatus.value = 'Draft tersimpan, tetapi foto tidak tersimpan karena penyimpanan penuh'
      if (!draftStorageWarningShown.value) {
        draftStorageWarningShown.value = true
        toast('Isian draft tersimpan, tetapi foto tidak dapat disimpan karena penyimpanan perangkat penuh.', 'err')
      }
    } catch {
      draftStatus.value = 'Draft tidak dapat disimpan di perangkat'
      if (!draftStorageWarningShown.value) {
        draftStorageWarningShown.value = true
        toast('Draft belum dapat disimpan karena penyimpanan perangkat penuh.', 'err')
      }
    }
  }
}
const clearDraft = () => {
  localStorage.removeItem(draftKey.value)
  draftStatus.value = ''
}
const restoreDraft = () => {
  let savedDraft
  try {
    savedDraft = JSON.parse(localStorage.getItem(draftKey.value) || 'null')
  } catch {
    localStorage.removeItem(draftKey.value)
    toast('Draft laporan tidak dapat dibaca dan telah dihapus.', 'err')
    return
  }
  if (!savedDraft?.form) return
  Object.assign(form, savedDraft.form)
  photos.value = Array.isArray(savedDraft.photos)
    ? savedDraft.photos.slice(0, maxPhotos).filter(item => item?.preview).map(item => ({ ...item, file: null }))
    : []
  draftStatus.value = 'Draft dipulihkan dari perangkat'
}

watch(
  () => ({ ...form, photos: photos.value.map(({ preview, name, size, type }) => ({ preview, name, size, type })) }),
  saveDraft,
  { deep: true }
)
onMounted(restoreDraft)

const validate = () => {
  Object.keys(errors).forEach(key => { errors[key] = '' })
  if (!form.description.trim()) errors.description = 'Ceritakan kerusakan yang Anda temukan.'
  else if (form.description.trim().length < 15) errors.description = 'Deskripsi minimal 15 karakter agar petugas memahami masalah.'
  if (!form.category) errors.category = 'Pilih kategori kerusakan.'
  if (form.category === 'Lainnya' && !form.customCategory.trim()) errors.customCategory = 'Tuliskan kategori kerusakan.'
  if (!form.location) errors.location = 'Pilih lokasi kerusakan dari opsi atau denah pasar.'
  if (form.location === 'Lainnya' && !form.locationDetail.trim()) errors.locationDetail = 'Tuliskan lokasi kerusakan.'
  if (!photos.value.length) errors.photo = 'Tambahkan foto bukti agar laporan dapat diverifikasi.'
  return !Object.values(errors).some(Boolean)
}

const submit = () => {
  if (submitting.value) return
  if (!validate()) {
    toast('Laporan belum dapat dikirim. Periksa kembali isian yang ditandai.', 'err')
    document.querySelector('.report-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    return
  }
  confirmOpen.value = true
}
const ticketNumber = () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  const sequence = String(db.tiket.length + 1).padStart(4, '0')
  return `TKT-${date}-${sequence}`
}
const closeConfirmation = () => {
  if (!submitting.value) confirmOpen.value = false
}
const confirmSubmit = async () => {
  if (submitting.value) return
  submitting.value = true
  await new Promise(resolve => setTimeout(resolve, 1200))
  const ticketId = `t${Date.now()}`
  const nomorTiket = ticketNumber()
  db.tiket.push({
    id: ticketId,
    nomorTiket,
    judul: form.description.trim().slice(0, 40),
    kat: reportCategory.value,
    urgUser: form.urgency,
    urgSistem: form.urgency,
    status: 'BARU',
    lok: locationLabel.value,
    desk: form.description.trim(),
    foto: photoPreviews.value[0] || '',
    fotos: photoPreviews.value,
    namaFoto: photos.value[0]?.name || '',
    namaFotos: photos.value.map(item => item.name),
    dibuatPada: new Date().toISOString(),
    pelapor: user.value?.nama || 'Pedagang',
    progres: [],
    komentar: []
  })
  submitting.value = false
  confirmOpen.value = false
  copiedTicket.value = false
  successTicket.value = nomorTiket
  clearDraft()
}
const copyTicketNumber = async () => {
  if (!successTicket.value) return
  try {
    await navigator.clipboard.writeText(successTicket.value)
    copiedTicket.value = true
    toast('Nomor tiket berhasil disalin.')
  } catch {
    toast('Nomor tiket tidak dapat disalin otomatis. Silakan salin secara manual.', 'err')
  }
}
const closeSuccess = () => {
  successTicket.value = null
  router.push('/tiket-saya')
}
</script>

<template>
  <div class="report-page">
    <header class="report-heading">
      <div>
        <p class="report-eyebrow"><span></span> BANTU JAGA PASAR KITA</p>
        <h1>Lapor kerusakan</h1>
        <p class="report-intro">Sampaikan kendala fasilitas pasar agar petugas dapat segera memeriksa dan menanganinya.</p>
      </div>
      <router-link class="ticket-shortcut" to="/tiket-saya"><span class="ticket-shortcut-icon" aria-hidden="true">↗</span>Lihat tiket saya</router-link>
    </header>

    <div class="report-layout">
      <form class="report-form" novalidate @submit.prevent="submit">
        <section class="form-section description-section">
          <div class="section-heading"><span class="section-number">01</span><div><h2>Ceritakan kerusakannya</h2><p>Jelaskan apa yang terjadi dan dampaknya bagi aktivitas pasar.</p></div></div>
          <label class="report-field"><span class="field-label">Deskripsi kerusakan <b>*</b></span><textarea v-model="form.description" rows="5" maxlength="1000" placeholder="Contoh: Kran air di lorong Blok A bocor terus sejak pagi dan menyebabkan lantai licin..." :aria-invalid="!!errors.description" aria-describedby="description-hint description-error" @input="setError('description')"></textarea><span class="field-helper-row"><small id="description-hint">Sertakan detail agar petugas mudah menemukan dan memahami masalah.</small><small :class="['character-count', { near: characterCount > 850 }]">{{ characterCount }}/1000</small></span><span v-if="errors.description" id="description-error" class="report-error" role="alert">{{ errors.description }}</span></label>
        </section>

        <section class="form-section">
          <div class="section-heading"><span class="section-number">02</span><div><h2>Kategorikan dan tandai lokasi</h2><p>Pilih jenis kerusakan serta titik kejadian di area pasar.</p></div></div>
          <div class="form-two-columns">
            <label class="report-field"><span class="field-label">Kategori kerusakan <b>*</b></span><select v-model="form.category" :aria-invalid="!!errors.category" @change="setError('category'); if (form.category !== 'Lainnya') { form.customCategory = ''; setError('customCategory') }"><option value="">Pilih kategori</option><option v-for="category in categories" :key="category">{{ category }}</option></select><span v-if="errors.category" class="report-error" role="alert">{{ errors.category }}</span></label>
            <label v-if="form.category === 'Lainnya'" class="report-field"><span class="field-label">Nama kategori <b>*</b></span><input v-model="form.customCategory" type="text" placeholder="Contoh: Kebersihan pasar" :aria-invalid="!!errors.customCategory" @input="setError('customCategory')"><span v-if="errors.customCategory" class="report-error" role="alert">{{ errors.customCategory }}</span></label>
          </div>

          <div class="location-picker">
            <div class="location-label-row"><span class="field-label">Lokasi kerusakan <b>*</b></span><span class="location-hint">Pilih area atau tandai di denah</span></div>
            <div class="location-tags" role="group" aria-label="Pilih area lokasi kerusakan">
              <button v-for="location in locations" :key="location" type="button" :class="['location-tag', { selected: form.location === location && !selectedMapStall }]" :aria-pressed="form.location === location && !selectedMapStall" @click="chooseLocation(location)"><span aria-hidden="true">{{ location === 'Lainnya' ? '+' : '⌖' }}</span>{{ location }}</button>
            </div>
            <span v-if="errors.location" class="report-error" role="alert">{{ errors.location }}</span>
            <label v-if="form.location === 'Lainnya'" class="report-field other-location-field"><span class="field-label">Detail lokasi <b>*</b></span><input v-model="form.locationDetail" type="text" placeholder="Tuliskan lokasi yang mudah ditemukan" @input="setError('locationDetail')"><span v-if="errors.locationDetail" class="report-error" role="alert">{{ errors.locationDetail }}</span></label>
            <label v-else class="report-field other-location-field"><span class="field-label">Titik terdekat <small>(opsional)</small></span><input v-model="form.locationDetail" type="text" placeholder="Contoh: dekat lapak A-3 atau pintu masuk utara"></label>
            <details class="location-map-details">
              <summary><span class="map-summary-icon" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M16 8.3c0 4.2-6 9.2-6 9.2S4 12.5 4 8.3a6 6 0 1 1 12 0Z"></path><circle cx="10" cy="8" r="2"></circle></svg></span><span><strong>Perjelas titik pada denah pasar</strong><small>Opsional · pilih lapak atau lorong terdekat</small></span><span class="details-chevron" aria-hidden="true">⌄</span></summary>
              <div class="location-map-content"><StallMap :stalls="stalls" :selected="selectedMapStall" :dark-theme="themePreset === 'emerald-dark'" @select="chooseMapStall" /><p v-if="selectedMapStall" class="map-selected-note">Lokasi ditandai: <strong>{{ selectedMapStall.kode }}</strong> · {{ selectedMapStall.lokasi }}</p></div>
            </details>
          </div>
        </section>

        <section class="form-section urgency-section">
          <div class="section-heading"><span class="section-number">03</span><div><h2>Seberapa mendesak?</h2><p>Pilih tingkat urgensi sesuai dampak kerusakan yang terjadi.</p></div></div>
          <div class="urgency-options" role="radiogroup" aria-label="Tingkat urgensi laporan">
            <button v-for="option in urgencyOptions" :key="option.value" type="button" role="radio" :aria-checked="form.urgency === option.value" :class="['urgency-option', option.value.toLowerCase(), { selected: form.urgency === option.value }]" @click="form.urgency = option.value">
              <span class="urgency-radio"><i></i></span><span class="urgency-content"><strong>{{ option.label }}</strong><small>{{ option.help }}</small></span><span class="urgency-symbol" aria-hidden="true">{{ option.icon }}</span>
            </button>
          </div>
        </section>

        <section class="form-section evidence-section">
          <div class="section-heading"><span class="section-number">04</span><div><h2>Tambahkan bukti foto</h2><p>Foto membantu petugas memverifikasi kondisi lebih cepat.</p></div></div>
          <div v-if="photos.length < maxPhotos" :class="['upload-zone', { dragging: isDragging, invalid: !!errors.photo }]" role="button" tabindex="0" aria-label="Pilih atau jatuhkan foto bukti" @click="openPhotoPicker" @keydown.enter.prevent="openPhotoPicker" @keydown.space.prevent="openPhotoPicker" @dragover.prevent="isDragging = true" @dragleave.prevent="isDragging = false" @drop.prevent="handleDrop">
            <input ref="photoInput" class="visually-hidden" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic" aria-label="Upload foto bukti kerusakan" @change="handleFileChange">
            <span class="upload-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 16V4m-4 4 4-4 4 4M5 14v5h14v-5"></path></svg></span>
            <span class="upload-copy"><strong>{{ photos.length ? 'Tambahkan foto lain' : 'Tambahkan foto bukti' }} <b>*</b></strong><small>Seret foto ke sini atau <em>pilih dari perangkat</em></small><small>JPG, PNG, WEBP · Maksimal 5 MB per file · {{ photos.length }}/{{ maxPhotos }} foto</small></span>
            <span class="upload-browse">Pilih foto</span>
          </div>
          <div v-if="photos.length" class="photo-preview-grid">
            <div v-for="(item, index) in photos" :key="`${item.name}-${index}`" class="photo-preview-card">
              <img :src="item.preview" :alt="`Pratinjau foto bukti ${index + 1}`">
              <div class="photo-preview-info"><span class="photo-check" aria-hidden="true">✓</span><div><strong>{{ item.name }}</strong><small>{{ (item.size / 1024 / 1024).toFixed(2) }} MB · Foto siap dikirim</small></div><button type="button" :aria-label="`Hapus foto bukti ${index + 1}`" @click="removePhoto(index)">×</button></div>
            </div>
          </div>
          <span v-if="errors.photo" class="report-error" role="alert">{{ errors.photo }}</span>
          <p class="draft-status" aria-live="polite"><span aria-hidden="true">↻</span>{{ draftStatus || 'Isian tersimpan otomatis di perangkat ini' }}<button v-if="hasDraftContent()" type="button" @click="clearDraft">Hapus draft</button></p>
        </section>

        <footer class="submit-footer"><p><span aria-hidden="true">i</span>Laporan akan diteruskan ke UPT Pasar untuk diverifikasi.</p><button class="btn alt submit-report" type="submit" :disabled="submitting">{{ submitting ? 'Mengirim laporan…' : 'Kirim laporan' }}<span aria-hidden="true">→</span></button></footer>
      </form>

      <aside class="report-sidebar">
        <section class="report-guide-card"><span class="guide-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3 21 20H3L12 3Z"></path><path d="M12 9v5m0 3h.01"></path></svg></span><p class="guide-eyebrow">AGAR LAPORAN CEPAT DITANGANI</p><h2>Berikan informasi yang jelas</h2><p>Petugas akan menggunakan detail berikut untuk menemukan dan memeriksa kerusakan.</p><ul><li><span>01</span>Lokasi atau patokan yang spesifik</li><li><span>02</span>Dampak kerusakan bagi pengunjung</li><li><span>03</span>Foto kondisi terbaru dan terlihat jelas</li></ul></section>
        <section class="report-flow-card"><span class="guide-eyebrow">SETELAH DIKIRIM</span><div class="flow-step"><span class="flow-marker done">✓</span><div><strong>Laporan diterima</strong><small>Tiket langsung tercatat</small></div></div><div class="flow-connector"></div><div class="flow-step"><span class="flow-marker">2</span><div><strong>Verifikasi UPT Pasar</strong><small>Petugas memeriksa laporan Anda</small></div></div><div class="flow-connector"></div><div class="flow-step"><span class="flow-marker">3</span><div><strong>Penanganan kerusakan</strong><small>Pantau perkembangannya di Tiket Saya</small></div></div><router-link to="/tiket-saya" class="flow-link">Lihat tiket saya <span aria-hidden="true">→</span></router-link></section>
        <p class="privacy-hint"><span aria-hidden="true">◇</span>Foto dan informasi laporan hanya digunakan untuk verifikasi serta penanganan fasilitas pasar.</p>
      </aside>
    </div>
  </div>
  <Modal :open="confirmOpen" title="Konfirmasi laporan" @close="closeConfirmation">
    <article class="report-confirmation">
      <div class="confirmation-heading"><span class="confirmation-icon" aria-hidden="true">?</span><div><h2>Periksa kembali laporan</h2><p>Pastikan detail berikut sudah sesuai sebelum dikirim ke UPT Pasar.</p></div></div>
      <dl class="confirmation-details">
        <div><dt>Kategori</dt><dd>{{ reportCategory }}</dd></div>
        <div><dt>Lokasi</dt><dd>{{ locationLabel }}</dd></div>
        <div><dt>Urgensi</dt><dd>{{ form.urgency }}</dd></div>
        <div class="full-detail"><dt>Deskripsi</dt><dd>{{ form.description.trim() }}</dd></div>
        <div><dt>Lampiran</dt><dd>{{ photos.length ? `${photos.length} foto: ${photos.map(item => item.name).join(', ')}` : 'Tidak ada' }}</dd></div>
      </dl>
      <div v-if="submitting" class="submission-progress" role="status" aria-label="Sedang mengirim laporan"><span></span></div>
      <p v-if="submitting" class="submission-status">Mengirim laporan ke UPT Pasar…</p>
      <footer class="confirmation-actions"><button type="button" class="confirm-secondary" :disabled="submitting" @click="closeConfirmation">Kembali edit</button><button type="button" class="btn alt" :disabled="submitting" :aria-busy="submitting" @click="confirmSubmit"><span>{{ submitting ? 'Mengirim…' : 'Ya, kirim laporan' }}</span><span v-if="submitting" class="submission-spinner" aria-hidden="true"></span><span v-else aria-hidden="true">→</span></button></footer>
    </article>
  </Modal>
  <Modal :open="!!successTicket" title="Laporan berhasil dikirim" @close="closeSuccess">
    <article class="report-success">
      <div class="success-icon" aria-hidden="true">✓</div>
      <h2>Laporan Anda sudah diterima</h2>
      <p>UPT Pasar akan memverifikasi laporan Anda. Simpan nomor tiket ini untuk memantau dan mencari laporan di kemudian hari.</p>
      <div class="ticket-number-card"><span>Nomor tiket</span><strong>{{ successTicket }}</strong><button type="button" @click="copyTicketNumber">{{ copiedTicket ? 'Tersalin' : 'Salin nomor' }}</button></div>
      <button type="button" class="btn alt success-view-button" @click="closeSuccess">Lihat tiket saya <span aria-hidden="true">→</span></button>
    </article>
  </Modal>
</template>

<style scoped>
.report-page { --report-line: #e3e9e1; display: grid; gap: 20px; }
.report-heading { display: flex; align-items: flex-end; justify-content: space-between; gap: 20px; }
.report-eyebrow { display: flex; align-items: center; gap: 8px; margin-bottom: 7px; color: var(--daun-dark); font-size: .64rem; font-weight: 700; letter-spacing: .12em; }
.report-eyebrow > span { width: 7px; height: 7px; border-radius: 50%; background: var(--daun); }
.report-heading h1 { font-size: clamp(2rem, 3.1vw, 2.65rem); letter-spacing: -.04em; }
.report-intro { max-width: 64ch; margin-top: 7px; color: var(--ink2); font-size: .87rem; }
.ticket-shortcut { display: inline-flex; min-height: 39px; flex: none; align-items: center; gap: 8px; padding: 7px 11px; border: 1px solid var(--report-line); border-radius: 9px; background: #fff; color: var(--daun-dark); font-size: .72rem; font-weight: 650; text-decoration: none; }
.ticket-shortcut-icon { display: grid; width: 21px; height: 21px; place-items: center; border-radius: 6px; background: #eff5ed; }
.report-layout { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(270px, .7fr); align-items: start; gap: 18px; }
.report-form { min-width: 0; overflow: hidden; border: 1px solid var(--report-line); border-radius: 15px; background: #fff; }
.form-section { padding: 19px 21px; border-bottom: 1px solid #edf0eb; }
.section-heading { display: flex; align-items: flex-start; gap: 11px; margin-bottom: 16px; }
.section-number { display: grid; width: 28px; height: 28px; flex: none; place-items: center; border: 1px solid #e3eae1; border-radius: 9px; background: #f5f8f3; color: #60755f; font: 650 .67rem var(--f-d); font-variant-numeric: tabular-nums; }
.section-heading h2 { font-size: .95rem; letter-spacing: -.015em; }
.section-heading p { margin-top: 3px; color: var(--ink2); font-size: .69rem; line-height: 1.45; }
.report-field { display: grid; min-width: 0; gap: 6px; }
.field-label { color: var(--ink); font-size: .73rem; font-weight: 650; }
.field-label b { color: var(--cabai); }
.field-label small { color: var(--ink2); font-size: .65rem; font-weight: 400; }
.report-field textarea, .report-field input, .report-field select { width: 100%; min-height: 40px; padding: 9px 11px; border: 1px solid var(--line-strong); border-radius: 9px; background: #fff; color: var(--ink-strong); font-size: .76rem; }
.report-field textarea { min-height: 116px; resize: vertical; line-height: 1.5; }
.report-field textarea::placeholder, .report-field input::placeholder { color: #9aa49a; }
.report-field textarea:focus, .report-field input:focus, .report-field select:focus { border-color: #83a989; outline: 3px solid #e6f1e7; }
.report-field [aria-invalid='true'] { border-color: #d9988c; background: #fffaf8; }
.field-helper-row { display: flex; justify-content: space-between; gap: 12px; color: var(--ink2); font-size: .63rem; }
.field-helper-row small:first-child { line-height: 1.45; }
.character-count { flex: none; color: #8a958a; font-variant-numeric: tabular-nums; }
.character-count.near { color: #946432; }
.report-error { display: block; color: var(--bad-ink); font-size: .67rem; line-height: 1.4; }
.form-two-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.location-picker { display: grid; gap: 9px; margin-top: 15px; }
.location-label-row { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.location-hint { color: var(--ink2); font-size: .63rem; }
.location-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.location-tag { display: inline-flex; min-height: 31px; align-items: center; gap: 5px; padding: 5px 9px; border: 1px solid #e1e7df; border-radius: 999px; background: #fff; color: #657165; font-size: .67rem; font-weight: 550; transition: background 130ms ease, border-color 130ms ease, color 130ms ease; }
.location-tag > span { color: #889688; font-size: .8rem; }
.location-tag.selected { border-color: #9fbea0; background: #eaf3e8; color: #285d3d; font-weight: 650; }
.location-tag.selected > span { color: #39744f; }
.other-location-field { margin-top: 2px; }
.location-map-details { overflow: hidden; border: 1px solid #e7ece5; border-radius: 10px; background: #fafbf9; }
.location-map-details summary { display: flex; min-height: 54px; align-items: center; gap: 9px; padding: 8px 10px; cursor: pointer; list-style: none; }
.location-map-details summary::-webkit-details-marker { display: none; }
.map-summary-icon { display: grid; width: 28px; height: 28px; flex: none; place-items: center; border: 1px solid #e3eae1; border-radius: 8px; background: #fff; }
.map-summary-icon svg { width: 16px; fill: none; stroke: #668068; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.35; }
.location-map-details summary > span:nth-child(2) { display: grid; min-width: 0; flex: 1; gap: 2px; }
.location-map-details summary strong { color: var(--ink); font-size: .68rem; font-weight: 650; }
.location-map-details summary small { color: var(--ink2); font-size: .61rem; }
.details-chevron { color: #758375; font-size: .95rem; transition: transform 150ms ease; }
.location-map-details[open] .details-chevron { transform: rotate(180deg); }
.location-map-content { padding: 0 9px 9px; }
.location-map-content :deep(.map-canvas svg) { min-width: 560px; }
.location-map-content :deep(.map-legend) { gap: 9px; padding-inline: 8px; }
.location-map-content :deep(.legend-tip) { display: none; }
.map-selected-note { margin-top: 6px; color: #607260; font-size: .64rem; }
.map-selected-note strong { color: var(--daun-dark); }
.urgency-options { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.urgency-option { display: flex; min-width: 0; min-height: 64px; align-items: flex-start; gap: 7px; padding: 10px 9px; border: 1px solid var(--report-line); border-radius: 10px; background: #fff; text-align: left; transition: border-color 130ms ease, background 130ms ease; }
.urgency-radio { display: grid; width: 15px; height: 15px; flex: none; place-items: center; margin-top: 1px; border: 1px solid #cbd5ca; border-radius: 50%; background: #fff; }
.urgency-radio i { width: 7px; height: 7px; border-radius: 50%; background: transparent; }
.urgency-content { display: grid; min-width: 0; gap: 3px; }
.urgency-content strong { color: var(--ink-strong); font-size: .69rem; }
.urgency-content small { color: var(--ink2); font-size: .59rem; line-height: 1.35; }
.urgency-symbol { margin-left: auto; color: #8c988d; font-size: .8rem; font-weight: 700; }
.urgency-option.selected { border-color: #9fbea0; background: #f5f9f3; }
.urgency-option.selected .urgency-radio { border-color: var(--daun); }
.urgency-option.selected .urgency-radio i { background: var(--daun); }
.urgency-option.tinggi.selected { border-color: #d9a69a; background: #fff8f5; }
.urgency-option.tinggi.selected .urgency-radio { border-color: #b94e3d; }
.urgency-option.tinggi.selected .urgency-radio i { background: #b94e3d; }
.urgency-option.tinggi.selected .urgency-symbol { color: #b94e3d; }
.urgency-option.rendah.selected .urgency-symbol { color: #39744f; }
.upload-zone { display: flex; min-height: 94px; align-items: center; gap: 12px; padding: 13px; border: 1px dashed #cbd8c8; border-radius: 11px; background: #fafcf9; cursor: pointer; transition: border-color 140ms ease, background 140ms ease; }
.upload-zone.dragging { border-color: var(--daun); background: #f0f7ee; }
.upload-zone.invalid { border-color: #d9988c; background: #fffaf8; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); clip-path: inset(50%); white-space: nowrap; }
.upload-icon { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 1px solid #e0e9dd; border-radius: 11px; background: #fff; }
.upload-icon svg { width: 20px; fill: none; stroke: #638064; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.4; }
.upload-copy { display: grid; min-width: 0; flex: 1; gap: 3px; }
.upload-copy strong { color: var(--ink-strong); font-size: .7rem; }
.upload-copy strong b { color: var(--cabai); }
.upload-copy small { overflow: hidden; color: var(--ink2); font-size: .61rem; text-overflow: ellipsis; white-space: nowrap; }
.upload-copy em { color: var(--daun-dark); font-style: normal; font-weight: 650; }
.upload-browse { flex: none; padding: 6px 8px; border: 1px solid var(--report-line); border-radius: 7px; background: #fff; color: #607260; font-size: .61rem; font-weight: 600; }
.photo-preview-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(155px, 1fr)); gap: 8px; margin-top: 9px; }
.photo-preview-card { position: relative; display: grid; grid-template-columns: 1fr; gap: 7px; min-width: 0; padding: 7px; border: 1px solid #dfe8dc; border-radius: 11px; background: #fbfdfb; }
.photo-preview-card > img { width: 90px; height: 75px; grid-row: span 2; border-radius: 7px; background: #eef2eb; object-fit: cover; }
.photo-preview-card > img { width: 100%; height: 92px; grid-row: auto; }
.photo-preview-info { display: flex; min-width: 0; align-items: center; gap: 7px; }
.photo-check { display: grid; width: 19px; height: 19px; flex: none; place-items: center; border-radius: 50%; background: #e6f1e5; color: #356a43; font-size: .66rem; font-weight: 700; }
.photo-preview-info > div { display: grid; min-width: 0; flex: 1; gap: 3px; }
.photo-preview-info strong { overflow: hidden; color: var(--ink-strong); font-size: .64rem; text-overflow: ellipsis; white-space: nowrap; }
.photo-preview-info small { color: var(--ink2); font-size: .59rem; }
.photo-preview-info > button { width: 23px; height: 23px; flex: none; border: 1px solid #e7eae4; border-radius: 7px; background: #fff; color: #768276; font-size: .95rem; line-height: 1; }
.draft-status { display: flex; align-items: center; gap: 5px; margin-top: 9px; color: var(--ink2); font-size: .62rem; }
.draft-status > span { color: var(--daun-dark); font-size: .78rem; }
.draft-status button { margin-left: auto; border: 0; background: transparent; color: var(--daun-dark); font-size: .62rem; font-weight: 650; }
.submit-footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 15px 21px; background: #fbfcfa; }
.submit-footer > p { display: flex; align-items: center; gap: 6px; color: var(--ink2); font-size: .63rem; }
.submit-footer > p > span { display: grid; width: 15px; height: 15px; flex: none; place-items: center; border: 1px solid #d3ddd0; border-radius: 50%; color: #738373; font-size: .56rem; font-weight: 700; }
.submit-report { min-height: 38px; flex: none; padding: 7px 11px; font-size: .7rem; }
.submit-report span { margin-left: 4px; }
.submit-report:disabled { opacity: .6; cursor: wait; }
.report-confirmation, .report-success { display: grid; gap: 16px; }
.confirmation-heading { display: flex; align-items: flex-start; gap: 10px; }
.confirmation-icon, .success-icon { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border-radius: 10px; background: #edf5eb; color: var(--daun-dark); font-weight: 800; }
.confirmation-heading h2, .report-success h2 { color: var(--ink-strong); font-size: 1.05rem; }
.confirmation-heading p, .report-success > p { margin-top: 4px; color: var(--ink2); font-size: .73rem; line-height: 1.5; }
.confirmation-details { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; margin: 0; }
.confirmation-details > div { display: grid; gap: 3px; padding: 9px 10px; border: 1px solid #e4ebe2; border-radius: 8px; background: #fafcf9; }
.confirmation-details .full-detail { grid-column: 1 / -1; }
.confirmation-details dt { color: var(--ink2); font-size: .63rem; }
.confirmation-details dd { margin: 0; color: var(--ink-strong); font-size: .74rem; font-weight: 650; overflow-wrap: anywhere; }
.confirmation-details .full-detail dd { font-weight: 500; line-height: 1.45; }
.confirmation-actions { display: flex; justify-content: flex-end; gap: 8px; }
.submission-progress { height: 5px; overflow: hidden; border-radius: 999px; background: #e6ece4; }
.submission-progress > span { display: block; width: 100%; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #39744f, #8aaa75); transform: scaleX(0); transform-origin: left; animation: report-submit-progress 1.2s ease-out forwards; }
.submission-status { margin-top: -9px; color: var(--daun-dark); font-size: .68rem; font-weight: 650; }
.submission-spinner { width: 14px; height: 14px; border: 2px solid rgb(255 255 255 / 45%); border-top-color: #fff; border-radius: 50%; animation: report-submit-spin .65s linear infinite; }
.confirmation-actions button:disabled { opacity: .7; cursor: wait; }
.confirm-secondary { border: 1px solid var(--report-line); border-radius: 8px; padding: 8px 11px; background: #fff; color: var(--ink2); font-size: .7rem; font-weight: 650; }
.report-success { justify-items: center; text-align: center; }
.success-icon { width: 48px; height: 48px; border-radius: 50%; background: #e6f3e5; color: #39744f; font-size: 1.35rem; }
.report-success > p { max-width: 42ch; margin-top: -7px; }
.ticket-number-card { display: grid; width: min(320px, 100%); gap: 6px; padding: 13px; border: 1px solid #cfe0cc; border-radius: 10px; background: #f5faf4; }
.ticket-number-card span { color: var(--ink2); font-size: .65rem; }
.ticket-number-card strong { color: var(--daun-dark); font: 800 1.15rem var(--f-d); letter-spacing: .04em; }
.ticket-number-card button { justify-self: center; border: 0; background: transparent; color: var(--daun-dark); font-size: .68rem; font-weight: 700; }
@keyframes report-submit-progress { to { transform: scaleX(1); } }
@keyframes report-submit-spin { to { transform: rotate(360deg); } }
.success-view-button { width: 100%; }
.report-sidebar { position: sticky; top: 16px; display: grid; gap: 11px; }
.report-guide-card, .report-flow-card { padding: 16px; border: 1px solid var(--report-line); border-radius: 14px; background: #fff; }
.guide-icon { display: grid; width: 34px; height: 34px; place-items: center; margin-bottom: 13px; border: 1px solid #efe3c1; border-radius: 10px; background: #fff9e9; }
.guide-icon svg { width: 19px; fill: none; stroke: #927a3e; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.4; }
.guide-eyebrow { color: #889388; font-size: .58rem; font-weight: 700; letter-spacing: .1em; }
.report-guide-card h2 { margin-top: 5px; font-size: 1rem; }
.report-guide-card > p:not(.guide-eyebrow) { margin-top: 5px; color: var(--ink2); font-size: .69rem; line-height: 1.5; }
.report-guide-card ul { display: grid; gap: 9px; margin: 14px 0 0; padding: 12px 0 0; border-top: 1px solid #edf0eb; list-style: none; }
.report-guide-card li { display: flex; align-items: center; gap: 8px; color: #647064; font-size: .67rem; }
.report-guide-card li span { color: #98a397; font-size: .59rem; font-variant-numeric: tabular-nums; }
.report-flow-card > .guide-eyebrow { margin-bottom: 13px; }
.flow-step { display: flex; align-items: center; gap: 9px; }
.flow-marker { display: grid; width: 22px; height: 22px; flex: none; place-items: center; border: 1px solid #dfe6dd; border-radius: 50%; background: #fff; color: #849084; font-size: .61rem; font-weight: 650; }
.flow-marker.done { border-color: #58835b; background: #58835b; color: #fff; }
.flow-step > div { display: grid; gap: 2px; }
.flow-step strong { color: var(--ink-strong); font-size: .68rem; }
.flow-step small { color: var(--ink2); font-size: .61rem; }
.flow-connector { height: 14px; margin-left: 10px; border-left: 1px solid #dfe6dd; }
.flow-link { display: flex; justify-content: space-between; margin-top: 13px; padding-top: 11px; border-top: 1px solid #edf0eb; color: var(--daun-dark); font-size: .68rem; font-weight: 650; text-decoration: none; }
.privacy-hint { display: flex; align-items: flex-start; gap: 7px; padding: 0 2px; color: #879287; font-size: .63rem; line-height: 1.45; }
.privacy-hint > span { color: var(--daun); }
@media (hover: hover) and (pointer: fine) {
  .ticket-shortcut:hover { background: #f3f8f1; }
  .location-tag:hover { border-color: #b6cbb3; background: #f7faf6; color: var(--daun-dark); }
  .upload-zone:hover { border-color: #91b28f; background: #f7faf6; }
  .photo-preview-info > button:hover { background: #fff4f1; color: #923d30; }
  .change-photo:hover, .flow-link:hover { text-decoration: underline; text-underline-offset: 3px; }
}
@media (max-width: 1000px) {
  .report-layout { grid-template-columns: minmax(0, 1.2fr) minmax(245px, .8fr); gap: 12px; }
  .form-section { padding-inline: 16px; }
  .submit-footer { padding-inline: 16px; }
  .urgency-options { grid-template-columns: minmax(0, 1fr); }
  .urgency-option { min-height: 52px; align-items: center; }
  .urgency-radio { margin-top: 0; }
  .urgency-symbol { margin-left: auto; }
}
@media (max-width: 760px) {
  .report-layout { grid-template-columns: minmax(0, 1fr); }
  .report-sidebar { position: static; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; }
  .privacy-hint { grid-column: 1 / -1; }
  .urgency-options { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .urgency-option { min-height: 65px; align-items: flex-start; }
  .urgency-radio { margin-top: 1px; }
  .urgency-symbol { margin-left: auto; }
}
@media (max-width: 560px) {
  .report-page { gap: 16px; }
  .report-heading { align-items: flex-start; flex-direction: column; gap: 12px; }
  .report-heading h1 { font-size: 2rem; }
  .report-intro { font-size: .81rem; }
  .form-section { padding: 15px 13px; }
  .section-heading { gap: 8px; }
  .section-heading p { font-size: .65rem; }
  .form-two-columns { grid-template-columns: minmax(0, 1fr); }
  .urgency-options { grid-template-columns: minmax(0, 1fr); }
  .urgency-option { min-height: 49px; align-items: center; }
  .urgency-radio { margin-top: 0; }
  .location-label-row { align-items: flex-start; flex-direction: column; gap: 3px; }
  .upload-zone { flex-wrap: wrap; gap: 9px; padding: 10px; }
  .upload-copy { flex-basis: calc(100% - 52px); }
  .upload-browse { margin-left: 47px; }
  .submit-footer { align-items: stretch; flex-direction: column; padding: 13px; }
  .submit-report { width: 100%; }
  .report-sidebar { grid-template-columns: minmax(0, 1fr); }
  .privacy-hint { grid-column: auto; }
}
</style>
