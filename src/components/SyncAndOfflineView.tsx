import React from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  HardDrive,
  LogOut,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { SyncMetadata, SyncQueueItem } from '../core/types';
import { detectStorageRuntime } from '../storage/sqlite-adapter';

interface SyncAndOfflineViewProps {
  isOnline: boolean;
  driveUser: User | null;
  hasDriveToken: boolean;
  syncing: boolean;
  syncStatusMessage: string;
  syncMeta: SyncMetadata;
  syncQueue: SyncQueueItem[];
  onConnectDrive: () => void;
  onDisconnectDrive: () => void;
  onRequestPushToDrive: () => void;
  onRequestPullFromDrive: () => void;
}

export const SyncAndOfflineView: React.FC<SyncAndOfflineViewProps> = ({
  isOnline,
  driveUser,
  hasDriveToken,
  syncing,
  syncStatusMessage,
  syncMeta,
  syncQueue,
  onConnectDrive,
  onDisconnectDrive,
  onRequestPushToDrive,
  onRequestPullFromDrive,
}) => {
  const runtime = detectStorageRuntime();
  const pendingCount = syncQueue.filter((q) => q.status === 'pending').length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Database Offline-First &amp; Sinkronisasi Google Drive
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Penyimpanan lokal tetap beroperasi penuh tanpa internet dan disinkronkan secara atomik ke folder AppData Google Drive Anda.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {hasDriveToken && driveUser ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Terhubung: <strong className="font-medium text-slate-900 dark:text-white">{driveUser.email}</strong>
              </span>
              <button
                type="button"
                onClick={onDisconnectDrive}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Putuskan
              </button>
            </div>
          ) : (
            <button type="button" onClick={onConnectDrive} className="gsi-material-button">
              <div className="gsi-material-button-state" />
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                    <path fill="none" d="M0 0h48v48H0z" />
                  </svg>
                </div>
                <span className="gsi-material-button-contents">Sign in with Google</span>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Dual-Layer Storage & Sync Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Database className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Lapisan Lokal (Dual-Layer Engine)</span>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                isOnline ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline ? 'Online' : 'Mode Offline'}
            </span>
          </div>

          <dl className="mt-5 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Engine Aktif</dt>
              <dd className="font-mono font-medium text-slate-900 dark:text-slate-100">{runtime.engine}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Skema SQLite / IndexedDB</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-100">v{runtime.schemaVersion}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Mutasi Belum Tersinkron</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {pendingCount} entri
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Revisi Terakhir Disinkronkan</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                Rev #{syncMeta.lastSyncedRevision}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Cloud className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Google Drive AppData Sync</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {syncMeta.driveFileId ? `File: ${syncMeta.driveFileId.slice(0, 10)}…` : 'Belum terunggah'}
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Sinkronisasi dua arah menggunakan verifikasi checksum SHA-256 dan dialog konfirmasi eksplisit sebelum menulis atau menimpa data di Google Drive Anda.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRequestPushToDrive}
              disabled={!hasDriveToken || !isOnline || syncing}
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {syncing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CloudUpload className="h-3.5 w-3.5" />}
              Unggah &amp; Sinkronkan ke Drive
            </button>

            <button
              type="button"
              onClick={onRequestPullFromDrive}
              disabled={!hasDriveToken || !isOnline || syncing}
              className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <CloudDownload className="h-3.5 w-3.5" />
              Pulihkan dari Drive
            </button>
          </div>

          {syncMeta.lastSyncedAt && (
            <p className="mt-4 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Sinkronisasi terakhir:{' '}
              {new Date(syncMeta.lastSyncedAt).toLocaleString('id-ID', {
                dateStyle: 'medium',
                timeStyle: 'short',
              })}{' '}
              · Checksum: <span className="font-mono">{syncMeta.lastSyncedChecksum.slice(0, 12)}</span>
            </p>
          )}

          {syncStatusMessage && (
            <p className="mt-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {syncStatusMessage}
            </p>
          )}
        </section>
      </div>

      {/* Antrean Sinkronisasi Lokal */}
      <section className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <HardDrive className="h-4 w-4 text-slate-600 dark:text-slate-400" />
          <span>Antrean Sinkronisasi Lokal (Sync Queue)</span>
        </div>

        {syncQueue.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
            Antrean sinkronisasi bersih. Perubahan offline berikutnya akan otomatis dicatat di sini.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <th className="px-4 py-2.5 font-medium">Entitas</th>
                  <th className="px-4 py-2.5 font-medium">Operasi</th>
                  <th className="px-4 py-2.5 font-medium">Checksum SHA-256</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Waktu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {syncQueue.slice(0, 20).map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-2.5 font-mono text-slate-800 dark:text-slate-200">
                      {item.entityType} · {item.entityId}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{item.operation}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                      {item.checksum.slice(0, 16)}…
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300">
                      {item.status === 'pending' ? 'Menunggu Cloud' : item.status === 'synced' ? 'Tersinkron' : 'Konflik'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 tabular-nums">
                      {new Date(item.createdAt).toLocaleString('id-ID', { timeStyle: 'medium' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
