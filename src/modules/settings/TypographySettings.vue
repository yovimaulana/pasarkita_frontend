<script setup>
import { FONT_PRESETS, FONT_SIZE_PRESETS, fontPreset, fontSizePreset } from '@/composables/useTypography'
import { THEME_PRESETS, themePreset } from '@/composables/useTheme'
</script>

<template>
  <div class="typography-page">
    <header class="typography-heading">
      <h1>Preferensi tampilan</h1>
      <p>Atur font, ukuran teks, dan tema yang digunakan di PasarKita.</p>
    </header>

    <section class="typography-section" aria-labelledby="font-pair-title">
      <div class="section-description">
        <h2 id="font-pair-title">Pasangan font</h2>
        <p>Pilih satu pasangan untuk mengubah teks isi dan judul di seluruh halaman.</p>
      </div>

      <div class="font-panel">
        <fieldset class="font-options">
          <legend>Pilih pasangan font</legend>
          <div class="font-options-grid">
            <label
              v-for="preset in FONT_PRESETS"
              :key="preset.id"
              class="font-option"
              :class="{ selected: fontPreset === preset.id }"
            >
              <input v-model="fontPreset" type="radio" name="font-preset" :value="preset.id">
              <span class="font-option-content">
                <span class="font-option-title">
                  <strong>{{ preset.label }}</strong>
                  <span v-if="fontPreset === preset.id" class="font-status">Aktif</span>
                </span>
                <span class="font-option-families">
                  <span class="font-option-family">
                    <span>Teks isi</span>
                    <strong>{{ preset.body }}</strong>
                  </span>
                  <span class="font-option-family">
                    <span>Judul</span>
                    <strong>{{ preset.heading }}</strong>
                  </span>
                </span>
              </span>
            </label>
          </div>
        </fieldset>
        <p class="font-save-note">Pilihan langsung diterapkan dan disimpan di browser ini.</p>

        <div class="font-preview" aria-live="polite">
          <span class="font-role-label">Pratinjau</span>
          <h2>Pasar yang lebih mudah dijelajahi</h2>
          <p>Temukan lapak, pantau harga harian, dan dapatkan informasi pasar dalam satu tempat.</p>
        </div>
      </div>
    </section>

    <section class="typography-section size-section" aria-labelledby="font-size-title">
      <div class="section-description">
        <h2 id="font-size-title">Ukuran teks</h2>
        <p>Sesuaikan skala teks agar lebih nyaman dibaca di seluruh halaman.</p>
      </div>
      <div class="font-panel">
        <fieldset class="font-size-options">
          <legend>Pilih ukuran teks</legend>
          <div class="font-size-options-grid">
            <label
              v-for="size in FONT_SIZE_PRESETS"
              :key="size.id"
              class="font-size-option"
              :class="{ selected: fontSizePreset === size.id }"
            >
              <input v-model="fontSizePreset" type="radio" name="font-size-preset" :value="size.id">
              <span class="font-size-option-copy">
                <strong>{{ size.label }}</strong>
                <span>{{ size.scale }}</span>
              </span>
              <span v-if="fontSizePreset === size.id" class="font-status">Aktif</span>
            </label>
          </div>
        </fieldset>
        <p class="font-save-note">Ukuran teks langsung diterapkan dan disimpan di browser ini.</p>
      </div>
    </section>

    <section class="typography-section theme-section" aria-labelledby="theme-title">
      <div class="section-description">
        <h2 id="theme-title">Tema aplikasi</h2>
        <p>Pilih tampilan yang nyaman. Tema diterapkan di seluruh halaman.</p>
      </div>
      <div class="font-panel">
        <fieldset class="theme-options">
          <legend>Pilih tema aplikasi</legend>
          <div class="theme-options-grid">
            <label
              v-for="theme in THEME_PRESETS"
              :key="theme.id"
              class="theme-option"
              :class="{ selected: themePreset === theme.id }"
            >
              <input v-model="themePreset" type="radio" name="theme-preset" :value="theme.id">
              <span class="theme-option-content">
                <span class="theme-option-title">
                  <strong>{{ theme.label }}</strong>
                  <span v-if="themePreset === theme.id" class="font-status">Aktif</span>
                </span>
                <span class="theme-swatches" aria-hidden="true">
                  <span
                    v-for="(color, index) in theme.colors"
                    :key="color"
                    :style="{ backgroundColor: color }"
                    :class="{ 'theme-swatch-border': index === 1 }"
                  ></span>
                </span>
                <span class="theme-option-description">{{ theme.description }}</span>
              </span>
            </label>
          </div>
        </fieldset>
        <p class="font-save-note">Tema langsung diterapkan dan disimpan di browser ini.</p>
      </div>
    </section>

    <section class="typography-section coverage-section" aria-labelledby="coverage-title">
      <div class="section-description">
        <h2 id="coverage-title">Berlaku di seluruh situs</h2>
        <p>Pasangan font yang dipilih mengikuti Anda di halaman publik dan setelah masuk.</p>
      </div>
      <div class="coverage-panel">
        <p>Preferensi tampilan diterapkan konsisten pada:</p>
        <ul>
          <li>Judul halaman dan bagian</li>
          <li>Paragraf dan formulir</li>
          <li>Navigasi, tabel, dan informasi</li>
        </ul>
      </div>
    </section>
  </div>
