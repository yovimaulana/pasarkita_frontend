<script setup>
import { computed, ref, watch } from 'vue'
import { db } from '@/services/store'
import { toast } from '@/composables/useToast'
import Modal from '@/components/Modal.vue'
const name = ref('')
const unit = ref('kg')
const category = ref(db.kategoriKomoditas[0] || '')
const newCategory = ref('')
const search = ref('')
const selectedCategory = ref('Semua kategori')
const editingItem = ref(null)
const editName = ref('')
const editUnit = ref('')
const editCategory = ref('')
const deleteTarget = ref(null)
const editingCategory = ref(null)
const editCategoryName = ref('')
const deleteCategoryTarget = ref(null)
const replacementCategory = ref('')
const page = ref(1)
const pageSize = ref(8)
const categoryOptions = computed(() => [...new Set([...db.kategoriKomoditas, ...db.komoditas.map(item => item.kat).filter(Boolean)])])
const categoryCount = computed(() => categoryOptions.value.length)
const replacementOptions = computed(() => categoryOptions.value.filter(item => item !== deleteCategoryTarget.value))
const categoryUsage = value => db.komoditas.filter(item => item.kat === value).length
const visibleItems = computed(() => {
  const term = search.value.trim().toLocaleLowerCase('id')
  return db.komoditas.map((item, index) => ({ item, index })).filter(({ item }) =>
    (selectedCategory.value === 'Semua kategori' || item.kat === selectedCategory.value) &&
    (!term || [item.nama, item.kat, item.satuan].some(value => String(value || '').toLocaleLowerCase('id').includes(term)))
  )
})
const totalPages = computed(() => Math.max(1, Math.ceil(visibleItems.value.length / pageSize.value)))
const paginatedItems = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return visibleItems.value.slice(start, start + pageSize.value)
})
const rangeStart = computed(() => visibleItems.value.length ? (page.value - 1) * pageSize.value + 1 : 0)
const rangeEnd = computed(() => Math.min(page.value * pageSize.value, visibleItems.value.length))
watch([search, selectedCategory, pageSize], () => { page.value = 1 })
watch(totalPages, value => { if (page.value > value) page.value = value })
const isDuplicate = (value, except = null) => db.komoditas.some(item =>
  item !== except && String(item.nama || '').trim().toLocaleLowerCase('id') === value.trim().toLocaleLowerCase('id')
)
const addItem = () => {
  const cleanName = name.value.trim()
  const cleanUnit = unit.value.trim().toLocaleLowerCase('id')
  if (!cleanName) return toast('Nama komoditas wajib diisi.', 'err')
  if (!cleanUnit) return toast('Satuan komoditas wajib diisi.', 'err')
  if (!category.value) return toast('Pilih kategori komoditas.', 'err')
  if (isDuplicate(cleanName)) return toast('Komoditas dengan nama tersebut sudah tersedia.', 'err')
  db.komoditas.push({ nama: cleanName, kat: category.value, satuan: cleanUnit })
  page.value = totalPages.value
  name.value = ''
  unit.value = 'kg'
  toast('Komoditas berhasil ditambahkan.')
}
const addCategory = () => {
  const cleanName = newCategory.value.trim()
  if (!cleanName) return toast('Nama kategori wajib diisi.', 'err')
  if (categoryOptions.value.some(item => item.toLocaleLowerCase('id') === cleanName.toLocaleLowerCase('id'))) return toast('Kategori tersebut sudah tersedia.', 'err')
  db.kategoriKomoditas.push(cleanName)
  category.value = cleanName
  newCategory.value = ''
  toast('Kategori berhasil ditambahkan.')
}
const beginCategoryEdit = value => { editingCategory.value = value; editCategoryName.value = value }
const cancelCategoryEdit = () => { editingCategory.value = null; editCategoryName.value = '' }
const saveCategoryEdit = previousName => {
  const cleanName = editCategoryName.value.trim()
  if (!cleanName) return toast('Nama kategori wajib diisi.', 'err')
  if (categoryOptions.value.some(item => item !== previousName && item.toLocaleLowerCase('id') === cleanName.toLocaleLowerCase('id'))) return toast('Kategori tersebut sudah tersedia.', 'err')
  const index = db.kategoriKomoditas.indexOf(previousName)
  if (index !== -1) db.kategoriKomoditas[index] = cleanName
  db.komoditas.forEach(item => { if (item.kat === previousName) item.kat = cleanName })
  if (category.value === previousName) category.value = cleanName
  if (selectedCategory.value === previousName) selectedCategory.value = cleanName
  cancelCategoryEdit()
  toast('Kategori berhasil diperbarui.')
}
const requestCategoryDelete = value => {
  deleteCategoryTarget.value = value
  replacementCategory.value = replacementOptions.value[0] || ''
}
const closeDeleteModal = () => { deleteTarget.value = null; deleteCategoryTarget.value = null }
const confirmDeleteCategory = () => {
  const target = deleteCategoryTarget.value
  if (!target) return
  if (!replacementOptions.value.length) return toast('Katalog harus memiliki minimal satu kategori.', 'err')
  if (categoryUsage(target) && !replacementCategory.value) return toast('Pilih kategori pengganti untuk komoditas terkait.', 'err')
  db.komoditas.forEach(item => { if (item.kat === target) item.kat = replacementCategory.value })
  const index = db.kategoriKomoditas.indexOf(target)
  if (index !== -1) db.kategoriKomoditas.splice(index, 1)
  if (category.value === target) category.value = replacementCategory.value
  if (selectedCategory.value === target) selectedCategory.value = 'Semua kategori'
  if (editingCategory.value === target) cancelCategoryEdit()
  toast('Kategori berhasil dihapus.')
  deleteCategoryTarget.value = null
}
const beginEdit = item => { editingItem.value = item; editName.value = item.nama; editUnit.value = item.satuan || 'kg'; editCategory.value = item.kat }
const cancelEdit = () => { editingItem.value = null; editName.value = ''; editUnit.value = ''; editCategory.value = '' }
const saveEdit = item => {
  const cleanName = editName.value.trim()
  const cleanUnit = editUnit.value.trim().toLocaleLowerCase('id')
  if (!cleanName) return toast('Nama komoditas wajib diisi.', 'err')
  if (!cleanUnit) return toast('Satuan komoditas wajib diisi.', 'err')
  if (!editCategory.value) return toast('Pilih kategori komoditas.', 'err')
  if (isDuplicate(cleanName, item)) return toast('Komoditas dengan nama tersebut sudah tersedia.', 'err')
  item.nama = cleanName
  item.satuan = cleanUnit
  item.kat = editCategory.value
  cancelEdit()
  toast('Perubahan komoditas disimpan.')
}
const confirmDelete = () => {
  if (!deleteTarget.value) return
  const index = db.komoditas.indexOf(deleteTarget.value)
  if (index !== -1) db.komoditas.splice(index, 1)
  if (editingItem.value === deleteTarget.value) cancelEdit()
  toast('Komoditas berhasil dihapus.')
  deleteTarget.value = null
}
</script>
<template>
  <main class="commodity-page">
    <header class="commodity-heading"><div><p class="page-eyebrow"><span></span> KATALOG PASAR</p><h1>Komoditas pasar</h1><p>Kelola nama dan kategori barang yang tersedia di pasar.</p></div><div class="catalog-count" aria-label="Ringkasan katalog"><div><strong>{{ db.komoditas.length }}</strong><span>komoditas</span></div><i aria-hidden="true"></i><div><strong>{{ categoryCount }}</strong><span>kategori aktif</span></div></div></header>
    <section class="category-panel" aria-labelledby="category-heading">
      <header class="category-panel-heading"><div><p class="panel-kicker">PENGELOLAAN KATEGORI</p><h2 id="category-heading">Kategori komoditas</h2><p>Atur kelompok barang. Saat kategori yang masih dipakai dihapus, komoditasnya dapat dipindahkan ke kategori lain.</p></div><span class="result-count">{{ categoryOptions.length }} kategori</span></header>
      <form class="category-add-form" @submit.prevent="addCategory"><label class="visually-hidden" for="new-category-name">Nama kategori baru</label><input id="new-category-name" v-model="newCategory" type="text" maxlength="60" placeholder="Nama kategori baru"><button type="submit">Tambah kategori <span aria-hidden="true">＋</span></button></form>
      <div class="category-list">
        <article v-for="(item, categoryIndex) in categoryOptions" :key="item" class="category-row">
          <template v-if="editingCategory === item"><label class="visually-hidden" :for="'category-edit-' + categoryIndex">Nama kategori</label><input :id="'category-edit-' + categoryIndex" v-model="editCategoryName" class="edit-input" maxlength="60" @keyup.enter="saveCategoryEdit(item)"><div class="category-row-actions"><button class="row-action save-row-action" type="button" @click="saveCategoryEdit(item)">Simpan</button><button class="row-action" type="button" @click="cancelCategoryEdit">Batal</button></div></template>
          <template v-else><div class="category-row-info"><strong>{{ item }}</strong><span>{{ categoryUsage(item) }} komoditas</span></div><div class="category-row-actions"><button class="row-action" type="button" @click="beginCategoryEdit(item)">Ubah</button><button class="row-action delete-row-action" type="button" @click="requestCategoryDelete(item)">Hapus</button></div></template>
        </article>
      </div>
    </section>
    <div class="catalog-layout">
      <section class="add-panel" aria-labelledby="add-heading">
        <header><p class="panel-kicker">TAMBAH KE KATALOG</p><h2 id="add-heading">Komoditas baru</h2><p>Masukkan nama dan pilih kelompok barangnya.</p></header>
        <form class="add-form" @submit.prevent="addItem"><label class="field-label" for="commodity-name">Nama komoditas</label><input id="commodity-name" v-model="name" type="text" maxlength="80" placeholder="Contoh: Cabai rawit hijau" autocomplete="off"><label class="field-label" for="commodity-unit">Satuan</label><input id="commodity-unit" v-model="unit" type="text" maxlength="20" placeholder="Contoh: kg, ons, ikat" autocomplete="off" required><small class="field-help">Masukkan satuan harga atau penjualan, misalnya kg, ons, liter, atau ikat.</small><label class="field-label" for="commodity-category">Kategori</label><select id="commodity-category" v-model="category"><option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option></select><button class="add-button" type="submit">Tambah komoditas <span aria-hidden="true">＋</span></button></form>
      </section>
      <section class="catalog-panel" aria-labelledby="catalog-heading">
        <header class="catalog-panel-heading"><div><h2 id="catalog-heading">Daftar komoditas</h2><p>Perbarui data katalog yang digunakan di seluruh halaman pasar.</p></div><span class="result-count">{{ visibleItems.length }} dari {{ db.komoditas.length }}</span></header>
        <div class="catalog-controls"><label class="catalog-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.7"></circle><path d="m13 13 4 4"></path></svg><input v-model="search" type="search" placeholder="Cari komoditas atau kategori…" aria-label="Cari komoditas"></label><label class="category-filter"><span>Kelompok</span><select v-model="selectedCategory" aria-label="Filter kategori"><option>Semua kategori</option><option v-for="item in categoryOptions" :key="item" :value="item">{{ item }}</option></select></label></div>
        <div v-if="visibleItems.length" class="catalog-table-wrap"><table class="catalog-table">
          <thead><tr><th scope="col">Nama komoditas</th><th scope="col">Satuan</th><th scope="col">Kategori</th><th scope="col" class="actions-heading">Tindakan</th></tr></thead>
          <tbody><tr v-for="{ item, index } in paginatedItems" :key="item.nama + index" :class="{ editing: editingItem === item }">
            <template v-if="editingItem === item"><td><label class="visually-hidden" :for="'edit-name-' + index">Nama komoditas</label><input :id="'edit-name-' + index" v-model="editName" class="edit-input" maxlength="80" @keyup.enter="saveEdit(item)"></td><td><label class="visually-hidden" :for="'edit-unit-' + index">Satuan komoditas</label><input :id="'edit-unit-' + index" v-model="editUnit" class="edit-input" maxlength="20" placeholder="kg, ons, ikat" @keyup.enter="saveEdit(item)"></td><td><label class="visually-hidden" :for="'edit-category-' + index">Kategori</label><select :id="'edit-category-' + index" v-model="editCategory" class="edit-input"><option v-for="option in categoryOptions" :key="option" :value="option">{{ option }}</option></select></td><td class="row-actions"><button class="row-action save-row-action" type="button" @click="saveEdit(item)">Simpan</button><button class="row-action" type="button" @click="cancelEdit">Batal</button></td></template>
            <template v-else><td><strong class="commodity-name">{{ item.nama }}</strong></td><td><span class="unit-name">{{ item.satuan || 'kg' }}</span></td><td><span class="category-name">{{ item.kat }}</span></td><td class="row-actions"><button class="row-action" type="button" @click="beginEdit(item)">Ubah</button><button class="row-action delete-row-action" type="button" @click="deleteTarget = item">Hapus</button></td></template>
          </tr></tbody>
        </table></div>
        <footer v-if="visibleItems.length" class="catalog-pagination">
          <span>Menampilkan {{ rangeStart }}–{{ rangeEnd }} dari {{ visibleItems.length }} komoditas</span>
          <div class="pagination-controls">
            <label><span>Baris</span><select v-model.number="pageSize" aria-label="Jumlah baris per halaman"><option :value="8">8</option><option :value="12">12</option><option :value="20">20</option></select></label>
            <button type="button" :disabled="page <= 1" aria-label="Halaman sebelumnya" @click="page--">‹</button>
            <span class="page-indicator">Halaman {{ page }} dari {{ totalPages }}</span>
            <button type="button" :disabled="page >= totalPages" aria-label="Halaman berikutnya" @click="page++">›</button>
          </div>
        </footer>
        <div v-else class="catalog-empty"><strong>{{ db.komoditas.length ? 'Komoditas tidak ditemukan' : 'Katalog masih kosong' }}</strong><p>{{ db.komoditas.length ? 'Ubah kata kunci atau pilih kategori lain.' : 'Tambahkan komoditas pertama melalui formulir di samping.' }}</p><button v-if="search || selectedCategory !== 'Semua kategori'" type="button" @click="search = ''; selectedCategory = 'Semua kategori'">Atur ulang pencarian</button></div>
      </section>
    </div>
  </main>
  <Modal :open="!!deleteTarget || !!deleteCategoryTarget" :title="deleteCategoryTarget ? 'Hapus kategori?' : 'Hapus komoditas?'" @close="closeDeleteModal">
    <div v-if="deleteCategoryTarget" class="delete-confirmation">
      <p>Kategori <strong>{{ deleteCategoryTarget }}</strong> digunakan oleh {{ categoryUsage(deleteCategoryTarget) }} komoditas.{{ categoryUsage(deleteCategoryTarget) ? ' Pilih kategori pengganti agar data barang tetap terkelompok.' : ' Kategori ini akan dihapus dari katalog.' }}</p>
      <label v-if="categoryUsage(deleteCategoryTarget) && replacementOptions.length" class="replacement-field"><span>Pindahkan komoditas ke</span><select v-model="replacementCategory"><option v-for="option in replacementOptions" :key="option" :value="option">{{ option }}</option></select></label>
      <p v-if="!replacementOptions.length" class="delete-note">Katalog harus memiliki minimal satu kategori.</p>
      <footer><button type="button" @click="closeDeleteModal">Batal</button><button class="confirm-delete" type="button" :disabled="!replacementOptions.length" @click="confirmDeleteCategory">Hapus kategori</button></footer>
    </div>
    <div v-else-if="deleteTarget" class="delete-confirmation"><p>Komoditas <strong>{{ deleteTarget.nama }}</strong> akan dihapus dari katalog pasar.</p><footer><button type="button" @click="closeDeleteModal">Batal</button><button class="confirm-delete" type="button" @click="confirmDelete">Hapus komoditas</button></footer></div>
  </Modal>
