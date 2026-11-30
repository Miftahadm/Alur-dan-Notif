# Changelog — Alur & Notif

Semua pembaruan inti aplikasi, perubahan skema lokal, dan rilis APK dicatat secara otomatis pada berkas ini.

## [1.4.0] - 2026-11-30
### Added
- **Dual-Layer Offline-First Storage**: IndexedDB (`AlurNotifDB`) untuk Web/PWA & adapter skema SQLite (`src/storage/schema.sql`) untuk Capacitor Android.
- **Atomic Google Drive Sync**: Sinkronisasi dua arah ke `appDataFolder` dan Drive Files dengan deteksi konflik SHA-256 checksum & dialog konfirmasi eksplisit.
- **Trigger-Action & Cron Engine**: Builder alur kerja dengan pemicu Webhook Inbound, Cron terjadwal, dan perubahan data lokal.
- **Official PDF & Excel Export**: Pembuatan laporan PDF (jsPDF + AutoTable) berlogo kustom dan workbook `.xlsx` multi-sheet (SheetJS).
- **Controlled White-Label Admin Studio**: Panel admin terenkripsi server (`scrypt`) untuk kustomisasi nama aplikasi, logo, warna aksen, dan mode tema secara real-time.
- **Lapisan 6 Monitoring**: Pelaporan error terstruktur (Sentry-ready) dan notifikasi kegagalan alur langsung ke Telegram Bot / WhatsApp Webhook.
- **Share APK & CI/CD Pipeline**: QR Code distribusi APK, GitHub Releases tracker, dan GitHub Actions workflow.
