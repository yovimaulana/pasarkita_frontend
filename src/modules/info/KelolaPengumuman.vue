<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { db } from '@/services/store'
import { toast } from '@/composables/useToast'
import { sanitizeAnnouncementHtml } from '@/services/announcementContent'

const editor = ref(null)
const imageInput = ref(null)
const draft = ref(null)
const search = ref('')
const filter = ref('Semua')
const previewMode = ref(false)
const isSaving = ref(false)
const isLowering = ref(false)
const isPublishing = ref(false)
const isDeleting = ref(false)
const publishTarget = ref(null)
const lowerTarget = ref(null)
const deleteTarget = ref(null)
const publishRange = ref({ selaluTampil: false, mulai: '', berakhir: '' })
const categories = ['Operasional', 'Retribusi', 'Perbaikan', 'Kegiatan', 'Umum']
const publishedCount = computed(() => db.pengumuman.filter(item => item.aktif).length)
const filteredAnnouncements = computed(() => db.pengumuman.filter(item => {
  const matchesFilter = filter.value === 'Semua' || (filter.value === 'Tayang' ? item.aktif : !item.aktif)
  const query = search.value.trim().toLocaleLowerCase('id-ID')
  return matchesFilter && (!query || `${item.judul} ${item.tag}`.toLocaleLowerCase('id-ID').includes(query))
}))
const sanitizedDraft = computed(() => sanitizeAnnouncementHtml(draft.value?.isi || ''))

watch(draft, async value => {
  if (!value) return
  previewMode.value = false
  await nextTick()
  if (editor.value) editor.value.innerHTML = sanitizeAnnouncementHtml(value.isi)
}, { deep: false })

