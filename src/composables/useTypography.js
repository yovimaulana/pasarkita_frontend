import { ref, watch } from 'vue'

const STORAGE_KEY = 'pasarkita-font-preset'
const FONT_SIZE_STORAGE_KEY = 'pasarkita-font-size-preset'
export const FONT_PRESETS = [
  { id: 'default', label: 'Nunito Sans + Poppins', body: 'Nunito Sans', heading: 'Poppins' },
  { id: 'classic', label: 'Instrument Sans + Bricolage Grotesque', body: 'Instrument Sans', heading: 'Bricolage Grotesque' },
  { id: 'alternate', label: 'Open Sans + Montserrat', body: 'Open Sans', heading: 'Montserrat' },
  { id: 'plus-jakarta', label: 'Inter + Plus Jakarta Sans', body: 'Inter', heading: 'Plus Jakarta Sans' }
]
const presetIds = new Set(FONT_PRESETS.map(preset => preset.id))
const storedPreset = localStorage.getItem(STORAGE_KEY)
export const FONT_SIZE_PRESETS = [
  { id: 'small', label: 'Kecil', scale: '90%' },
  { id: 'default', label: 'Standar', scale: '100%' },
  { id: 'large', label: 'Besar', scale: '110%' }
]
const fontSizePresetIds = new Set(FONT_SIZE_PRESETS.map(preset => preset.id))
const storedFontSizePreset = localStorage.getItem(FONT_SIZE_STORAGE_KEY)

export const fontPreset = ref(presetIds.has(storedPreset) ? storedPreset : 'default')
export const fontSizePreset = ref(fontSizePresetIds.has(storedFontSizePreset) ? storedFontSizePreset : 'default')

const applyFontPreset = preset => {
  if (preset !== 'default') {
    document.documentElement.dataset.fontPreset = preset
    return
  }

  delete document.documentElement.dataset.fontPreset
}

applyFontPreset(fontPreset.value)

watch(fontPreset, preset => {
  applyFontPreset(preset)
  localStorage.setItem(STORAGE_KEY, preset)
}, { flush: 'sync' })

const applyFontSizePreset = preset => {
  if (preset === 'default') {
    delete document.documentElement.dataset.fontSize
    return
  }

  document.documentElement.dataset.fontSize = preset
}

applyFontSizePreset(fontSizePreset.value)

watch(fontSizePreset, preset => {
  applyFontSizePreset(preset)
  localStorage.setItem(FONT_SIZE_STORAGE_KEY, preset)
}, { flush: 'sync' })