</template>

<style scoped>
.typography-page { width: min(100%, 1152px); margin-inline: auto; }
.typography-heading { margin-bottom: 30px; }
.typography-heading h1 { font-size: 1.75rem; font-weight: 650; letter-spacing: -.025em; }
.typography-heading p { margin-top: 6px; color: var(--ink2); font-size: .9rem; }
.typography-section { display: grid; grid-template-columns: minmax(220px, .65fr) minmax(0, 1fr); align-items: start; gap: 28px; padding-block: 26px; border-top: 1px solid var(--line); }
.section-description { padding-top: 22px; }
.section-description h2 { font-size: 1rem; font-weight: 600; letter-spacing: -.01em; }
.section-description p { max-width: 35ch; margin-top: 8px; color: var(--ink2); font-size: .86rem; line-height: 1.55; }
.font-panel { min-width: 0; padding: 22px; border-radius: 16px; background: var(--raised); }
.font-options { min-width: 0; margin: 0; padding: 0; border: 0; }
.font-options legend { margin-bottom: 12px; color: var(--ink-strong); font-size: .9rem; font-weight: 600; }
.font-options-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.font-option { display: flex; min-width: 0; align-items: flex-start; gap: 10px; padding: 14px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); cursor: pointer; }
.font-option.selected { border-color: var(--daun); background: var(--daun-bg); }
.font-option:focus-within { outline: 3px solid var(--focus); outline-offset: 2px; }
.font-option input { width: 17px; height: 17px; flex: none; margin: 2px 0 0; accent-color: var(--daun); }
.font-option-content { display: grid; min-width: 0; flex: 1; gap: 10px; }
.font-option-title { display: flex; min-width: 0; align-items: flex-start; justify-content: space-between; gap: 6px; color: var(--ink-strong); font-size: .82rem; line-height: 1.35; }
.font-option-title strong { font-weight: 650; }
.font-status { flex: none; color: var(--daun-dark); font-size: .72rem; font-weight: 600; }
.font-option-families { display: grid; gap: 8px; }
.font-option-family { display: grid; gap: 2px; min-width: 0; }
.font-option-family > span { color: var(--ink2); font-size: .72rem; }
.font-option-family strong { overflow-wrap: anywhere; color: var(--ink-strong); font-size: .82rem; font-weight: 600; }
.font-size-options { min-width: 0; margin: 0; padding: 0; border: 0; }
.font-size-options legend { margin-bottom: 12px; color: var(--ink-strong); font-size: .9rem; font-weight: 600; }
.font-size-options-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.font-size-option { display: flex; min-width: 0; align-items: flex-start; gap: 9px; padding: 14px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); cursor: pointer; }
.font-size-option.selected { border-color: var(--daun); background: var(--daun-bg); }
.font-size-option:focus-within { outline: 3px solid var(--focus); outline-offset: 2px; }
.font-size-option input { width: 17px; height: 17px; flex: none; margin: 2px 0 0; accent-color: var(--daun); }
.font-size-option-copy { display: grid; flex: 1; gap: 3px; color: var(--ink-strong); font-size: .85rem; }
.font-size-option-copy strong { font-weight: 650; }
.font-size-option-copy > span { color: var(--ink2); font-size: .78rem; }
.theme-options { min-width: 0; margin: 0; padding: 0; border: 0; }
.theme-options legend { margin-bottom: 12px; color: var(--ink-strong); font-size: .9rem; font-weight: 600; }
.theme-options-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.theme-option { display: flex; min-width: 0; align-items: flex-start; gap: 10px; padding: 14px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); cursor: pointer; }
.theme-option.selected { border-color: var(--daun); background: var(--daun-bg); }
.theme-option:focus-within { outline: 3px solid var(--focus); outline-offset: 2px; }
.theme-option input { width: 17px; height: 17px; flex: none; margin: 2px 0 0; accent-color: var(--daun); }
.theme-option-content { display: grid; min-width: 0; flex: 1; gap: 9px; }
.theme-option-title { display: flex; min-width: 0; align-items: flex-start; justify-content: space-between; gap: 6px; color: var(--ink-strong); font-size: .82rem; line-height: 1.35; }
.theme-option-title strong { font-weight: 650; }
.theme-swatches { display: flex; gap: 7px; }
.theme-swatches > span { width: 28px; height: 28px; border-radius: 7px; }
.theme-swatches > .theme-swatch-border { border: 1px solid var(--line-strong); }
.theme-option-description { color: var(--ink2); font-size: .78rem; }
.font-save-note { margin-top: 12px; color: var(--ink); font-size: .8rem; }
.font-role-label { color: var(--ink); font-size: .77rem; font-weight: 600; }
.font-preview { margin-top: 22px; padding: 18px; border-radius: 10px; background: var(--card); }
.font-preview h2 { margin-top: 10px; font-family: var(--f-d); font-size: 1.25rem; font-weight: 650; line-height: 1.25; letter-spacing: -.02em; }
.font-preview p { max-width: 56ch; margin-top: 7px; color: var(--ink2); font-size: .88rem; line-height: 1.55; }
.coverage-section { margin-top: 4px; }
.coverage-panel { padding: 20px; border-radius: 16px; background: var(--raised); }
.coverage-panel > p { color: var(--ink); font-size: .88rem; }
.coverage-panel ul { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin: 18px 0 0; padding: 0; list-style: none; }
.coverage-panel li { padding-top: 12px; border-top: 1px solid var(--line-strong); color: var(--ink); font-size: .82rem; line-height: 1.45; }
@media (max-width: 700px) {
  .typography-heading { margin-bottom: 22px; }
  .typography-section { grid-template-columns: minmax(0, 1fr); gap: 16px; padding-top: 20px; }
  .section-description { padding-top: 0; }
}
@media (max-width: 480px) {
  .font-panel { padding: 17px; }
  .font-options-grid { grid-template-columns: minmax(0, 1fr); }
  .font-size-options-grid { grid-template-columns: minmax(0, 1fr); }
  .theme-options-grid { grid-template-columns: minmax(0, 1fr); }
  .font-preview { padding: 15px; }
  .coverage-panel { padding: 16px; }
  .coverage-panel ul { grid-template-columns: minmax(0, 1fr); gap: 10px; margin-top: 14px; }
  .coverage-panel li { padding-top: 8px; }
}
</style>
