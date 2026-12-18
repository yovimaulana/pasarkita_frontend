<script setup>
import { useAuth } from '@/composables/useAuth'

const { user } = useAuth()
</script>

<template>
  <main class="verification-status">
    <div class="status-topline" aria-hidden="true">
      <span></span>
    </div>

    <header class="status-header">
      <router-link class="brand" to="/" aria-label="PasarKita, kembali ke beranda">
        <span class="brand-mark">P</span>
        <span>Pasar<span>Kita</span></span>
      </router-link>
      <span class="header-note">Pusat layanan akun</span>
    </header>

    <section class="status-layout" aria-labelledby="status-title">
      <div class="status-intro">
        <div class="status-icon" aria-hidden="true">
          <svg viewBox="0 0 48 48" fill="none">
            <path d="M24 7.5 39.5 14v10.2c0 9.5-6.5 14.7-15.5 17.3-9-2.6-15.5-7.8-15.5-17.3V14L24 7.5Z" />
            <path d="M24 16v9.5M24 31.5h.02" />
          </svg>
        </div>
        <h1 id="status-title">Akunmu sedang kami periksa.</h1>
        <p class="intro-copy">
          Terima kasih, <strong>{{ user?.nama || 'Sahabat Pasar' }}</strong>. Data pendaftaranmu sudah diterima dan sedang
          ditinjau oleh tim UPT Pasar.
        </p>
        <div class="status-actions">
          <router-link class="primary-action" to="/">
            Kembali ke dashboard publik
            <span aria-hidden="true">→</span>
          </router-link>
          <span class="response-note">Tidak perlu mengirim ulang pengajuan.</span>
        </div>
      </div>

      <aside class="status-panel" aria-label="Detail proses verifikasi">
        <div class="panel-heading">
          <div>
            <h2>Proses verifikasi</h2>
            <p class="panel-summary">Selangkah lagi menuju akun aktif.</p>
          </div>
          <span class="status-chip"><i></i> Sedang ditinjau</span>
        </div>

        <div class="progress-track" aria-hidden="true">
          <span></span>
        </div>

        <ol class="status-steps">
          <li class="complete">
            <span class="step-marker" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none"><path d="m3.5 8.2 2.8 2.8 6.2-6.2" /></svg>
            </span>
            <div>
              <strong>Pengajuan diterima</strong>
              <p>Data akun berhasil masuk ke sistem PasarKita.</p>
            </div>
          </li>
          <li class="current">
            <span class="step-marker" aria-hidden="true">2</span>
            <div>
              <strong>Pemeriksaan oleh UPT</strong>
              <p>Tim sedang mencocokkan data dengan dokumen pendukung.</p>
            </div>
          </li>
          <li>
            <span class="step-marker" aria-hidden="true">3</span>
            <div>
              <strong>Akun siap digunakan</strong>
              <p>Kamu akan dapat mengakses seluruh layanan pedagang.</p>
            </div>
          </li>
        </ol>

        <div class="review-note">
          <span aria-hidden="true">i</span>
          <p>Verifikasi biasanya selesai maksimal <strong>3 hari kerja</strong>. Jika lebih lama, kunjungi kantor UPT Pasar dengan membawa KTP asli.</p>
        </div>
      </aside>
    </section>

    <footer class="status-footer">
      <span>PasarKita</span>
      <p>Informasi pasar yang dekat, jelas, dan bisa diandalkan.</p>
      <router-link to="/">Lihat informasi pasar <span aria-hidden="true">↗</span></router-link>
    </footer>
  </main>
</template>

<style scoped>
.verification-status {
  --status-ink: #21372a;
  --status-muted: #6f7e71;
  --status-green: #39744f;
  --status-green-dark: #285d3d;
  --status-soft: #e8f1e7;
  --status-paper: #f7f8f3;
  --page-dot-pattern: var(--page-dot-pattern-fade);
  min-height: 100svh;
  padding: 0 clamp(24px, 5vw, 76px);
  background: var(--status-paper);
  background-image: var(--page-dot-pattern);
  background-size: 24px 460px;
  background-repeat: repeat-x;
  color: var(--status-ink);
}