</template>
<style scoped>
.commodity-page { --ink:#293c2e; --line:#e3e9e1; --green:#496c4d; display:grid; gap:20px; width:100%; max-width:1240px; margin:0 auto; }
.commodity-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:20px; }
.page-eyebrow,.panel-kicker { display:flex; align-items:center; gap:8px; margin:0 0 7px; color:#6e806f; font-size:.65rem; font-weight:750; letter-spacing:.11em; }
.page-eyebrow>span { width:7px; height:7px; border-radius:50%; background:#719270; }
.commodity-heading h1 { margin:0; color:var(--ink); font-size:clamp(1.8rem,3vw,2.35rem); }.commodity-heading>div:first-child>p:last-child { margin-top:6px; color:#778479; font-size:.82rem; }
.catalog-count { display:flex; align-items:center; gap:15px; padding:10px 13px; border:1px solid var(--line); border-radius:9px; background:#fff; }.catalog-count>div { display:grid; gap:2px; }.catalog-count strong { color:#3c5140; font-size:1.02rem; font-variant-numeric:tabular-nums; }.catalog-count span { color:#849085; font-size:.63rem; }.catalog-count i { width:1px; height:29px; background:#e8ede6; }
.catalog-layout { display:grid; grid-template-columns:minmax(230px,290px) minmax(0,1fr); align-items:start; gap:16px; }.add-panel,.catalog-panel { min-width:0; border:1px solid var(--line); border-radius:12px; background:#fff; }.add-panel { padding:17px; background:#f9fbf8; }.catalog-panel { overflow:hidden; }
.panel-kicker { margin-bottom:6px; font-size:.56rem; }.add-panel h2,.catalog-panel h2 { color:#354a38; font-size:1rem; }.add-panel header>p:last-child,.catalog-panel-heading p { margin-top:5px; color:#849085; font-size:.68rem; line-height:1.45; }
.add-form { display:grid; gap:7px; margin-top:17px; }.field-label { margin-top:5px; color:#647266; font-size:.66rem; font-weight:650; }.field-help { margin-top:-3px; color:#879287; font-size:.62rem; line-height:1.45; }
.add-form input,.add-form select,.edit-input { width:100%; min-height:37px; padding:8px 9px; border:1px solid #dfe6dd; border-radius:7px; outline:none; background:#fff; color:#3c4f3e; font:inherit; font-size:.7rem; }.add-form input:focus,.add-form select:focus,.edit-input:focus { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }
.add-button { display:flex; min-height:37px; align-items:center; justify-content:space-between; gap:8px; margin-top:7px; padding:7px 10px; border:1px solid var(--green); border-radius:7px; background:var(--green); color:#fff; font-size:.69rem; font-weight:650; transition:background .14s ease; }.add-button:hover { background:#3e6042; }
.catalog-panel-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; padding:16px 17px 12px; }.result-count { padding:4px 7px; border-radius:5px; background:#f1f4ef; color:#718071; font-size:.62rem; white-space:nowrap; }
.catalog-controls { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:0 17px 12px; border-bottom:1px solid #edf0eb; }.catalog-search { display:flex; width:min(100%,320px); min-height:35px; align-items:center; gap:7px; padding:0 9px; border:1px solid #e1e6df; border-radius:7px; background:#fff; }.catalog-search:focus-within { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.catalog-search svg { width:15px; height:15px; flex:none; fill:none; stroke:#879187; stroke-width:1.6; stroke-linecap:round; }.catalog-search input { width:100%; min-width:0; border:0; outline:0; background:transparent; color:#3b4d3d; font-size:.68rem; }
.category-filter { display:flex; align-items:center; gap:7px; }.category-filter>span { color:#8b958b; font-size:.63rem; }.category-filter select { max-width:190px; min-height:35px; padding:6px 25px 6px 8px; border:1px solid #e1e6df; border-radius:7px; background:#fff; color:#58695a; font-size:.66rem; }
.catalog-table-wrap { overflow-x:auto; }.catalog-table { width:100%; border-collapse:collapse; text-align:left; }.catalog-table th { padding:9px 12px; color:#899389; font-size:.61rem; font-weight:600; }.catalog-table td { padding:8px 12px; border-top:1px solid #edf0eb; color:#4c5e4e; font-size:.7rem; }.catalog-table tbody tr:hover { background:#fafcf9; }.catalog-table tbody tr.editing { background:#f7faf6; }
.catalog-pagination { display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:51px; padding:8px 13px; border-top:1px solid #edf0eb; color:#7e897f; font-size:.63rem; }.pagination-controls { display:flex; align-items:center; gap:6px; }.pagination-controls > label { display:flex; align-items:center; gap:5px; margin-right:5px; color:#879187; }.pagination-controls select { min-height:28px; padding:3px 6px; border:1px solid #e1e6df; border-radius:5px; background:#fff; color:#59695a; font-size:.62rem; }.pagination-controls > button { display:grid; width:28px; height:28px; place-items:center; border:1px solid #e1e7df; border-radius:6px; background:#fff; color:#557456; font-size:1rem; }.pagination-controls > button:hover:not(:disabled) { background:#f4f8f2; }.pagination-controls > button:disabled { color:#b0b8af; cursor:not-allowed; }.page-indicator { min-width:88px; color:#647266; text-align:center; font-variant-numeric:tabular-nums; }
.commodity-name { color:#384b3b; font-size:.72rem; font-weight:650; }.unit-name { display:inline-flex; border-radius:5px; padding:4px 7px; color:#4d7653; background:#eef5ed; font-size:.66rem; font-weight:700; }.category-name { color:#758176; font-size:.66rem; }.actions-heading { width:145px; text-align:right; }.row-actions { display:flex; justify-content:flex-end; gap:5px; white-space:nowrap; }
.row-action { min-height:28px; padding:4px 7px; border:1px solid transparent; border-radius:5px; background:transparent; color:#5f795f; font-size:.63rem; font-weight:650; transition:background .14s ease; }.row-action:hover { border-color:#e0e8dd; background:#f5f8f3; }.row-action.save-row-action { border-color:#dce8da; background:#f2f7f0; color:#4b704e; }.row-action.delete-row-action { color:#927064; }.edit-input { min-height:32px; padding:5px 7px; font-size:.66rem; }
.catalog-empty { display:grid; justify-items:center; gap:6px; padding:38px 16px; text-align:center; }.catalog-empty strong { color:#48594a; font-size:.81rem; }.catalog-empty p { color:#859085; font-size:.67rem; }.catalog-empty button { padding:5px 8px; border:1px solid #e1e8df; border-radius:6px; background:#fff; color:#5a775d; font-size:.64rem; }
.category-panel { overflow:hidden; border:1px solid var(--line); border-radius:12px; background:#fff; }.category-panel-heading { display:flex; align-items:flex-end; justify-content:space-between; gap:12px; padding:16px 17px 12px; border-bottom:1px solid #edf0eb; }.category-panel-heading h2 { color:#354a38; font-size:1rem; }.category-panel-heading > div > p:last-child { max-width:78ch; margin-top:5px; color:#849085; font-size:.67rem; line-height:1.45; }
.category-add-form { display:flex; gap:8px; padding:12px 17px; border-bottom:1px solid #edf0eb; background:#fafbf9; }.category-add-form input { width:min(100%,340px); min-height:35px; padding:7px 9px; border:1px solid #dfe6dd; border-radius:7px; outline:0; background:#fff; color:#3c4f3e; font-size:.69rem; }.category-add-form input:focus,.replacement-field select:focus { border-color:#8da98b; box-shadow:0 0 0 3px #edf4eb; }.category-add-form button { display:flex; min-height:35px; align-items:center; gap:7px; padding:6px 10px; border:1px solid #dce8da; border-radius:7px; background:#f2f7f0; color:#4e714f; font-size:.67rem; font-weight:650; }
.category-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:0 20px; padding:0 17px; }.category-row { display:flex; min-width:0; min-height:52px; align-items:center; justify-content:space-between; gap:10px; border-bottom:1px solid #edf0eb; }.category-row-info { display:grid; min-width:0; gap:3px; }.category-row-info strong { overflow:hidden; color:#475849; font-size:.69rem; font-weight:650; text-overflow:ellipsis; white-space:nowrap; }.category-row-info span { color:#8c968d; font-size:.59rem; }.category-row-actions { display:flex; flex:none; gap:3px; }.category-row > .edit-input { max-width:280px; }
.visually-hidden { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; clip-path:inset(50%); }.delete-confirmation { display:grid; gap:15px; }.delete-confirmation p { color:#657266; font-size:.76rem; line-height:1.5; }.delete-confirmation strong { color:#3f5141; }.delete-confirmation footer { display:flex; justify-content:flex-end; gap:7px; }.delete-confirmation button { min-height:35px; padding:6px 10px; border:1px solid #e0e6de; border-radius:7px; background:#fff; color:#667467; font-size:.68rem; font-weight:650; }.delete-confirmation .confirm-delete { border-color:#a96d5d; background:#a96d5d; color:#fff; }
.delete-confirmation .confirm-delete:disabled { cursor:not-allowed; opacity:.5; }.replacement-field { display:grid; gap:5px; color:#687669; font-size:.66rem; }.replacement-field select { min-height:35px; padding:6px 8px; border:1px solid #dfe6dd; border-radius:7px; outline:0; background:#fff; color:#3c4f3e; font-size:.69rem; }.delete-note { color:#927064 !important; }
@media (max-width:860px) { .catalog-layout { grid-template-columns:minmax(215px,250px) minmax(0,1fr); gap:12px; }.catalog-panel-heading,.catalog-controls { padding-inline:12px; }.catalog-table th,.catalog-table td { padding-inline:9px; } }
@media (max-width:680px) { .commodity-page { gap:15px; }.commodity-heading { align-items:flex-start; flex-direction:column; gap:13px; }.catalog-layout { grid-template-columns:1fr; }.add-panel { padding:14px; }.catalog-panel-heading,.category-panel-heading { align-items:flex-start; padding:14px 12px 10px; }.catalog-controls { align-items:stretch; flex-direction:column; padding:0 12px 11px; }.catalog-search { width:100%; }.category-filter { justify-content:space-between; }.category-filter select { flex:1; max-width:none; }.catalog-table { min-width:490px; }.category-add-form { padding-inline:12px; }.category-add-form input { flex:1; min-width:0; }.category-list { grid-template-columns:1fr; padding-inline:12px; }.catalog-pagination { align-items:flex-start; flex-direction:column; }.pagination-controls { width:100%; justify-content:flex-end; }.pagination-controls > label { margin-right:auto; } }
@media (prefers-reduced-motion:reduce) { .add-button,.row-action { transition:none; } }
</style>
