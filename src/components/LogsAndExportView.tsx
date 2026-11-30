import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Clock,
  FileSpreadsheet,
  FileText,
  XCircle,
} from 'lucide-react';
import type { ExecutionLog } from '../core/types';

interface LogsAndExportViewProps {
  logs: ExecutionLog[];
  driveConnected: boolean;
  onExportPdf: () => void;
  onExportExcel: () => void;
  onRequestUploadPdfToDrive: () => void;
}

export const LogsAndExportView: React.FC<LogsAndExportViewProps> = ({
  logs,
  driveConnected,
  onExportPdf,
  onExportExcel,
  onRequestUploadPdfToDrive,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | ExecutionLog['status']>('all');

  const filteredLogs = useMemo(() => {
    if (statusFilter === 'all') return logs;
    return logs.filter((l) => l.status === statusFilter);
  }, [logs, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Riwayat Eksekusi &amp; Ekspor Laporan Resmi
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Audit lengkap setiap eksekusi offline dan online, siap diekspor ke PDF berkop perusahaan atau Excel multi-sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
            Ekspor PDF Resmi
          </button>

          <button
            type="button"
            onClick={onExportExcel}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
            Ekspor Excel (.xlsx)
          </button>

          {driveConnected && (
            <button
              type="button"
              onClick={onRequestUploadPdfToDrive}
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90 whitespace-nowrap"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Arsipkan PDF ke Drive
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1 w-fit dark:border-slate-800 dark:bg-slate-900">
        {(
          [
            { key: 'all', label: 'Semua Log' },
            { key: 'success', label: 'Berhasil' },
            { key: 'queued_offline', label: 'Antrean Offline' },
            { key: 'failed', label: 'Gagal' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatusFilter(item.key)}
            className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              statusFilter === item.key
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filteredLogs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Tidak ada log eksekusi pada filter ini
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Jalankan salah satu alur kerja atau kirim webhook uji untuk mencatat riwayat eksekusi.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Alur Kerja</th>
                <th className="px-4 py-3 font-medium">Sumber</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Durasi</th>
                <th className="px-4 py-3 font-medium">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                    {new Date(log.executedAt).toLocaleString('id-ID', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {log.workflowName}
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {log.triggerSource}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {log.status === 'success' && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Berhasil · {log.syncedToDrive ? 'Drive' : 'Lokal'}
                      </span>
                    )}
                    {log.status === 'queued_offline' && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                        <Clock className="h-3.5 w-3.5" />
                        Antrean Offline
                      </span>
                    )}
                    {log.status === 'failed' && (
                      <span className="inline-flex items-center gap-1.5 font-medium text-red-700 dark:text-red-400">
                        <XCircle className="h-3.5 w-3.5" />
                        Gagal
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {log.durationMs} ms
                  </td>
                  <td className="px-4 py-3 max-w-md text-slate-600 dark:text-slate-300">
                    <div>{log.payloadSummary}</div>
                    {log.errorMessage && (
                      <div className="mt-0.5 text-[11px] text-red-600 dark:text-red-400">
                        Error: {log.errorMessage}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