const createAnnouncement = () => {
  draft.value = { judul: '', isi: '', tag: 'Umum', aktif: false, selaluTampil: false, tanggalMulai: todayInput(), tanggalBerakhir: '' }
}
const editAnnouncement = item => {
  draft.value = {
    ...item,
    selaluTampil: Boolean(item.selaluTampil),
    tanggalMulai: item.tanggalMulai || item.tanggalBerlaku || todayInput(),
    tanggalBerakhir: item.tanggalBerakhir || ''
  }
}
const closeEditor = () => {
  if (isSaving.value) return
  draft.value = null
  previewMode.value = false
}
const syncContent = () => {
  if (draft.value && editor.value) draft.value.isi = editor.value.innerHTML
}
const showPreview = () => {
  syncContent()
  previewMode.value = true
}
const showEditor = async () => {
  previewMode.value = false
  await nextTick()
  if (editor.value && draft.value) editor.value.innerHTML = sanitizeAnnouncementHtml(draft.value.isi)
}
const format = command => {
  editor.value?.focus()
  document.execCommand(command, false)
  syncContent()
}
const formatBlock = tag => {
  editor.value?.focus()
  document.execCommand('formatBlock', false, tag)
  syncContent()
}
const addLink = () => {
  const url = window.prompt('Masukkan alamat tautan (https://...)')
  if (!url) return
  let parsed
  try { parsed = new URL(url) } catch { return toast('Alamat tautan tidak valid.', 'err') }
  if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol)) return toast('Gunakan tautan https atau email.', 'err')
  editor.value?.focus()
  document.execCommand('createLink', false, url)
  syncContent()
}
const todayInput = () => new Date().toISOString().slice(0, 10)
const formatEffectiveDate = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Belum ditentukan'
const effectiveLabel = item => item.selaluTampil ? 'Selalu tampil' : `${formatEffectiveDate(item.tanggalMulai || item.tanggalBerlaku)} – ${formatEffectiveDate(item.tanggalBerakhir)}`
const openImagePicker = () => imageInput.value?.click()
const insertImage = event => {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) return toast('Pilih file gambar.', 'err')
  if (file.size > 5 * 1024 * 1024) return toast('Ukuran gambar maksimal 5 MB.', 'err')
  const reader = new FileReader()
  reader.onload = () => {
    editor.value?.focus()
    document.execCommand('insertHTML', false, `<img src="${reader.result}" alt="Gambar pengumuman" />`)
    syncContent()
  }
  reader.readAsDataURL(file)
}
const saveAnnouncement = async () => {
  if (!draft.value || isSaving.value) return
  const targetDraft = draft.value
  syncContent()
  const safeContent = sanitizeAnnouncementHtml(targetDraft.isi)
  const hasImage = /<img\b/i.test(safeContent)
  const hasText = safeContent.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').trim().length > 0
  if (!targetDraft.judul.trim()) return toast('Judul pengumuman wajib diisi.', 'err')
  if (!hasText && !hasImage) return toast('Isi pengumuman wajib diisi.', 'err')
  if (!targetDraft.selaluTampil && !targetDraft.tanggalMulai) return toast('Tanggal mulai berlaku wajib diisi.', 'err')
  if (!targetDraft.selaluTampil && targetDraft.tanggalBerakhir && targetDraft.tanggalBerakhir < targetDraft.tanggalMulai) return toast('Tanggal berakhir tidak boleh sebelum tanggal mulai.', 'err')
  const data = {
    ...targetDraft,
    judul: targetDraft.judul.trim(),
    isi: safeContent,
    tanggalMulai: targetDraft.selaluTampil ? '' : targetDraft.tanggalMulai,
    tanggalBerakhir: targetDraft.selaluTampil ? '' : targetDraft.tanggalBerakhir
  }
  isSaving.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  if (draft.value !== targetDraft) {
    isSaving.value = false
    return
  }
  if (data.id) {
    const existing = db.pengumuman.find(item => item.id === data.id)
    if (!existing) {
      isSaving.value = false
      return toast('Pengumuman tidak ditemukan. Silakan buka kembali lalu coba lagi.', 'err')
    }
    Object.assign(existing, data)
  }
  else db.pengumuman.unshift({ ...data, id: Date.now(), tgl: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) })
  isSaving.value = false
  closeEditor()
  toast('Pengumuman tersimpan.')
}
const togglePublish = item => {
  if (item.aktif) {
    lowerTarget.value = item
    return
  }
  publishTarget.value = item
  publishRange.value = {
    selaluTampil: Boolean(item.selaluTampil),
    mulai: item.tanggalMulai || item.tanggalBerlaku || todayInput(),
    berakhir: item.tanggalBerakhir || ''
  }
}
const confirmLower = async () => {
  if (!lowerTarget.value || isLowering.value) return
  const target = lowerTarget.value
  isLowering.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  target.aktif = false
  isLowering.value = false
  lowerTarget.value = null
  toast('Pengumuman diturunkan.')
}
const confirmPublish = async () => {
  if (!publishTarget.value || isPublishing.value) return
  if (!publishRange.value.selaluTampil && !publishRange.value.mulai) return toast('Tanggal mulai berlaku wajib diisi.', 'err')
  if (!publishRange.value.selaluTampil && publishRange.value.berakhir && publishRange.value.berakhir < publishRange.value.mulai) return toast('Tanggal berakhir tidak boleh sebelum tanggal mulai.', 'err')
  const target = publishTarget.value
  const range = { ...publishRange.value }
  isPublishing.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  target.selaluTampil = range.selaluTampil
  target.tanggalMulai = range.selaluTampil ? '' : range.mulai
  target.tanggalBerakhir = range.selaluTampil ? '' : range.berakhir
  target.aktif = true
  isPublishing.value = false
  toast(`Pengumuman ditayangkan: ${effectiveLabel(target)}.`)
  publishTarget.value = null
  publishRange.value = { selaluTampil: false, mulai: '', berakhir: '' }
}
const requestDelete = item => {
  deleteTarget.value = item
}
const confirmDelete = async () => {
  if (!deleteTarget.value || isDeleting.value) return
  const target = deleteTarget.value
  isDeleting.value = true
  await new Promise(resolve => setTimeout(resolve, 1100))
  const index = db.pengumuman.findIndex(item => item.id === target.id)
  if (index === -1) {
    isDeleting.value = false
    return toast('Pengumuman tidak ditemukan.', 'err')
  }
  db.pengumuman.splice(index, 1)
  const deletedTitle = target.judul
  isDeleting.value = false
  deleteTarget.value = null
  toast(`Pengumuman "${deletedTitle}" berhasil dihapus.`)
}
</script>

