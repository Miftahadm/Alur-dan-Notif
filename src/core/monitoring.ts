import type { MonitoringEvent } from './types';

export interface MonitoringConfigStatus {
  sentryConfigured: boolean;
  telegramConfigured: boolean;
  whatsappConfigured: boolean;
  githubConfigured: boolean;
  githubRepoSlug: string;
}

export async function reportMonitoringAlert(input: {
  severity: 'info' | 'warning' | 'error';
  source: string;
  workflowName: string;
  message: string;
  stack?: string;
}): Promise<MonitoringEvent | null> {
  try {
    const res = await fetch('/api/monitoring/alert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { event?: MonitoringEvent };
    return data.event ?? null;
  } catch {
    return null;
  }
}

export async function fetchMonitoringConfig(): Promise<MonitoringConfigStatus> {
  try {
    const res = await fetch('/api/monitoring/config');
    if (!res.ok) throw new Error('Failed to fetch monitoring config');
    return (await res.json()) as MonitoringConfigStatus;
  } catch {
    return {
      sentryConfigured: false,
      telegramConfigured: false,
      whatsappConfigured: false,
      githubConfigured: false,
      githubRepoSlug: '',
    };
  }
}

export async function fetchMonitoringEvents(): Promise<MonitoringEvent[]> {
  try {
    const res = await fetch('/api/monitoring/events');
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: MonitoringEvent[] };
    return data.events ?? [];
  } catch {
    return [];
  }
}

export function attachGlobalErrorMonitoring(onCaptured?: (event: MonitoringEvent) => void): () => void {
  const onWindowError = (event: ErrorEvent) => {
    void reportMonitoringAlert({
      severity: 'error',
      source: 'sentry-client-boundary',
      workflowName: 'Runtime UI',
      message: event.message || 'Unhandled client exception',
      stack: event.error instanceof Error ? event.error.stack : undefined,
    }).then((recorded) => {
      if (recorded && onCaptured) onCaptured(recorded);
    });
  };

  const onUnhandledRejection = (event: PromiseRejectionEvent) => {
    const msg = event.reason instanceof Error ? event.reason.message : String(event.reason);
    void reportMonitoringAlert({
      severity: 'error',
      source: 'sentry-client-promise',
      workflowName: 'Async Promise',
      message: msg,
      stack: event.reason instanceof Error ? event.reason.stack : undefined,
    }).then((recorded) => {
      if (recorded && onCaptured) onCaptured(recorded);
    });
  };

  window.addEventListener('error', onWindowError);
  window.addEventListener('unhandledrejection', onUnhandledRejection);
  return () => {
    window.removeEventListener('error', onWindowError);
    window.removeEventListener('unhandledrejection', onUnhandledRejection);
  };
}
