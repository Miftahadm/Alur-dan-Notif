import React, { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Cloud,
  FileSpreadsheet,
  Lock,
  Plus,
  Share2,
  ShieldCheck,
  Workflow,
} from 'lucide-react';
import type { ExecutionLog, SyncMetadata, WhiteLabelConfig, WorkflowDefinition } from '../core/types';

export type DashboardTargetTab = 'workflows' | 'logs' | 'sync' | 'webhooks' | 'apk' | 'admin';

interface DashboardOverviewViewProps {
  brand: WhiteLabelConfig;
  workflows: WorkflowDefinition[];
  logs: ExecutionLog[];
  pendingSyncCount: number;
  hasDriveToken: boolean;
  syncMeta: SyncMetadata;
  onNavigate: (tab: DashboardTargetTab) => void;
  onCreateWorkflow: () => void;
}

interface ResilientIllustrationProps {
  src: string;
  alt: string;
  fallbackTitle: string;
  aspectClass: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ResilientIllustration: React.FC<ResilientIllustrationProps> = ({
  src,
  alt,
  fallbackTitle,
  aspectClass,
  icon: FallbackIcon,
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex w-full flex-col items-center justify-center gap-2 bg-slate-100 p-6 text-center dark:bg-slate-800 ${aspectClass}`}
      >
        <FallbackIcon className="h-8 w-8 text-blue-600 dark:text-blue-400" />
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full object-cover ${aspectClass}`}
    />
  );
};

