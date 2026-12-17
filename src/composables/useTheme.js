import { ref, watch } from 'vue'

const STORAGE_KEY = 'pasarkita-color-theme'

export const THEME_PRESETS = [
  {
    id: 'default',
    label: 'Default terang',
    description: 'Tema PasarKita saat ini.',
    colors: ['#f6f7f2', '#ffffff', '#39744f', '#26372d']
  },
  {
    id: 'emerald-dark',
    label: 'Deep Charcoal + Emerald',
    description: 'Latar charcoal dengan aksen emerald.',
    colors: ['#121212', '#1e1e22', '#10b981', '#f4f4f5'] // taste-skill-ignore: user-specified palette.
  }
]

const themePresetIds = new Set(THEME_PRESETS.map(preset => preset.id))
const storedThemePreset = localStorage.getItem(STORAGE_KEY)

export const themePreset = ref(
  themePresetIds.has(storedThemePreset) ? storedThemePreset : 'default'
)

const applyThemePreset = preset => {
  if (preset === 'default') {
    delete document.documentElement.dataset.colorTheme
    return
  }

  document.documentElement.dataset.colorTheme = preset
}

applyThemePreset(themePreset.value)

watch(themePreset, preset => {
  applyThemePreset(preset)
  localStorage.setItem(STORAGE_KEY, preset)
}, { flush: 'sync' })
