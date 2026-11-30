import React, { useEffect, useState } from 'react';
import { Activity, BellRing, Send, Webhook } from 'lucide-react';
import {
  fetchMonitoringConfig,
  fetchMonitoringEvents,
  reportMonitoringAlert,
  type MonitoringConfigStatus,
} from '../core/monitoring';
import type { MonitoringEvent, WorkflowDefinition } from '../core/types';

interface WebhookAndMonitoringViewProps {
  workflows: WorkflowDefinition[];
  onInboundWebhookMatched: (workflow: WorkflowDefinition, payload: Record<string, unknown>) => Promise<void>;
}

export const WebhookAndMonitoringView: React.FC<WebhookAndMonitoringViewProps> = ({
  workflows,
  onInboundWebhookMatched,
}) => {
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string>(workflows[0]?.id || 'wf-order-telegram');
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(
      {
        event: 'order.paid',
        invoice_id: 'INV-2026-0142',
        customer: 'CV Nusantara Logistik',
        amount: 2850000,
      },
      null,
      2
    )
  );
  const [dispatchResult, setDispatchResult] = useState('');
  const [monConfig, setMonConfig] = useState<MonitoringConfigStatus>({
    sentryConfigured: false,
    telegramConfigured: false,
    whatsappConfigured: false,
    githubConfigured: false,
    githubRepoSlug: '',
  });
  const [monEvents, setMonEvents] = useState<MonitoringEvent[]>([]);
  const [sendingTestAlert, setSendingTestAlert] = useState(false);

  useEffect(() => {
    void fetchMonitoringConfig().then(setMonConfig);
    void fetchMonitoringEvents().then(setMonEvents);
  }, []);

  const handleSimulateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatchResult('');
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(payloadText) as Record<string, unknown>;
    } catch {
      setDispatchResult('Format JSON payload tidak valid.');
      return;
    }

    const res = await fetch(`/api/webhooks/inbound/${encodeURIComponent(selectedWorkflowId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed),
    });
    const receipt = (await res.json()) as { accepted?: boolean; receiptId?: string; error?: string };
    if (!res.ok) {
      setDispatchResult(receipt.error || 'Webhook ditolak server.');
      return;
    }
    setDispatchResult(`Webhook diterima server (${receipt.receiptId}). Mengevaluasi alur kerja lokal...`);
    const targetWf = workflows.find((w) => w.id === selectedWorkflowId);
    if (targetWf) {
      await onInboundWebhookMatched(targetWf, parsed);
    }
  };

  const handleTriggerTestAlert = async () => {
    setSendingTestAlert(true);
    try {
      const recorded = await reportMonitoringAlert({
        severity: 'warning',
        source: 'manual-monitoring-test',
        workflowName: 'Uji Peringatan Lapisan 6',
        message: 'Simulasi peringatan kegagalan alur kerja ke Sentry, Telegram Bot, dan WhatsApp.',
      });
      if (recorded) {
        setMonEvents((prev) => [recorded, ...prev]);
      }
    } finally {
      setSendingTestAlert(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.domain';

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-4 dark:border-slate-800">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Integrasi Webhook API &amp; Monitoring Lapisan 6
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Uji endpoint webhook masuk secara langsung, inspeksi dokumentasi integrasi eksternal, dan pantau pengiriman alert Telegram / WhatsApp / Sentry.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Inbound Webhook Simulator & Docs */}
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Webhook className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>Simulator &amp; Endpoint Webhook Inbound</span>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 break-all">
            POST {origin}/api/webhooks/inbound/{selectedWorkflowId}
          </div>

          <form onSubmit={handleSimulateWebhook} className="space-y-4">
            <div>
              <label htmlFor="wh-target-wf" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Alur Kerja Sasaran
              </label>
              <select
                id="wh-target-wf"
                value={selectedWorkflowId}
                onChange={(e) => setSelectedWorkflowId(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {workflows.map((wf) => (
                  <option key={wf.id} value={wf.id}>
                    {wf.name} ({wf.id})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="wh-json-payload" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Payload JSON Uji
              </label>
              <textarea
                id="wh-json-payload"
                rows={6}
                value={payloadText}
                onChange={(e) => setPayloadText(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-blue-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              style={{ backgroundColor: 'var(--brand-accent)' }}
              className="inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Send className="h-3.5 w-3.5" />
              Kirim Webhook Uji
            </button>

            {dispatchResult && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{dispatchResult}</p>
            )}
          </form>
        </section>

        {/* Lapisan 6: Sentry, Telegram & WhatsApp Monitoring */}
        <section className="space-y-5 rounded-lg border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Monitoring Error &amp; Alerting HP</span>
            </div>
            <button
              type="button"
              onClick={handleTriggerTestAlert}
              disabled={sendingTestAlert}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <BellRing className="h-3.5 w-3.5" />
              {sendingTestAlert ? 'Mengirim...' : 'Uji Alert Monitoring'}
            </button>
          </div>

          <dl className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Sentry Runtime Tracking (`SENTRY_DSN`)</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {monConfig.sentryConfigured ? 'Aktif (DSN Terpasang)' : 'Boundary Lokal Aktif'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Telegram Bot API (`TELEGRAM_BOT_TOKEN`)</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {monConfig.telegramConfigured ? 'Terhubung ke Chat ID' : 'Siap via .env'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">WhatsApp Alert (`WHATSAPP_WEBHOOK_URL`)</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {monConfig.whatsappConfigured ? 'Terhubung (SSRF-Guarded)' : 'Siap via .env'}
              </dd>
            </div>
          </dl>

          <div>
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Jejak Peringatan Terbaru
            </h3>
            {monEvents.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Belum ada error atau peringatan yang tercatat pada sesi server ini.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 border-t border-slate-100 text-xs dark:divide-slate-800 dark:border-slate-800">
                {monEvents.slice(0, 6).map((ev) => (
                  <li key={ev.id} className="py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {ev.workflowName}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {new Date(ev.createdAt).toLocaleTimeString('id-ID')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600 dark:text-slate-300">{ev.message}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      Dikirim ke: {ev.dispatchedTo.join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
