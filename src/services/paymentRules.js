export const DAILY_FINE_PERCENT = 0.1

const localDay = value => {
  const date = new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
}

export const paymentLateDays = (invoice, now = Date.now()) => {
  if (invoice?.tipe !== 'layanan' || invoice.status !== 'MENUNGGU' || !invoice.batasPembayaran) return 0
  return Math.max(0, Math.floor((localDay(now) - localDay(invoice.batasPembayaran)) / 864e5))
}

export const paymentFine = (invoice, now = Date.now()) => {
  if (invoice?.tipe !== 'layanan' || invoice.status !== 'MENUNGGU') return invoice?.denda || 0
  const rate = invoice.dendaHarianPersen ?? DAILY_FINE_PERCENT
  return Math.round(invoice.nominal * (rate / 100) * paymentLateDays(invoice, now))
}

export const paymentTotal = (invoice, now = Date.now()) => invoice?.status === 'SELESAI' && Number.isFinite(invoice.totalDibayar)
  ? invoice.totalDibayar
  : (invoice?.nominal || 0) + paymentFine(invoice, now)

export const paymentWindow = invoice => {
  const start = invoice?.rentangPembayaran?.mulai
  const end = invoice?.rentangPembayaran?.akhir || invoice?.batasPembayaran
  if (!start || !end) return 'Tanggal 1–5 setiap bulan'
  const startDate = new Date(start)
  const endDate = new Date(end)
  const month = endDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  return `${startDate.getDate()}–${endDate.getDate()} ${month}`
}
