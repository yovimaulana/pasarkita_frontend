// Satu sumber kebenaran untuk menu per peran (sesuai Use Case).
export const NAV = [
  { to: '/', label: 'Beranda', roles: ['*'], mod: 'public/PublicHome' },
  { to: '/peta', label: 'Peta pasar', roles: ['*'], mod: 'public/MapPage' },
  { to: '/pencarian', label: 'Pencarian', roles: ['*'], mod: 'public/SearchPage' },
  { to: '/preferensi-tampilan', label: 'Preferensi tampilan', roles: ['*'], mod: 'settings/TypographySettings' },
  { to: '/verifikasi-user', label: 'Verifikasi registrasi', roles: ['UPT'], mod: 'iam/VerifikasiUser' },
  { to: '/biaya-retribusi', label: 'Master retribusi', roles: ['UPT'], mod: 'info/BiayaRetribusi' },
  { to: '/menunggu-pembayaran', label: 'Menunggu Pembayaran', roles: ['UPT', 'PETUGAS'], mod: 'payment/OutstandingPayments' },
  { to: '/riwayat-pembayaran', label: 'Riwayat Pembayaran', roles: ['UPT', 'PETUGAS'], mod: 'payment/PaymentHistory' },
  { to: '/master-lapak', label: 'Master lapak', roles: ['UPT'], mod: 'stall/MasterLapak' },
  { to: '/data-pedagang', label: 'Pedagang & lapak', roles: ['UPT', 'PETUGAS'], mod: 'stall/MerchantDirectory' },
  { to: '/approval-lapak', label: 'Approval lapak', roles: ['UPT', 'PETUGAS'], mod: 'stall/ApprovalLapak' },
  { to: '/dashboard-kerusakan', label: 'Dashboard kerusakan', roles: ['UPT', 'PETUGAS'], mod: 'maintenance/DashboardKerusakan' },
  { to: '/clustering-tiket', label: 'Clustering tiket', roles: ['UPT', 'PETUGAS'], mod: 'maintenance/ClusteringTiket' },
  { to: '/komoditas', label: 'Komoditas', roles: ['UPT', 'PETUGAS'], mod: 'info/Komoditas' },
  { to: '/harga-harian', label: 'Harga harian', roles: ['UPT', 'PETUGAS'], mod: 'info/HargaHarian' },
  { to: '/riwayat-harga', label: 'Riwayat harga', roles: ['*'], mod: 'info/RiwayatHarga' },
  { to: '/pengumuman', label: 'Kelola pengumuman', roles: ['UPT', 'PETUGAS'], mod: 'info/KelolaPengumuman' },
  { to: '/pengajuan-lapak', label: 'Pengajuan lapak', roles: ['PEDAGANG'], mod: 'stall/ApplyStall' },
  { to: '/riwayat-pengajuan', label: 'Riwayat pengajuan', roles: ['PEDAGANG'], mod: 'stall/RiwayatPengajuan' },
  { to: '/perpanjangan', label: 'Perpanjangan lapak', roles: ['PEDAGANG'], mod: 'stall/Perpanjangan' },
  { to: '/riwayat-perpanjangan', label: 'Riwayat perpanjangan', roles: ['PEDAGANG'], mod: 'stall/RiwayatPengajuan', tipe: 'perpanjang' },
  { to: '/pembayaran', label: 'Pembayaran', roles: ['PEDAGANG'], mod: 'payment/PaymentPage' },
  { to: '/profil-usaha', label: 'Profil usaha', roles: ['PEDAGANG'], mod: 'stall/ProfilUsaha' },
  { to: '/lapor-kerusakan', label: 'Lapor kerusakan', roles: ['PEDAGANG'], mod: 'maintenance/ReportForm' },
  { to: '/tiket-saya', label: 'Tiket saya', roles: ['PEDAGANG'], mod: 'maintenance/TiketSaya' },
  { to: '/akun', label: 'Akun', roles: ['UPT', 'PETUGAS', 'PEDAGANG'], mod: 'iam/AccountPage' }
]

// Navigasi primer mobile dibatasi pada alur yang paling sering dipakai tiap role.
// Rute lain tetap tersedia melalui menu sekunder dan tautan kontekstual di halaman.
export const PRIMARY_NAV = {
  PEDAGANG: [
    { to: '/', label: 'Beranda', paths: ['/'] },
    { to: '/pengajuan-lapak', label: 'Lapak', paths: ['/pengajuan-lapak', '/riwayat-pengajuan', '/perpanjangan', '/riwayat-perpanjangan', '/profil-usaha'] },
    { to: '/pembayaran', label: 'Pembayaran', paths: ['/pembayaran'] },
    { to: '/lapor-kerusakan', label: 'Keluhan', paths: ['/lapor-kerusakan', '/tiket-saya'] },
    { to: '/akun', label: 'Akun', paths: ['/akun'] }
  ],
  PETUGAS: [
    { to: '/', label: 'Beranda', paths: ['/'] },
    { to: '/menunggu-pembayaran', label: 'Retribusi', paths: ['/menunggu-pembayaran', '/riwayat-pembayaran'] },
    { to: '/approval-lapak', label: 'Approval', paths: ['/approval-lapak'] },
    { to: '/dashboard-kerusakan', label: 'Pemeliharaan', paths: ['/dashboard-kerusakan', '/clustering-tiket'] },
    { to: '/akun', label: 'Info / akun', paths: ['/akun', '/komoditas', '/harga-harian', '/riwayat-harga', '/pengumuman'] }
  ]
}