.status-topline { height: 6px; margin-inline: calc(-1 * clamp(24px, 5vw, 76px)); background: #e2e9df; }
.status-topline span { display: block; width: min(38%, 430px); height: 100%; background: var(--status-green); }
.status-header { display: flex; align-items: center; justify-content: space-between; max-width: 1200px; margin: auto; padding: 28px 0; animation: status-rise .55s var(--ease-out) both; }
.brand { display: inline-flex; align-items: center; gap: 10px; color: var(--status-ink); font: 800 1.35rem/1 var(--f-d); letter-spacing: -.05em; text-decoration: none; }
.brand > span:last-child span { color: var(--status-green); }
.brand-mark { display: grid; width: 35px; height: 35px; place-items: center; border-radius: 11px; background: var(--status-green); color: #fff; font-size: 1.18rem; }
.header-note { color: var(--status-muted); font-size: .75rem; }
.status-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(350px, .7fr); align-items: center; gap: clamp(52px, 9vw, 150px); max-width: 1200px; min-height: calc(100svh - 180px); margin: auto; padding: 38px 0 82px; }
.status-intro { max-width: 680px; animation: status-rise .65s .08s var(--ease-out) both; }
.status-icon { display: grid; width: 58px; height: 58px; place-items: center; margin-bottom: 30px; border-radius: 18px; background: var(--status-soft); color: var(--status-green-dark); }
.status-icon svg { width: 30px; height: 30px; }
.status-icon path { stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 2; }
.status-intro h1 { max-width: 14ch; color: var(--status-ink); font-size: clamp(3rem, 5.6vw, 5.45rem); line-height: .96; letter-spacing: -.075em; }
.intro-copy { max-width: 49ch; margin-top: 25px; color: var(--status-ink); font-size: 1rem; line-height: 1.7; }
.intro-copy strong { color: var(--status-ink); font-weight: 700; }
.status-actions { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; margin-top: 32px; }
.primary-action { display: inline-flex; min-height: 48px; align-items: center; gap: 18px; padding: 12px 17px 12px 20px; border-radius: 10px; background: var(--status-green); color: #fff; font-weight: 700; text-decoration: none; transition: background-color .18s ease, transform .18s var(--ease-out); }
.primary-action span { font-size: 1.2rem; transition: transform .18s var(--ease-out); }
.primary-action:hover { background: var(--status-green-dark); transform: translateY(-2px); }
.primary-action:hover span { transform: translateX(3px); }
.response-note { color: var(--status-muted); font-size: .85rem; }
.status-panel { padding: clamp(25px, 3vw, 37px); border-radius: 22px; background: #fff; box-shadow: var(--page-card-shadow); animation: status-rise .65s .16s var(--ease-out) both; }
.panel-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
.panel-heading h2 { color: var(--status-ink); font-size: 1.65rem; }
.panel-summary { margin-top: 5px; color: var(--status-muted); font-size: .9rem; }
.status-chip { display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; border-radius: 999px; background: #fff5d9; color: #775c1f; font-size: .82rem; font-weight: 700; white-space: nowrap; }
.status-chip i { width: 6px; height: 6px; border-radius: 50%; background: #d39a2f; }
.progress-track { height: 7px; margin: 28px 0 30px; border-radius: 99px; background: #edf1eb; overflow: hidden; }
.progress-track span { display: block; width: 59%; height: 100%; border-radius: inherit; background: var(--status-green); }
.status-steps { display: grid; gap: 25px; margin: 0; padding: 0; list-style: none; }
.status-steps li { display: grid; grid-template-columns: 31px 1fr; gap: 13px; align-items: start; color: #647568; animation: status-rise .5s var(--ease-out) both; }
.status-steps li:nth-child(2) { animation-delay: .08s; }
.status-steps li:nth-child(3) { animation-delay: .16s; }
.status-steps li.complete, .status-steps li.current { color: var(--status-ink); }
.step-marker { display: grid; width: 29px; height: 29px; place-items: center; border: 2px solid #dfe7dd; border-radius: 50%; color: #a0aaa1; font-size: .75rem; font-weight: 750; }
.step-marker svg { width: 14px; height: 14px; }
.step-marker path { stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.complete .step-marker { border-color: var(--status-green); background: var(--status-green); color: #fff; }
.current .step-marker { border-color: #d7e8d5; background: var(--status-soft); color: var(--status-green-dark); }
.status-steps strong { display: block; margin-top: 3px; font-size: .91rem; }
.status-steps p { margin-top: 4px; color: var(--status-muted); font-size: .85rem; line-height: 1.5; }
.review-note { display: flex; gap: 10px; margin-top: 30px; padding-top: 21px; color: var(--status-muted); }
.review-note > span { display: grid; width: 18px; height: 18px; flex: none; place-items: center; border-radius: 50%; background: var(--status-soft); color: var(--status-green-dark); font-size: .7rem; font-weight: 800; }
.review-note p { font-size: .82rem; line-height: 1.55; }
.review-note strong { color: var(--status-ink); }
.status-footer { display: flex; align-items: center; gap: 18px; max-width: 1200px; margin: auto; padding: 22px 0 28px; color: var(--status-muted); font-size: .9rem; animation: status-rise .55s .22s var(--ease-out) both; }
.status-footer > span { color: var(--status-ink); font: 750 1rem var(--f-d); }
.status-footer p { flex: 1; }
.status-footer a { color: var(--status-green-dark); font-weight: 700; text-decoration: none; }
.status-footer a span { margin-left: 5px; }
@media (max-width: 820px) {
  .status-layout { grid-template-columns: 1fr; min-height: auto; gap: 48px; padding-top: 32px; }
  .status-intro h1 { max-width: 14ch; font-size: clamp(3rem, 10vw, 4.7rem); }
  .status-panel { max-width: 620px; }
}
@media (max-width: 560px) {
  .verification-status { padding-inline: 20px; }
  .status-topline { margin-inline: -20px; }
  .status-header { padding: 21px 0; }
  .header-note { display: none; }
  .status-layout { gap: 39px; padding: 30px 0 56px; }
  .status-icon { width: 50px; height: 50px; margin-bottom: 23px; border-radius: 15px; }
  .status-icon svg { width: 26px; height: 26px; }
  .status-intro h1 { max-width: 15ch; font-size: clamp(2.85rem, 13vw, 4rem); }
  .intro-copy { margin-top: 20px; font-size: .92rem; }
  .status-actions { align-items: stretch; flex-direction: column; gap: 12px; margin-top: 26px; }
  .primary-action { justify-content: space-between; }
  .response-note { text-align: center; }
  .status-panel { padding: 23px 20px; border-radius: 18px; }
  .panel-heading { display: block; }
  .status-chip { margin-top: 15px; }
  .status-footer { display: grid; gap: 7px; }
  .status-footer p { margin-bottom: 8px; }
}
@media (prefers-reduced-motion: reduce) {
  .status-header, .status-intro, .status-panel, .status-footer, .status-steps li { animation: none; }
  .primary-action, .primary-action span { transition: none; }
}
@keyframes status-rise {
  from { opacity: 0; transform: translateY(16px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