export const DashboardOverviewView: React.FC<DashboardOverviewViewProps> = ({
  brand,
  workflows,
  logs,
  pendingSyncCount,
  hasDriveToken,
  syncMeta,
  onNavigate,
  onCreateWorkflow,
}) => {
  const activeWorkflowsCount = workflows.filter((w) => w.enabled).length;

  return (
    <div className="space-y-10">
      {/* Bagian 1: Tujuan Penggunaan Aplikasi (2-Column Balanced Split) */}
      <section className="grid grid-cols-1 items-stretch overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {brand.companyName} · Tujuan Penggunaan Aplikasi
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl text-balance">
              Otomatisasi Kerja Harian Tanpa Copy-Paste Manual
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 max-w-prose">
              <strong className="font-semibold text-slate-900 dark:text-white">{brand.appName}</strong>{' '}
              dibuat khusus untuk admin operasional dan pemilik bisnis agar pekerjaan berulang—seperti menerima laporan pembayaran, mengirim peringatan ke HP tim, dan merekap laporan resmi—berjalan otomatis. Aplikasi tetap dapat dipakai tanpa internet dan otomatis dicadangkan ke Google Drive pribadi Anda.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs dark:border-slate-800 sm:grid-cols-3">
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">1. Tentukan Pemicu</div>
                <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Jadwal rutin, webhook aplikasi, atau tombol manual.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">2. Aksi Berjalan Sendiri</div>
                <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Kirim notif Telegram/WA atau teruskan data API.
                </p>
              </div>
              <div>
                <div className="font-semibold text-slate-900 dark:text-white">3. Aman &amp; Siap Cetak</div>
                <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                  Tersimpan lokal, sinkron Drive, dan ekspor PDF/Excel.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onCreateWorkflow}
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Alur Otomasi
            </button>
            <button
              type="button"
              onClick={() => onNavigate('workflows')}
              className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Buka Daftar Alur
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 lg:col-span-6 lg:border-l lg:border-t-0">
          <ResilientIllustration
            src="/src/assets/images/hero_alur_otomatis_1796088016658.jpg"
            alt="Ilustrasi alur otomatisasi yang menghubungkan komputer dan ponsel ke notifikasi serta dokumen laporan"
            fallbackTitle="Alur Otomatisasi Terpusat"
            aspectClass="aspect-16/9 lg:h-full"
            icon={Workflow}
          />
        </div>
      </section>

      {/* Bagian 2: Ringkasan Kondisi Operasional Saat Ini (4-Column Metric Strip) */}
      <section className="grid grid-cols-2 divide-x divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-4 lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Alur Kerja Aktif</p>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {activeWorkflowsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Dari {workflows.length} total alur tersimpan
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Riwayat Eksekusi</p>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {logs.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Siap diekspor ke PDF &amp; Excel
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Antrean Offline Lokal</p>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {pendingSyncCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {pendingSyncCount === 0 ? 'Semua data lokal sinkron' : 'Menunggu unggah ke Drive'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cadangan Google Drive</p>
          <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
            {hasDriveToken ? `Rev #${syncMeta.lastSyncedRevision}` : 'Lokal'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {hasDriveToken ? 'Akun Drive terhubung' : 'Hubungkan di menu Sinkronisasi'}
          </p>
        </div>
      </section>

      {/* Bagian 3: Fitur Utama yang Tersedia (3 Kartu Bergambar Mudah Dipahami) */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Fitur Utama yang Tersedia
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ringkasan sederhana cara kerja setiap fitur agar mudah dipahami dan langsung bisa digunakan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Fitur 1 */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <ResilientIllustration
                src="/src/assets/images/feat_webhook_notif_1796088019418.jpg"
                alt="Ilustrasi pemicu otomatis, koneksi webhook, dan notifikasi langsung ke ponsel"
                fallbackTitle="Pemicu & Notifikasi Instan"
                aspectClass="aspect-4/3"
                icon={BellRing}
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  01. Pemicu Otomatis &amp; Notifikasi Instan
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Hubungkan jadwal rutin (Cron), data dari aplikasi kasir/ERP (Webhook), atau perubahan data lokal untuk langsung mengirim pesan otomatis ke Telegram, WhatsApp, atau sistem lain.
                </p>
              </div>
              <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('webhooks')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  Coba Webhook &amp; Monitoring
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>

          {/* Fitur 2 */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <ResilientIllustration
                src="/src/assets/images/feat_offline_drive_1796088019568.jpg"
                alt="Ilustrasi penyimpanan lokal perangkat yang disinkronkan dua arah dengan Google Drive"
                fallbackTitle="Offline-First & Google Drive"
                aspectClass="aspect-4/3"
                icon={Cloud}
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  02. Tetap Jalan Offline &amp; Sync Google Drive
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Tidak perlu khawatir saat sinyal putus. Semua alur dan catatan tersimpan langsung di perangkat Anda, lalu dapat disinkronkan dua arah ke Google Drive pribadi kapan saja internet aktif.
                </p>
              </div>
              <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('sync')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  Atur Database &amp; Drive Sync
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>

          {/* Fitur 3 */}
          <article className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
              <ResilientIllustration
                src="/src/assets/images/feat_export_admin_1796088020353.jpg"
                alt="Ilustrasi dokumen laporan PDF dan Excel bersama palet kustomisasi warna dan perisai keamanan"
                fallbackTitle="Ekspor Resmi & White-Label"
                aspectClass="aspect-4/3"
                icon={FileSpreadsheet}
              />
            </div>
            <div className="flex flex-1 flex-col justify-between p-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  03. Laporan PDF/Excel Resmi &amp; White-Label
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  Cetak laporan kerja resmi ke PDF berkop logo perusahaan atau file Excel (.xlsx) dalam satu klik. Lewat Panel Admin, Anda bebas mengganti nama, logo, dan warna tema secara langsung.
                </p>
              </div>
              <div className="mt-5 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onNavigate('logs')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  Lihat Log &amp; Ekspor Laporan
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* Bagian 4: Fitur Pendukung Operasional & Keamanan */}
      <section className="rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Fitur Pendukung Operasional &amp; Keamanan
          </h2>
        </div>

        <div className="grid grid-cols-1 divide-y divide-slate-200 dark:divide-slate-800 md:grid-cols-3 md:divide-x md:divide-y-0">
          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Share2 className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Share APK &amp; Catatan Versi</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Bagikan aplikasi ke tim lapangan lewat QR Code atau tautan unduh APK Android, lengkap dengan riwayat pembaruan versi otomatis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('apk')}
              className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Buka Share APK
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>Pantau Error &amp; Alert ke HP</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Jika ada alur kerja yang gagal atau sistem tujuan bermasalah, error otomatis tercatat dan peringatan langsung dikirim ke HP Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('webhooks')}
              className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Buka Monitoring
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <Lock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <span>PIN Perangkat &amp; Panel Admin</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Kunci aplikasi dengan PIN pribadi agar data aman di perangkat bersama, dan ubah tampilan aplikasi langsung dari Panel Admin.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="mt-4 inline-flex w-fit items-center gap-1 text-xs font-semibold text-slate-700 hover:text-blue-700 dark:text-slate-300 dark:hover:text-blue-400"
            >
              Buka Panel Admin
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