<template>
  <main class="announcement-page">
    <header class="page-head">
      <div>
        <p class="eyebrow"><span class="eyebrow-dot"></span> KOMUNIKASI PASAR</p>
        <h1>Kelola pengumuman</h1>
        <p class="intro">Sampaikan informasi penting kepada pedagang dan pengunjung pasar.</p>
      </div>
      <button class="create-button" type="button" @click="createAnnouncement"><span>＋</span> Tulis pengumuman</button>
    </header>

    <section class="overview" aria-label="Ringkasan pengumuman">
      <div><span class="overview-label">Total pengumuman</span><strong>{{ db.pengumuman.length }}</strong></div>
      <div><span class="overview-label">Sedang tayang</span><strong>{{ publishedCount }}</strong></div>
      <p>Pengumuman yang tayang akan muncul di halaman informasi pasar.</p>
    </section>

    <section class="list-section">
      <div class="list-toolbar">
        <div><h2>Semua pengumuman</h2><p>Kelola isi dan status publikasi informasi pasar.</p></div>
        <label class="search-box"><span aria-hidden="true">⌕</span><input v-model="search" type="search" placeholder="Cari pengumuman" aria-label="Cari pengumuman"></label>
      </div>
      <div class="filter-row" role="tablist" aria-label="Filter status pengumuman">
        <button v-for="item in ['Semua', 'Tayang', 'Diturunkan']" :key="item" type="button" :class="['filter-tab', { selected: filter === item }]" @click="filter = item">{{ item }}<span>{{ item === 'Semua' ? db.pengumuman.length : item === 'Tayang' ? publishedCount : db.pengumuman.length - publishedCount }}</span></button>
      </div>
      <div v-if="filteredAnnouncements.length" class="announcement-list">
        <article v-for="item in filteredAnnouncements" :key="item.id" class="announcement-row">
          <div class="date-rail"><span>{{ (item.tgl || '—').split(' ')[0] }}</span><small>{{ (item.tgl || '').split(' ').slice(1).join(' ') }}</small></div>
          <div class="announcement-main">
            <div class="item-meta"><span :class="['status-dot', item.aktif ? 'is-live' : '']"></span><span>{{ item.aktif ? 'Tayang' : 'Diturunkan' }}</span><i>·</i><span>{{ item.tag || 'Umum' }}</span><i>·</i><span>{{ effectiveLabel(item) }}</span></div>
            <h3>{{ item.judul }}</h3>
            <div class="content-excerpt" v-html="sanitizeAnnouncementHtml(item.isi)"></div>
          </div>
          <div class="row-actions">
            <button class="text-action" type="button" @click="editAnnouncement(item)">Ubah</button>
            <button class="text-action" type="button" @click="togglePublish(item)">{{ item.aktif ? 'Turunkan' : 'Tayangkan' }}</button>
            <button class="text-action danger-action" type="button" @click="requestDelete(item)">Hapus</button>
          </div>
        </article>
      </div>
      <div v-else class="empty-state"><strong>Belum ada pengumuman di sini</strong><span>Coba ubah pencarian atau filter status.</span></div>
    </section>
  </main>

  <Teleport to="body">
    <div v-if="draft" class="editor-backdrop" @click.self="closeEditor" @keydown.esc="closeEditor">
      <section class="editor-dialog" role="dialog" aria-modal="true" aria-labelledby="editor-title">
        <header class="editor-header">
          <div><p class="eyebrow"><span class="eyebrow-dot"></span> EDITOR PENGUMUMAN</p><h2 id="editor-title">{{ draft.id ? 'Ubah pengumuman' : 'Buat pengumuman' }}</h2></div>
          <button class="close-button" type="button" aria-label="Tutup editor" :disabled="isSaving" @click="closeEditor">×</button>
        </header>
        <div class="editor-body" :inert="isSaving">
          <div class="editor-fields">
            <label class="form-field"><span>Judul pengumuman</span><input v-model="draft.judul" maxlength="120" placeholder="Contoh: Jadwal perbaikan saluran Blok B"></label>
            <label class="form-field"><span>Kategori</span><select v-model="draft.tag"><option v-for="category in categories" :key="category">{{ category }}</option></select></label>
            <div class="effective-date-field">
              <label class="form-field checkbox-field"><span><input v-model="draft.selaluTampil" type="checkbox"> Selalu tampil</span><small>Tanpa tanggal mulai atau kadaluarsa.</small></label>
              <div v-if="!draft.selaluTampil" class="date-range-fields">
                <label class="form-field"><span>Mulai berlaku</span><input v-model="draft.tanggalMulai" type="date" required></label>
                <label class="form-field"><span>Berakhir berlaku <em>(opsional)</em></span><input v-model="draft.tanggalBerakhir" type="date" :min="draft.tanggalMulai"></label>
              </div>
            </div>
          </div>
          <div class="content-heading"><div><h3>Isi pengumuman</h3><p>Susun informasi dengan teks, tautan, dan gambar.</p></div><div class="mode-switch"><button type="button" :class="{ active: !previewMode }" @click="showEditor">Tulis</button><button type="button" :class="{ active: previewMode }" @click="showPreview">Pratinjau</button></div></div>
          <template v-if="!previewMode">
            <div class="format-toolbar" role="toolbar" aria-label="Format isi pengumuman">
              <button type="button" title="Tebal" aria-label="Tebal" @mousedown.prevent @click="format('bold')"><b>B</b></button>
              <button type="button" title="Miring" aria-label="Miring" @mousedown.prevent @click="format('italic')"><i>I</i></button>
              <button type="button" title="Garis bawah" aria-label="Garis bawah" @mousedown.prevent @click="format('underline')"><u>U</u></button>
              <span class="toolbar-divider"></span>
              <select aria-label="Gaya teks" @change="formatBlock($event.target.value); $event.target.value = 'p'"><option value="p">Paragraf</option><option value="h2">Judul besar</option><option value="h3">Subjudul</option></select>
              <button type="button" title="Daftar poin" aria-label="Daftar poin" @mousedown.prevent @click="format('insertUnorderedList')">☷</button>
              <button type="button" title="Kutipan" aria-label="Kutipan" @mousedown.prevent @click="formatBlock('blockquote')">❞</button>
              <button type="button" title="Tambah tautan" aria-label="Tambah tautan" @mousedown.prevent @click="addLink">↗</button>
              <button type="button" title="Tambah gambar" aria-label="Tambah gambar" @mousedown.prevent @click="openImagePicker">▧</button>
              <input ref="imageInput" class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp,image/gif" @change="insertImage">
            </div>
            <div ref="editor" class="rich-editor" contenteditable="true" role="textbox" aria-label="Isi pengumuman" aria-multiline="true" data-placeholder="Mulai tulis informasi yang ingin disampaikan…" @input="syncContent" @blur="syncContent"></div>
            <p class="editor-hint">Gambar maksimal 5 MB. Format: JPG, PNG, WEBP, atau GIF.</p>
          </template>
          <div v-else class="preview-paper"><div v-if="sanitizedDraft" class="rich-preview" v-html="sanitizedDraft"></div><p v-else class="preview-empty">Pratinjau isi pengumuman akan tampil di sini.</p></div>
        </div>
        <div v-if="isSaving" class="editor-save-status"><div class="editor-save-progress" role="status" aria-label="Sedang menyimpan pengumuman"><span></span></div><p>Menyimpan pengumuman…</p></div>
        <footer class="editor-footer"><span>Pastikan informasi sudah benar sebelum ditayangkan.</span><div><button class="cancel-button" type="button" :disabled="isSaving" @click="closeEditor">Batal</button><button class="save-button" type="button" :disabled="isSaving" :aria-busy="isSaving" @click="saveAnnouncement"><span>{{ isSaving ? 'Menyimpan…' : 'Simpan pengumuman' }}</span><span v-if="isSaving" class="announcement-save-spinner" aria-hidden="true"></span><span v-else>→</span></button></div></footer>
      </section>
    </div>
  </Teleport>
  <Teleport to="body">
    <div v-if="lowerTarget" class="publish-backdrop" @click.self="!isLowering && (lowerTarget = null)">
      <section class="publish-dialog" role="dialog" aria-modal="true" aria-labelledby="lower-title">
        <p class="eyebrow"><span class="eyebrow-dot"></span> KONFIRMASI PENURUNAN</p>
        <h2 id="lower-title">Turunkan pengumuman?</h2>
        <p class="publish-copy">Pengumuman ini tidak akan terlihat lagi oleh pedagang dan pengunjung.</p>
        <div class="publish-preview"><span>Pengumuman yang akan diturunkan</span><strong>{{ lowerTarget.judul }}</strong></div>
        <div v-if="isLowering" class="editor-save-status"><div class="editor-save-progress" role="status" aria-label="Sedang menurunkan pengumuman"><span></span></div><p>Menurunkan pengumuman…</p></div>
        <footer class="publish-actions"><button type="button" class="cancel-button" :disabled="isLowering" @click="lowerTarget = null">Batal</button><button type="button" class="save-button" :disabled="isLowering" :aria-busy="isLowering" @click="confirmLower"><span>{{ isLowering ? 'Memproses…' : 'Ya, turunkan' }}</span><span v-if="isLowering" class="announcement-save-spinner" aria-hidden="true"></span><span v-else>→</span></button></footer>
      </section>
    </div>
  </Teleport>
  <Teleport to="body">
    <div v-if="publishTarget" class="publish-backdrop" @click.self="!isPublishing && (publishTarget = null)">
      <section class="publish-dialog" role="dialog" aria-modal="true" aria-labelledby="publish-title">
        <p class="eyebrow"><span class="eyebrow-dot"></span> KONFIRMASI PENAYANGAN</p>
        <h2 id="publish-title">Tayangkan pengumuman?</h2>
        <p class="publish-copy">Pengumuman ini akan terlihat oleh pedagang dan pengunjung sesuai rentang tanggal yang dipilih.</p>
        <div :inert="isPublishing">
        <label class="form-field checkbox-field"><span><input v-model="publishRange.selaluTampil" type="checkbox"> Selalu tampil</span><small>Pengumuman tidak memiliki tanggal kadaluarsa.</small></label>
        <div v-if="!publishRange.selaluTampil" class="date-range-fields publish-range-fields">
          <label class="form-field"><span>Mulai berlaku</span><input v-model="publishRange.mulai" type="date" required></label>
          <label class="form-field"><span>Berakhir berlaku <em>(opsional)</em></span><input v-model="publishRange.berakhir" type="date" :min="publishRange.mulai"></label>
        </div>
        <div class="publish-preview"><span>{{ publishTarget.judul }}</span><strong>{{ publishRange.selaluTampil ? 'Selalu tampil' : `${formatEffectiveDate(publishRange.mulai)}${publishRange.berakhir ? ` – ${formatEffectiveDate(publishRange.berakhir)}` : ' – tanpa tanggal berakhir'}` }}</strong></div>
        </div>
        <div v-if="isPublishing" class="editor-save-status"><div class="editor-save-progress" role="status" aria-label="Sedang menayangkan pengumuman"><span></span></div><p>Menayangkan pengumuman…</p></div>
        <footer class="publish-actions"><button type="button" class="cancel-button" :disabled="isPublishing" @click="publishTarget = null">Batal</button><button type="button" class="save-button" :disabled="isPublishing" :aria-busy="isPublishing" @click="confirmPublish"><span>{{ isPublishing ? 'Memproses…' : 'Ya, tayangkan' }}</span><span v-if="isPublishing" class="announcement-save-spinner" aria-hidden="true"></span><span v-else>→</span></button></footer>
      </section>
    </div>
  </Teleport>
  <Teleport to="body">
    <div v-if="deleteTarget" class="publish-backdrop" @click.self="!isDeleting && (deleteTarget = null)">
      <section class="publish-dialog delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title">
        <p class="eyebrow"><span class="eyebrow-dot"></span> KONFIRMASI PENGHAPUSAN</p>
        <h2 id="delete-title">Hapus pengumuman?</h2>
        <p class="publish-copy">Pengumuman ini akan dihapus permanen dan tidak dapat dipulihkan.</p>
        <div class="publish-preview" :inert="isDeleting"><span>Pengumuman yang akan dihapus</span><strong>{{ deleteTarget.judul }}</strong></div>
        <div v-if="isDeleting" class="editor-save-status"><div class="editor-save-progress" role="status" aria-label="Sedang menghapus pengumuman"><span></span></div><p>Menghapus pengumuman…</p></div>
        <footer class="publish-actions">
          <button type="button" class="cancel-button" :disabled="isDeleting" @click="deleteTarget = null">Batal</button>
          <button type="button" class="delete-button" :disabled="isDeleting" :aria-busy="isDeleting" @click="confirmDelete"><span>{{ isDeleting ? 'Menghapus…' : 'Hapus pengumuman' }}</span><span v-if="isDeleting" class="announcement-save-spinner" aria-hidden="true"></span></button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.announcement-page { --announce-ink: #24352a; --announce-muted: #78877b; --announce-line: #e3e9e2; --announce-green: #426d4c; color: var(--announce-ink); }
.page-head { display:flex; align-items:flex-end; justify-content:space-between; gap:24px; padding:12px 0 25px; border-bottom:1px solid var(--announce-line); }
.eyebrow { display:flex; align-items:center; gap:9px; margin:0 0 12px; color:#718173; font-size:11px; font-weight:800; letter-spacing:.13em; }
.eyebrow-dot { width:7px; height:7px; border-radius:50%; background:#66886a; }
.page-head h1 { margin:0; font-size:clamp(27px,3vw,36px); line-height:1.12; letter-spacing:-.045em; font-weight:800; }
.intro { margin:9px 0 0; color:var(--announce-muted); font-size:15px; }
.create-button,.save-button { display:inline-flex; align-items:center; gap:9px; border:0; border-radius:8px; padding:12px 16px; color:#fff; background:#426d4c; font-family:inherit; font-size:14px; font-weight:700; cursor:pointer; transition:background .16s, transform .16s; }
.create-button:hover,.save-button:hover { background:#315b3c; transform:translateY(-1px); }
.create-button span { font-size:20px; line-height:12px; font-weight:400; }
.overview { display:flex; align-items:center; gap:38px; padding:20px 0; border-bottom:1px solid var(--announce-line); }
.overview > div { display:grid; gap:4px; min-width:118px; }
.overview-label { color:var(--announce-muted); font-size:12px; }
.overview strong { font-size:24px; letter-spacing:-.04em; }
.overview p { margin:0 0 0 auto; color:#8b978d; font-size:12px; }
.list-section { padding-top:26px; }
.list-toolbar { display:flex; justify-content:space-between; align-items:center; gap:20px; }
.list-toolbar h2 { margin:0; font-size:20px; letter-spacing:-.03em; }
.list-toolbar p { margin:5px 0 0; color:var(--announce-muted); font-size:13px; }
.search-box { display:flex; align-items:center; gap:8px; width:min(270px, 45vw); border:1px solid var(--announce-line); border-radius:7px; padding:0 11px; color:#7c897e; }
.search-box > span { font-size:23px; }
.search-box input { width:100%; border:0; outline:0; padding:10px 0; background:transparent; font:inherit; font-size:13px; color:var(--announce-ink); }
.filter-row { display:flex; gap:22px; margin-top:23px; border-bottom:1px solid var(--announce-line); }
.filter-tab { position:relative; display:flex; align-items:center; gap:8px; border:0; padding:0 0 11px; color:#79867b; background:none; font-family:inherit; font-size:13px; font-weight:600; cursor:pointer; }
.filter-tab span { color:#8a968c; font-size:11px; }
.filter-tab.selected { color:#355a3c; }
.filter-tab.selected:after { position:absolute; right:0; bottom:-1px; left:0; height:2px; background:#527a59; content:''; }
.announcement-row { display:grid; grid-template-columns:86px minmax(0,1fr) auto; gap:17px; padding:20px 4px; border-bottom:1px solid var(--announce-line); }
.date-rail { display:flex; flex-direction:column; padding-top:2px; color:#35483a; font-weight:700; font-size:13px; }
.date-rail small { margin-top:3px; color:#8a968c; font-size:11px; font-weight:500; }
.item-meta { display:flex; align-items:center; gap:7px; color:#7e8a80; font-size:11px; }
.item-meta i { color:#a7b0a8; font-style:normal; }
.status-dot { width:7px; height:7px; border-radius:50%; background:#b3bab4; }
.status-dot.is-live { background:#5f9068; }
.announcement-main h3 { margin:7px 0 4px; font-size:16px; line-height:1.35; letter-spacing:-.02em; }
.content-excerpt { display:-webkit-box; overflow:hidden; max-width:76ch; color:#7d887f; font-size:13px; line-height:1.55; -webkit-box-orient:vertical; -webkit-line-clamp:2; }
.row-actions { display:flex; align-items:flex-start; gap:15px; padding-top:18px; }
.text-action { border:0; padding:3px 0; color:#486d4e; background:none; font-family:inherit; font-size:12px; font-weight:650; cursor:pointer; white-space:nowrap; }
.text-action:hover { color:#244c2e; text-decoration:underline; text-underline-offset:3px; }
.danger-action { color:#a14d4d; }
.danger-action:hover { color:#8b3030; }
.empty-state { display:grid; gap:5px; padding:50px 12px; text-align:center; color:var(--announce-muted); font-size:13px; }
.empty-state strong { color:var(--announce-ink); font-size:15px; }
.editor-backdrop { position:fixed; z-index:1000; inset:0; display:grid; place-items:center; padding:24px; background:rgba(26,38,30,.42); backdrop-filter:blur(3px); }
.editor-dialog { display:flex; flex-direction:column; width:min(980px,100%); max-height:min(850px,94vh); overflow:hidden; border:1px solid #dfe7df; border-radius:13px; background:#fff; box-shadow:0 22px 70px rgba(24,38,27,.2); }
.editor-header { display:flex; justify-content:space-between; align-items:center; padding:21px 26px 18px; border-bottom:1px solid #e8ede8; }
.editor-header .eyebrow { margin-bottom:6px; font-size:10px; }
.editor-header h2 { margin:0; font-size:22px; letter-spacing:-.035em; }
.close-button { display:grid; place-items:center; width:38px; height:38px; border:1px solid var(--announce-line); border-radius:7px; color:#405346; background:white; font-size:25px; cursor:pointer; }
.editor-body { overflow:auto; padding:23px 26px 25px; }
.editor-fields { display:grid; grid-template-columns:1.7fr 1fr; gap:16px; }
.form-field { display:grid; gap:7px; color:#647368; font-size:12px; font-weight:700; }
.form-field input,.form-field select { width:100%; box-sizing:border-box; height:43px; border:1px solid #dfe7df; border-radius:7px; padding:0 12px; outline:none; color:#2d4033; background:#fff; font-family:inherit; font-size:14px; font-weight:500; }
.form-field input:focus,.form-field select:focus { border-color:#7e9e81; box-shadow:0 0 0 3px rgba(94,135,100,.12); }
.effective-date-field { grid-column:1 / -1; }.form-field small { color:#8b978d; font-size:11px; font-weight:500; }.checkbox-field > span { display:flex; align-items:center; gap:8px; color:#405346; }.checkbox-field input { width:16px; height:16px; accent-color:#426d4c; }.date-range-fields { display:grid; grid-template-columns:repeat(2,minmax(0,260px)); gap:16px; margin-top:12px; }.form-field em { color:#9aa49b; font-size:10px; font-style:normal; font-weight:500; }
.content-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:14px; margin:27px 0 11px; }
.content-heading h3 { margin:0; font-size:15px; }
.content-heading p { margin:4px 0 0; color:#859187; font-size:12px; }
.mode-switch { display:flex; gap:2px; padding:3px; border-radius:7px; background:#f1f4f1; }
.mode-switch button { border:0; border-radius:5px; padding:7px 12px; color:#78857a; background:transparent; font-family:inherit; font-size:12px; font-weight:650; cursor:pointer; }
.mode-switch button.active { color:#304b35; background:white; box-shadow:0 1px 3px rgba(25,40,28,.1); }
.format-toolbar { display:flex; align-items:center; gap:4px; min-height:42px; border:1px solid #dfe7df; border-bottom:0; border-radius:8px 8px 0 0; padding:4px 7px; background:#fafbf9; }
.format-toolbar button { display:grid; place-items:center; min-width:31px; height:30px; border:0; border-radius:5px; color:#4c5d50; background:transparent; font-size:14px; cursor:pointer; }
.format-toolbar button:hover { background:#eaf0e9; }
.format-toolbar select { border:0; padding:6px 7px; color:#4c5d50; background:transparent; font-family:inherit; font-size:12px; font-weight:500; }
.toolbar-divider { width:1px; height:21px; margin:0 4px; background:#dfe5df; }
.rich-editor,.preview-paper { min-height:230px; border:1px solid #dfe7df; border-radius:0 0 8px 8px; padding:17px 18px; color:#344539; font-size:14px; line-height:1.7; outline:none; }
.rich-editor:focus { border-color:#91aa94; box-shadow:inset 0 0 0 1px #91aa94; }
.rich-editor:empty:before { color:#a2aca3; content:attr(data-placeholder); pointer-events:none; }
.editor-hint { margin:8px 0 0; color:#8b978d; font-size:11px; }
.preview-paper { overflow:auto; border-radius:8px; background:#fbfcfa; }
.preview-empty { margin:0; color:#99a39a; }
.editor-footer { display:flex; justify-content:space-between; align-items:center; gap:14px; border-top:1px solid #e8ede8; padding:15px 26px; }
.editor-footer > span { color:#879287; font-size:11px; }
.editor-footer > div { display:flex; gap:9px; }
.editor-save-status { display:grid; gap:6px; padding:0 26px 11px; }
.editor-save-progress { height:5px; overflow:hidden; border-radius:999px; background:#e6eee4; }
.editor-save-progress > span { display:block; width:100%; height:100%; border-radius:inherit; background:linear-gradient(90deg,#426d4c,#8aaa75); transform:scaleX(0); transform-origin:left; animation:announcement-save-progress 1.1s ease-out forwards; }
.editor-save-status p { color:#527657; font-size:11px; font-weight:650; }
.editor-footer button:disabled,.close-button:disabled { opacity:.7; cursor:wait; }
.announcement-save-spinner { width:13px; height:13px; margin-left:7px !important; border:2px solid rgb(255 255 255 / 45%); border-top-color:#fff; border-radius:50%; vertical-align:middle; animation:announcement-save-spin .65s linear infinite; }
@keyframes announcement-save-progress { to { transform:scaleX(1); } }
@keyframes announcement-save-spin { to { transform:rotate(360deg); } }
.cancel-button { border:1px solid #dfe7df; border-radius:7px; padding:10px 15px; color:#536357; background:white; font-family:inherit; font-size:13px; font-weight:650; cursor:pointer; }
.save-button { border-radius:7px; padding:10px 14px; font-size:13px; }
.save-button span { margin-left:4px; font-size:17px; }
.editor-footer .save-button > span:first-child { margin-left:0; font-size:13px; }
.editor-footer .save-button > .announcement-save-spinner { font-size:0; }
.visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; }
.content-excerpt :deep(p) { margin:0; }
.content-excerpt :deep(img) { display:none; }
.rich-editor :deep(img),.rich-preview :deep(img) { display:block; max-width:100%; max-height:360px; margin:12px 0; border-radius:7px; object-fit:contain; }
.rich-editor :deep(blockquote),.rich-preview :deep(blockquote) { margin:10px 0; border-left:3px solid #78947b; padding:4px 12px; color:#68796b; }
.rich-preview :deep(h2),.rich-preview :deep(h3) { margin:10px 0 6px; }
.rich-preview :deep(ul),.rich-preview :deep(ol) { padding-left:22px; }
.rich-preview :deep(a) { color:#426d4c; text-decoration:underline; }
.publish-backdrop { position:fixed; z-index:1100; inset:0; display:grid; place-items:center; padding:24px; background:rgba(26,38,30,.42); backdrop-filter:blur(3px); }.publish-dialog { display:grid; width:min(520px,100%); gap:12px; border:1px solid #dfe7df; border-radius:13px; padding:25px; background:#fff; box-shadow:0 22px 70px rgba(24,38,27,.2); }.publish-dialog .eyebrow { margin-bottom:0; font-size:10px; }.publish-dialog h2 { margin:0; font-size:22px; letter-spacing:-.035em; }.publish-copy { margin:0 0 5px; color:#78877b; font-size:13px; line-height:1.55; }.publish-range-fields { margin-top:0; }.publish-preview { display:grid; gap:4px; border:1px solid #dfe9df; border-radius:8px; padding:11px; background:#f6faf5; }.publish-preview span { color:#536557; font-size:12px; }.publish-preview strong { color:#426d4c; font-size:13px; }.publish-actions { display:flex; justify-content:flex-end; gap:9px; margin-top:7px; }
.publish-dialog .editor-save-status { padding:0; }
.publish-actions button:disabled { opacity:.7; cursor:wait; }
.publish-actions .save-button > span:first-child { margin-left:0; font-size:13px; }
.publish-actions .save-button > .announcement-save-spinner { font-size:0; }
.delete-button:disabled { opacity:.7; cursor:wait; }
.delete-button .announcement-save-spinner { display:inline-block; margin-left:7px; }
.delete-dialog .publish-preview { border-color:#f0dede; background:#fff8f8; }.delete-dialog .publish-preview strong { color:#8b3030; }.delete-button { border:0; border-radius:7px; padding:10px 15px; color:#fff; background:#a14d4d; font-family:inherit; font-size:13px; font-weight:700; cursor:pointer; }.delete-button:hover { background:#8b3030; }
@media (max-width:700px) {
  .page-head { align-items:flex-start; flex-direction:column; }
  .create-button { width:100%; justify-content:center; }
  .overview { gap:20px; flex-wrap:wrap; }
  .overview p { width:100%; margin:0; }
  .list-toolbar { align-items:flex-start; flex-direction:column; }
  .search-box { width:100%; box-sizing:border-box; }
  .announcement-row { grid-template-columns:58px minmax(0,1fr); gap:11px; }
  .row-actions { grid-column:2; padding-top:0; }
  .editor-backdrop { padding:0; }
  .editor-dialog { width:100%; max-height:100dvh; height:100%; border:0; border-radius:0; }
  .editor-header,.editor-body { padding-right:17px; padding-left:17px; }
  .editor-fields { grid-template-columns:1fr; }
  .date-range-fields { grid-template-columns:1fr; }
  .content-heading { align-items:flex-start; flex-direction:column; }
  .editor-footer { align-items:stretch; flex-direction:column; padding:14px 17px; }
  .editor-footer > div { justify-content:flex-end; }
  .editor-save-status { padding:0 17px 10px; }
  .format-toolbar { flex-wrap:wrap; }
}
</style>
