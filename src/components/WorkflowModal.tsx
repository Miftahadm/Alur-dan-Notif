import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { ActionType, TriggerType, WorkflowDefinition } from '../core/types';

interface WorkflowModalProps {
  open: boolean;
  initialWorkflow: WorkflowDefinition | null;
  onClose: () => void;
  onSave: (workflow: WorkflowDefinition) => void;
}

export const WorkflowModal: React.FC<WorkflowModalProps> = ({
  open,
  initialWorkflow,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [triggerType, setTriggerType] = useState<TriggerType>('webhook');
  const [cronExpression, setCronExpression] = useState('*/15 * * * *');
  const [filterKey, setFilterKey] = useState('');
  const [filterValue, setFilterValue] = useState('');
  const [actionType, setActionType] = useState<ActionType>('http_webhook');
  const [targetUrl, setTargetUrl] = useState('https://httpbin.org/post');
  const [messageTemplate, setMessageTemplate] = useState('Peristiwa {{event}} diproses pada {{timestamp}}.');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (initialWorkflow) {
      setName(initialWorkflow.name);
      setDescription(initialWorkflow.description);
      setTriggerType(initialWorkflow.triggerType);
      setCronExpression(initialWorkflow.triggerConfig.cronExpression || '*/15 * * * *');
      setFilterKey(initialWorkflow.triggerConfig.filterKey || '');
      setFilterValue(initialWorkflow.triggerConfig.filterValue || '');
      setActionType(initialWorkflow.actionType);
      setTargetUrl(initialWorkflow.actionConfig.targetUrl || '');
      setMessageTemplate(initialWorkflow.actionConfig.messageTemplate);
    } else {
      setName('');
      setDescription('');
      setTriggerType('webhook');
      setCronExpression('*/15 * * * *');
      setFilterKey('');
      setFilterValue('');
      setActionType('http_webhook');
      setTargetUrl('https://httpbin.org/post');
      setMessageTemplate('Notifikasi baru untuk {{customer}} ({{invoice_id}}).');
    }
  }, [open, initialWorkflow]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) {
      setError('Nama alur kerja minimal 3 karakter.');
      return;
    }

    const id =
      initialWorkflow?.id ||
      `wf-${name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 24)}-${Math.random().toString(36).slice(2, 6)}`;

    const nextWorkflow: WorkflowDefinition = {
      id,
      name: name.trim(),
      description: description.trim() || 'Alur otomasi lokal dan cloud.',
      enabled: initialWorkflow ? initialWorkflow.enabled : true,
      triggerType,
      triggerConfig: {
        endpointPath: triggerType === 'webhook' ? `/api/webhooks/inbound/${id}` : undefined,
        cronExpression: triggerType === 'cron' ? cronExpression.trim() : undefined,
        filterKey: filterKey.trim() || undefined,
        filterValue: filterValue.trim() || undefined,
        watchedTable: triggerType === 'storage_change' ? 'workflows' : undefined,
      },
      actionType,
      actionConfig: {
        targetUrl: targetUrl.trim() || undefined,
        messageTemplate: messageTemplate.trim() || 'Eksekusi alur selesai.',
        includeSnapshot: actionType === 'export_snapshot',
      },
      runCount: initialWorkflow?.runCount ?? 0,
      lastRunAt: initialWorkflow?.lastRunAt ?? null,
      lastStatus: initialWorkflow?.lastStatus ?? 'idle',
      updatedAt: new Date().toISOString(),
      revision: (initialWorkflow?.revision ?? 0) + 1,
    };

    onSave(nextWorkflow);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workflow-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <h3 id="workflow-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {initialWorkflow ? 'Edit Alur Kerja' : 'Buat Alur Kerja Baru'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="wf-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Nama Alur Kerja
            </label>
            <input
              id="wf-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Notifikasi Pesanan Baru ke Telegram"
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="wf-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Deskripsi Singkat
            </label>
            <input
              id="wf-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Menghilangkan copy-paste manual antar POS dan Telegram"
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="wf-trigger" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Pemicu (Trigger)
              </label>
              <select
                id="wf-trigger"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value as TriggerType)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="webhook">Webhook Inbound (API)</option>
                <option value="cron">Penjadwalan Cron</option>
                <option value="storage_change">Perubahan Database Lokal</option>
                <option value="manual">Eksekusi Manual</option>
              </select>
            </div>

            <div>
              <label htmlFor="wf-action" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Aksi Otomatis (Action)
              </label>
              <select
                id="wf-action"
                value={actionType}
                onChange={(e) => setActionType(e.target.value as ActionType)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="http_webhook">Kirim HTTP Webhook Keluar</option>
                <option value="telegram_alert">Kirim Alert Bot Telegram</option>
                <option value="whatsapp_alert">Kirim Alert Webhook WhatsApp</option>
                <option value="export_snapshot">Buat Snapshot Laporan Lokal</option>
                <option value="local_transform">Transformasi Data Lokal</option>
              </select>
            </div>
          </div>

          {triggerType === 'cron' && (
            <div>
              <label htmlFor="wf-cron" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Ekspresi Cron (5 Kolom)
              </label>
              <input
                id="wf-cron"
                type="text"
                value={cronExpression}
                onChange={(e) => setCronExpression(e.target.value)}
                placeholder="*/15 * * * *"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          {triggerType === 'webhook' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wf-filter-key" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Filter Key Payload (Opsional)
                </label>
                <input
                  id="wf-filter-key"
                  type="text"
                  value={filterKey}
                  onChange={(e) => setFilterKey(e.target.value)}
                  placeholder="event"
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="wf-filter-val" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Filter Value (Opsional)
                </label>
                <input
                  id="wf-filter-val"
                  type="text"
                  value={filterValue}
                  onChange={(e) => setFilterValue(e.target.value)}
                  placeholder="order.paid"
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {actionType === 'http_webhook' && (
            <div>
              <label htmlFor="wf-target-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                URL Webhook Tujuan
              </label>
              <input
                id="wf-target-url"
                type="url"
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://hooks.example.com/endpoint"
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          )}

          <div>
            <label htmlFor="wf-template" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Template Pesan / Ringkasan Aksi
            </label>
            <textarea
              id="wf-template"
              rows={3}
              value={messageTemplate}
              onChange={(e) => setMessageTemplate(e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              Simpan Alur
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
