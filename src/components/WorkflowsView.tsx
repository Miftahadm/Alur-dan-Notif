import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Edit3,
  Play,
  Plus,
  Power,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { ExecutionLog, WorkflowDefinition } from '../core/types';

interface WorkflowsViewProps {
  workflows: WorkflowDefinition[];
  logs: ExecutionLog[];
  pendingSyncCount: number;
  runningWorkflowId: string | null;
  onCreateNew: () => void;
  onEdit: (wf: WorkflowDefinition) => void;
  onToggleEnabled: (wf: WorkflowDefinition) => void;
  onRunNow: (wf: WorkflowDefinition) => void;
  onRequestDelete: (wf: WorkflowDefinition) => void;
}

const TRIGGER_LABELS: Record<WorkflowDefinition['triggerType'], string> = {
  webhook: 'Webhook Inbound',
  cron: 'Penjadwalan Cron',
  storage_change: 'Perubahan DB Lokal',
  manual: 'Manual',
};

const ACTION_LABELS: Record<WorkflowDefinition['actionType'], string> = {
  http_webhook: 'HTTP Webhook',
  telegram_alert: 'Telegram Bot',
  whatsapp_alert: 'WhatsApp Webhook',
  export_snapshot: 'Snapshot Laporan',
  local_transform: 'Transformasi Lokal',
};

export const WorkflowsView: React.FC<WorkflowsViewProps> = ({
  workflows,
  logs,
  pendingSyncCount,
  runningWorkflowId,
  onCreateNew,
  onEdit,
  onToggleEnabled,
  onRunNow,
  onRequestDelete,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | WorkflowDefinition['triggerType']>('all');

  const filtered = useMemo(() => {
    return workflows.filter((wf) => {
      const matchesFilter = filterType === 'all' || wf.triggerType === filterType;
      const q = search.trim().toLowerCase();
      const matchesQuery =
        !q ||
        wf.name.toLowerCase().includes(q) ||
        wf.description.toLowerCase().includes(q) ||
        wf.id.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [workflows, filterType, search]);

  const successRate = useMemo(() => {
    if (logs.length === 0) return '100%';
    const ok = logs.filter((l) => l.status === 'success').length;
    return `${Math.round((ok / logs.length) * 100)}%`;
  }, [logs]);

  const activeCronCount = useMemo(
    () => workflows.filter((w) => w.enabled && w.triggerType === 'cron').length,
    [workflows]
  );

  const renderStatusIndicator = (status: WorkflowDefinition['lastStatus']) => {
    if (status === 'nominal') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Nominal
        </span>
      );
    }
    if (status === 'warning') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          Perhatian
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 dark:text-red-400">
          <XCircle className="h-3.5 w-3.5" />
          Gagal
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
        <Clock className="h-3.5 w-3.5" />
        Siap
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* 4-column unboxed metric strip separated by subtle hairline dividers */}
      <section className="grid grid-cols-2 divide-x divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-4 lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Alur Kerja</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {workflows.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {workflows.filter((w) => w.enabled).length} aktif beroperasi
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Keberhasilan Eksekusi</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {successRate}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Dari {logs.length} eksekusi tercatat
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Antrean Sync Lokal</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {pendingSyncCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {pendingSyncCount === 0 ? 'Semua perubahan tersinkron' : 'Menunggu sinkronisasi Drive'}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Jadwal Cron Aktif</p>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {activeCronCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Penjadwal otomatis offline-ready
          </p>
        </div>
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'webhook', label: 'Webhook' },
              { key: 'cron', label: 'Cron' },
              { key: 'storage_change', label: 'DB Lokal' },
              { key: 'manual', label: 'Manual' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterType(tab.key)}
              className={`rounded-sm px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterType === tab.key
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau ID alur..."
            className="w-full rounded-md border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* High-Density Workflow Data Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white p-12 text-center dark:border-slate-700 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Belum ada alur kerja yang cocok
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Buat alur otomasi Trigger-Action pertama Anda untuk menggantikan input manual.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            style={{ backgroundColor: 'var(--brand-accent)' }}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            <Plus className="h-3.5 w-3.5" />
            Buat Alur Pertama
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                <th className="px-4 py-3 font-medium">Alur Kerja</th>
                <th className="px-4 py-3 font-medium">Pemicu &amp; Aksi</th>
                <th className="px-4 py-3 font-medium">Kondisi</th>
                <th className="px-4 py-3 text-right font-medium">Eksekusi</th>
                <th className="px-4 py-3 text-right font-medium">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filtered.map((wf) => (
                <tr
                  key={wf.id}
                  className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3.5 align-top">
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{wf.name}</div>
                    <div className="mt-0.5 max-w-md text-slate-500 dark:text-slate-400">{wf.description}</div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400 dark:text-slate-500">
                      ID: {wf.id} · Rev {wf.revision}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 align-top whitespace-nowrap">
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      {TRIGGER_LABELS[wf.triggerType]}
                    </div>
                    <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                      Aksi: {ACTION_LABELS[wf.actionType]}
                    </div>
                    {wf.triggerType === 'cron' && wf.triggerConfig.cronExpression && (
                      <div className="mt-1 font-mono text-[11px] text-slate-500">
                        {wf.triggerConfig.cronExpression}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3.5 align-top whitespace-nowrap">
                    <div>{renderStatusIndicator(wf.lastStatus)}</div>
                    <div className="mt-1 text-slate-500 dark:text-slate-400">
                      {wf.enabled ? 'Aktif' : 'Dijeda'}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-right align-top whitespace-nowrap tabular-nums">
                    <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                      {wf.runCount}x
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {wf.lastRunAt
                        ? new Date(wf.lastRunAt).toLocaleString('id-ID', {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          })
                        : 'Belum pernah'}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRunNow(wf)}
                        disabled={runningWorkflowId === wf.id}
                        title="Jalankan Sekarang"
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <Play className="h-3 w-3" />
                        {runningWorkflowId === wf.id ? 'Jalan...' : 'Jalankan'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleEnabled(wf)}
                        title={wf.enabled ? 'Jeda Alur' : 'Aktifkan Alur'}
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        aria-label={wf.enabled ? 'Jeda alur' : 'Aktifkan alur'}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onEdit(wf)}
                        title="Edit Alur"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        aria-label="Edit alur"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestDelete(wf)}
                        title="Hapus Alur"
                        className="rounded-md border border-slate-200 p-1.5 text-red-600 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/40"
                        aria-label="Hapus alur"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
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
