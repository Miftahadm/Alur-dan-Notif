import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  Cloud,
  Database,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  Settings2,
  Workflow,
  X,
} from 'lucide-react';
import { AdminWhiteLabelPanel } from './admin/AdminWhiteLabelPanel';
import { ApkAndReleasesView } from './components/ApkAndReleasesView';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardOverviewView } from './components/DashboardOverviewView';
import { LogsAndExportView } from './components/LogsAndExportView';
import { PinLockOverlay } from './components/PinLockOverlay';
import { SyncAndOfflineView } from './components/SyncAndOfflineView';
import { WebhookAndMonitoringView } from './components/WebhookAndMonitoringView';
import { WorkflowModal } from './components/WorkflowModal';
import { WorkflowsView } from './components/WorkflowsView';
import {
  generateOfficialExcelBlob,
  generateOfficialPdfBlob,
  triggerBlobDownload,
} from './core/export-service';
import { attachGlobalErrorMonitoring, reportMonitoringAlert } from './core/monitoring';
import { evaluateWorkflowTrigger, parseCronIntervalMs } from './core/trigger-engine';
import type {
  ExecutionLog,
  SecurityPinRecord,
  SyncMetadata,
  SyncQueueItem,
  VersionChangelogEntry,
  WhiteLabelConfig,
  WorkflowDefinition,
} from './core/types';
import {
  appendChangelogLocally,
  appendExecutionLogLocally,
  DEFAULT_WHITE_LABEL,
  deleteWorkflowLocally,
  loadFullSnapshot,
  markQueueSynced,
  replaceLocalStateFromCloud,
  savePinLocally,
  saveWhiteLabelLocally,
  saveWorkflowLocally,
} from './storage/indexeddb-engine';
import { initializeDualLayerStorage } from './storage/sqlite-adapter';
import {
  getDriveAccessToken,
  initDriveAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from './sync/google-drive-auth';
import {
  buildLocalCloudPayload,
  downloadRemoteSnapshot,
  findRemoteSnapshotFile,
  uploadOfficialReportToDriveFiles,
  uploadSnapshotToAppData,
  type RemoteDriveFileMeta,
} from './sync/google-drive-sync';

type NavTab = 'dashboard' | 'workflows' | 'logs' | 'sync' | 'webhooks' | 'apk' | 'admin';

const NAV_ITEMS: Array<{ key: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'dashboard', label: 'Dasbor & Panduan', icon: LayoutDashboard },
  { key: 'workflows', label: 'Alur Kerja', icon: Workflow },
  { key: 'logs', label: 'Eksekusi & Log', icon: FileSpreadsheet },
  { key: 'sync', label: 'Sinkronisasi & Offline', icon: Database },
  { key: 'webhooks', label: 'Webhook & API', icon: Activity },
  { key: 'apk', label: 'Distribusi APK & Rilis', icon: GitBranch },
  { key: 'admin', label: 'Panel Admin', icon: Settings2 },
];

type PendingConfirm =
  | { type: 'delete_workflow'; workflow: WorkflowDefinition }
  | { type: 'push_drive'; remoteMeta: RemoteDriveFileMeta | null; hasConflict: boolean }
  | { type: 'pull_drive'; remoteMeta: RemoteDriveFileMeta }
  | { type: 'upload_pdf_drive' };

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loadingDb, setLoadingDb] = useState(true);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Local DB State
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>([]);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [syncQueue, setSyncQueue] = useState<SyncQueueItem[]>([]);
  const [whiteLabel, setWhiteLabel] = useState<WhiteLabelConfig>(DEFAULT_WHITE_LABEL);
  const [changelog, setChangelog] = useState<VersionChangelogEntry[]>([]);
  const [pinRecord, setPinRecord] = useState<SecurityPinRecord | null>(null);
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [syncMeta, setSyncMeta] = useState<SyncMetadata>({
    id: 'sync_meta',
    lastSyncedAt: null,
    lastSyncedChecksum: '',
    lastSyncedRevision: 0,
    driveFileId: null,
  });

  // Google Drive Auth State (token strictly in memory)
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [hasDriveToken, setHasDriveToken] = useState(false);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [syncStatusMessage, setSyncStatusMessage] = useState('');

  // Modals & Busy States
  const [workflowModalOpen, setWorkflowModalOpen] = useState(false);
  const [editingWorkflow, setEditingWorkflow] = useState<WorkflowDefinition | null>(null);
  const [runningWorkflowId, setRunningWorkflowId] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [bannerToast, setBannerToast] = useState<string>('');

  const lastCronTickRef = useRef<Record<string, number>>({});

  const showNotice = useCallback((msg: string) => {
    setBannerToast(msg);
    setTimeout(() => {
      setBannerToast((curr) => (curr === msg ? '' : curr));
    }, 4500);
  }, []);

  const refreshFromLocalDb = useCallback(async () => {
    const snap = await loadFullSnapshot();
    setWorkflows(snap.workflows);
    setLogs(snap.logs);
    setSyncQueue(snap.syncQueue);
    setWhiteLabel(snap.whiteLabel);
    setChangelog(snap.changelog);
    setPinRecord(snap.pinRecord);
    setSyncMeta(snap.syncMeta);
  }, []);

  // Initialize Dual-Layer Offline Storage & Global Monitoring
  useEffect(() => {
    let active = true;
    initializeDualLayerStorage()
      .then((snap) => {
        if (!active) return;
        setWorkflows(snap.workflows);
        setLogs(snap.logs);
        setSyncQueue(snap.syncQueue);
        setWhiteLabel(snap.whiteLabel);
        setChangelog(snap.changelog);
        setPinRecord(snap.pinRecord);
        setSyncMeta(snap.syncMeta);
      })
      .finally(() => {
        if (active) setLoadingDb(false);
      });

    const detachMonitoring = attachGlobalErrorMonitoring();
    return () => {
      active = false;
      detachMonitoring();
    };
  }, []);

  // Apply White-Label Theme & Accent Color in Real Time
  useEffect(() => {
    document.documentElement.style.setProperty('--brand-accent', whiteLabel.accentColor || '#1D4ED8');
    document.documentElement.classList.toggle('dark', whiteLabel.themeMode === 'dark');
    document.title = `${whiteLabel.appName} — ${whiteLabel.companyName}`;
  }, [whiteLabel]);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Firebase Auth listener for Google Drive
  useEffect(() => {
    const unsub = initDriveAuth(
      (user) => {
        setDriveUser(user);
        setHasDriveToken(Boolean(getDriveAccessToken()));
      },
      (user) => {
        setDriveUser(user);
        setHasDriveToken(Boolean(getDriveAccessToken()));
      }
    );
    return () => unsub();
  }, []);

  // Execute a workflow (Trigger-Action engine)
  const executeWorkflow = useCallback(
    async (
      wf: WorkflowDefinition,
      sourceLabel: string,
      payload: Record<string, unknown> = {}
    ) => {
      setRunningWorkflowId(wf.id);
      const started = performance.now();
      const enrichedPayload: Record<string, unknown> = {
        timestamp: new Date().toISOString(),
        workflow_id: wf.id,
        entity_id: wf.id,
        ...payload,
      };

      const evalResult = evaluateWorkflowTrigger(wf, enrichedPayload);
      let status: ExecutionLog['status'] = 'success';
      let errorMessage: string | undefined;
      let summary = evalResult.renderedMessage || wf.actionConfig.messageTemplate;

      try {
        if (!evalResult.matched && sourceLabel !== 'Eksekusi Manual') {
          status = 'success';
          summary = `Dilewati: ${evalResult.reason}`;
        } else if (wf.actionType === 'http_webhook' && wf.actionConfig.targetUrl) {
          if (!navigator.onLine) {
            status = 'queued_offline';
            summary = `[Offline Queue] ${summary}`;
          } else {
            const proxyRes = await fetch('/api/workflows/execute-webhook', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                workflowId: wf.id,
                targetUrl: wf.actionConfig.targetUrl,
                payload: { message: summary, ...enrichedPayload },
              }),
            });
            const proxyData = (await proxyRes.json()) as {
              ok?: boolean;
              status?: number;
              error?: string;
            };
            if (!proxyRes.ok || !proxyData.ok) {
              throw new Error(proxyData.error || `HTTP ${proxyData.status || proxyRes.status}`);
            }
          }
        } else if (wf.actionType === 'telegram_alert' || wf.actionType === 'whatsapp_alert') {
          if (!navigator.onLine) {
            status = 'queued_offline';
            summary = `[Offline Alert Queue] ${summary}`;
          } else {
            await reportMonitoringAlert({
              severity: 'info',
              source: wf.actionType,
              workflowName: wf.name,
              message: summary,
            });
          }
        }
      } catch (err) {
        status = 'failed';
        errorMessage = err instanceof Error ? err.message : 'Eksekusi aksi gagal.';
        if (navigator.onLine) {
          void reportMonitoringAlert({
            severity: 'error',
            source: 'workflow-executor',
            workflowName: wf.name,
            message: errorMessage,
          });
        }
      }

      const durationMs = Math.max(1, Math.round(performance.now() - started));
      const logEntry: ExecutionLog = {
        id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        workflowId: wf.id,
        workflowName: wf.name,
        triggerSource: sourceLabel,
        status,
        durationMs,
        payloadSummary: summary,
        errorMessage,
        executedAt: new Date().toISOString(),
        syncedToDrive: false,
      };

      const updatedWorkflow: WorkflowDefinition = {
        ...wf,
        runCount: wf.runCount + 1,
        lastRunAt: logEntry.executedAt,
        lastStatus: status === 'failed' ? 'error' : status === 'queued_offline' ? 'warning' : 'nominal',
        updatedAt: logEntry.executedAt,
        revision: wf.revision + 1,
      };

      await appendExecutionLogLocally(logEntry);
      await saveWorkflowLocally(updatedWorkflow);
      await refreshFromLocalDb();
      setRunningWorkflowId(null);
    },
    [refreshFromLocalDb]
  );

  // Cron scheduler loop
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      for (const wf of workflows) {
        if (!wf.enabled || wf.triggerType !== 'cron') continue;
        const intervalMs = parseCronIntervalMs(wf.triggerConfig.cronExpression || '*/15 * * * *');
        const lastTick = lastCronTickRef.current[wf.id] ?? (wf.lastRunAt ? Date.parse(wf.lastRunAt) : now);
        if (now - lastTick >= intervalMs) {
          lastCronTickRef.current[wf.id] = now;
          void executeWorkflow(wf, `Cron (${wf.triggerConfig.cronExpression || '*/15 * * * *'})`);
        }
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [workflows, executeWorkflow]);

  // Poll inbound webhook queue when online
  useEffect(() => {
    if (!isOnline) return;
    const poll = setInterval(async () => {
      try {
        const res = await fetch('/api/webhooks/inbound-events');
        if (!res.ok) return;
        const data = (await res.json()) as {
          events?: Array<{
            receiptId: string;
            workflowId: string;
            payload: Record<string, unknown>;
            processed: boolean;
          }>;
        };
        const unprocessed = (data.events || []).filter((e) => !e.processed);
        for (const ev of unprocessed) {
          await fetch(`/api/webhooks/inbound-events/${encodeURIComponent(ev.receiptId)}/ack`, {
            method: 'POST',
          });
          const target = workflows.find((w) => w.id === ev.workflowId);
          if (target) {
            await executeWorkflow(target, 'Inbound Webhook', ev.payload || {});
          }
        }
      } catch {
        // Silent retry on next interval
      }
    }, 8000);
    return () => clearInterval(poll);
  }, [isOnline, workflows, executeWorkflow]);

  // Handlers
  const handleSaveWorkflow = async (wf: WorkflowDefinition) => {
    await saveWorkflowLocally(wf);
    await appendChangelogLocally({
      id: `chg_${Date.now()}`,
      version: '1.4.x',
      author: 'Operator',
      summary: `${editingWorkflow ? 'Memperbarui' : 'Menambahkan'} alur kerja "${wf.name}".`,
      createdAt: new Date().toISOString(),
    });
    await refreshFromLocalDb();
    setWorkflowModalOpen(false);
    setEditingWorkflow(null);
    showNotice(`Alur "${wf.name}" disimpan ke database lokal.`);
  };

  const handleToggleWorkflow = async (wf: WorkflowDefinition) => {
    const updated: WorkflowDefinition = {
      ...wf,
      enabled: !wf.enabled,
      updatedAt: new Date().toISOString(),
      revision: wf.revision + 1,
    };
    await saveWorkflowLocally(updated);
    await refreshFromLocalDb();
  };

  const handleUpdateBrand = async (next: WhiteLabelConfig, summary: string) => {
    setWhiteLabel(next);
    await saveWhiteLabelLocally(next);
    await appendChangelogLocally({
      id: `chg_${Date.now()}`,
      version: '1.4.x',
      author: 'Admin White-Label',
      summary,
      createdAt: new Date().toISOString(),
    });
    await refreshFromLocalDb();
  };

  const handleSavePin = async (record: SecurityPinRecord) => {
    await savePinLocally(record);
    setPinUnlocked(true);
    await refreshFromLocalDb();
  };

  const handleConnectDrive = async () => {
    try {
      const result = await signInWithGoogleDrive();
      setDriveUser(result.user);
      setHasDriveToken(true);
      setSyncStatusMessage(`Terhubung ke Google Drive (${result.user.email}).`);
    } catch (err) {
      setSyncStatusMessage(
        err instanceof Error ? err.message : 'Gagal menghubungkan akun Google Drive.'
      );
    }
  };

  const handleDisconnectDrive = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setHasDriveToken(false);
    setSyncStatusMessage('Sesi Google Drive ditutup.');
  };

  const handleRequestPushToDrive = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setSyncStatusMessage('Silakan masuk dengan Google Drive terlebih dahulu.');
      return;
    }
    setSyncingDrive(true);
    setSyncStatusMessage('Memeriksa status snapshot di Google Drive AppData...');
    try {
      const remoteMeta = await findRemoteSnapshotFile(token);
      const pendingLocal = syncQueue.some((q) => q.status === 'pending');
      const hasConflict = Boolean(
        remoteMeta &&
          remoteMeta.revision > syncMeta.lastSyncedRevision &&
          remoteMeta.checksum !== syncMeta.lastSyncedChecksum &&
          pendingLocal
      );
      setPendingConfirm({ type: 'push_drive', remoteMeta, hasConflict });
    } catch (err) {
      setSyncStatusMessage(err instanceof Error ? err.message : 'Gagal memeriksa Google Drive.');
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleRequestPullFromDrive = async () => {
    const token = getDriveAccessToken();
    if (!token) return;
    setSyncingDrive(true);
    setSyncStatusMessage('Mencari snapshot cloud di Google Drive AppData...');
    try {
      const remoteMeta = await findRemoteSnapshotFile(token);
      if (!remoteMeta) {
        setSyncStatusMessage('Belum ada snapshot tersimpan di Google Drive AppData Anda.');
        return;
      }
      setPendingConfirm({ type: 'pull_drive', remoteMeta });
    } catch (err) {
      setSyncStatusMessage(err instanceof Error ? err.message : 'Gagal memeriksa Google Drive.');
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      if (pendingConfirm.type === 'delete_workflow') {
        await deleteWorkflowLocally(pendingConfirm.workflow.id);
        await refreshFromLocalDb();
        showNotice(`Alur "${pendingConfirm.workflow.name}" dihapus.`);
      } else if (pendingConfirm.type === 'push_drive') {
        const token = getDriveAccessToken();
        if (!token) throw new Error('Token Google Drive tidak tersedia.');
        const nextRev = Math.max(syncMeta.lastSyncedRevision, pendingConfirm.remoteMeta?.revision ?? 0) + 1;
        const payload = await buildLocalCloudPayload(workflows, logs, whiteLabel, changelog, nextRev);
        const updatedMeta = await uploadSnapshotToAppData(
          token,
          payload,
          pendingConfirm.remoteMeta?.id ?? syncMeta.driveFileId
        );
        await markQueueSynced(updatedMeta, logs);
        await refreshFromLocalDb();
        setSyncStatusMessage(
          `Sinkronisasi berhasil ke Google Drive (Rev #${updatedMeta.lastSyncedRevision}).`
        );
      } else if (pendingConfirm.type === 'pull_drive') {
        const token = getDriveAccessToken();
        if (!token) throw new Error('Token Google Drive tidak tersedia.');
        const cloud = await downloadRemoteSnapshot(token, pendingConfirm.remoteMeta.id);
        await replaceLocalStateFromCloud(
          {
            workflows: cloud.workflows || [],
            logs: cloud.logs || [],
            whiteLabel: cloud.whiteLabel || DEFAULT_WHITE_LABEL,
            changelog: cloud.changelog || [],
          },
          {
            id: 'sync_meta',
            lastSyncedAt: cloud.updatedAt,
            lastSyncedChecksum: cloud.checksum,
            lastSyncedRevision: cloud.revision,
            driveFileId: pendingConfirm.remoteMeta.id,
          }
        );
        await refreshFromLocalDb();
        setSyncStatusMessage(`Data lokal berhasil dipulihkan dari Google Drive (Rev #${cloud.revision}).`);
      } else if (pendingConfirm.type === 'upload_pdf_drive') {
        const token = getDriveAccessToken();
        if (!token) throw new Error('Token Google Drive tidak tersedia.');
        const { blob, filename } = generateOfficialPdfBlob({
          workflows,
          logs,
          changelog,
          brand: whiteLabel,
        });
        const uploaded = await uploadOfficialReportToDriveFiles(token, blob, filename);
        showNotice(`Laporan "${uploaded.name}" berhasil diarsipkan ke Google Drive Anda.`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Operasi gagal dijalankan.';
      setSyncStatusMessage(msg);
      showNotice(msg);
    } finally {
      setConfirmBusy(false);
      setPendingConfirm(null);
    }
  };

  const pendingSyncCount = useMemo(
    () => syncQueue.filter((q) => q.status === 'pending').length,
    [syncQueue]
  );

  const activeNavTitle = NAV_ITEMS.find((i) => i.key === activeTab)?.label || 'Dasbor & Panduan';

  if (loadingDb) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-300">
        Memuat database lokal Offline-First...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {pinRecord?.enabled && !pinUnlocked && (
        <PinLockOverlay
          appName={whiteLabel.appName}
          pinRecord={pinRecord}
          onUnlock={() => setPinUnlocked(true)}
        />
      )}

      <div className="flex min-h-screen">
        {/* Sidebar Navigation (256px) */}
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
            mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              {whiteLabel.logoDataUrl ? (
                <img
                  src={whiteLabel.logoDataUrl}
                  alt={whiteLabel.appName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 shrink-0 rounded-sm object-contain"
                />
              ) : (
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--brand-accent)' }}
                >
                  AN
                </div>
              )}
              <span className="truncate font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
                {whiteLabel.appName}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-md p-1 text-slate-500 lg:hidden"
              aria-label="Tutup menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.key);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-4 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <div className="truncate font-medium text-slate-700 dark:text-slate-300">
              {whiteLabel.companyName}
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span>{isOnline ? 'Koneksi Online' : 'Offline-First Aktif'}</span>
              {pinRecord?.enabled && (
                <button
                  type="button"
                  onClick={() => setPinUnlocked(false)}
                  className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 dark:text-slate-300"
                >
                  <Lock className="h-3 w-3" />
                  Kunci
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* Top Header Contract: Breadcrumb Left — Status & Primary Action Right */}
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Buka menu navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
                <span className="font-medium text-slate-700 dark:text-slate-300">{whiteLabel.appName}</span>
                <span aria-hidden="true">/</span>
                <span className="font-semibold text-slate-900 dark:text-white">{activeNavTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <span className="hidden md:inline-block text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                {isOnline ? 'Online' : 'Offline'} · {pendingSyncCount} antrean lokal
              </span>

              {hasDriveToken ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('sync')}
                  className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Cloud className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  Drive Terhubung
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleConnectDrive()}
                  className="hidden sm:inline-flex gsi-material-button"
                >
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg viewBox="0 0 48 48" style={{ display: 'block' }}>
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
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">Sign in with Google</span>
                  </div>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setEditingWorkflow(null);
                  setWorkflowModalOpen(true);
                }}
                style={{ backgroundColor: 'var(--brand-accent)' }}
                className="inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Buat Alur Baru
              </button>
            </div>
          </header>

          {bannerToast && (
            <div className="border-b border-slate-200 bg-slate-100 px-6 py-2 text-xs font-medium text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
              {bannerToast}
            </div>
          )}

          {/* Main Viewport */}
          <main className="mx-auto w-full max-w-[1240px] flex-1 p-6">
            {activeTab === 'dashboard' && (
              <DashboardOverviewView
                brand={whiteLabel}
                workflows={workflows}
                logs={logs}
                pendingSyncCount={pendingSyncCount}
                hasDriveToken={hasDriveToken}
                syncMeta={syncMeta}
                onNavigate={(tab) => setActiveTab(tab)}
                onCreateWorkflow={() => {
                  setEditingWorkflow(null);
                  setWorkflowModalOpen(true);
                }}
              />
            )}

            {activeTab === 'workflows' && (
              <WorkflowsView
                workflows={workflows}
                logs={logs}
                pendingSyncCount={pendingSyncCount}
                runningWorkflowId={runningWorkflowId}
                onCreateNew={() => {
                  setEditingWorkflow(null);
                  setWorkflowModalOpen(true);
                }}
                onEdit={(wf) => {
                  setEditingWorkflow(wf);
                  setWorkflowModalOpen(true);
                }}
                onToggleEnabled={(wf) => void handleToggleWorkflow(wf)}
                onRunNow={(wf) => void executeWorkflow(wf, 'Eksekusi Manual')}
                onRequestDelete={(wf) => setPendingConfirm({ type: 'delete_workflow', workflow: wf })}
              />
            )}

            {activeTab === 'logs' && (
              <LogsAndExportView
                logs={logs}
                driveConnected={hasDriveToken}
                onExportPdf={() => {
                  const { blob, filename } = generateOfficialPdfBlob({
                    workflows,
                    logs,
                    changelog,
                    brand: whiteLabel,
                  });
                  triggerBlobDownload(blob, filename);
                  showNotice(`Laporan PDF "${filename}" berhasil diunduh.`);
                }}
                onExportExcel={() => {
                  const { blob, filename } = generateOfficialExcelBlob({
                    workflows,
                    logs,
                    changelog,
                    brand: whiteLabel,
                  });
                  triggerBlobDownload(blob, filename);
                  showNotice(`Workbook Excel "${filename}" berhasil diunduh.`);
                }}
                onRequestUploadPdfToDrive={() => setPendingConfirm({ type: 'upload_pdf_drive' })}
              />
            )}

            {activeTab === 'sync' && (
              <SyncAndOfflineView
                isOnline={isOnline}
                driveUser={driveUser}
                hasDriveToken={hasDriveToken}
                syncing={syncingDrive}
                syncStatusMessage={syncStatusMessage}
                syncMeta={syncMeta}
                syncQueue={syncQueue}
                onConnectDrive={() => void handleConnectDrive()}
                onDisconnectDrive={() => void handleDisconnectDrive()}
                onRequestPushToDrive={() => void handleRequestPushToDrive()}
                onRequestPullFromDrive={() => void handleRequestPullFromDrive()}
              />
            )}

            {activeTab === 'webhooks' && (
              <WebhookAndMonitoringView
                workflows={workflows}
                onInboundWebhookMatched={async (wf, payload) => {
                  await executeWorkflow(wf, 'Inbound Webhook', payload);
                  showNotice(`Webhook memicu alur "${wf.name}".`);
                }}
              />
            )}

            {activeTab === 'apk' && (
              <ApkAndReleasesView
                brand={whiteLabel}
                changelog={changelog}
                onAddChangelogEntry={async (version, summary) => {
                  await appendChangelogLocally({
                    id: `chg_${Date.now()}`,
                    version,
                    author: 'Release Manager',
                    summary,
                    createdAt: new Date().toISOString(),
                  });
                  await refreshFromLocalDb();
                  showNotice(`Catatan versi v${version} tersimpan.`);
                }}
              />
            )}

            {activeTab === 'admin' && (
              <AdminWhiteLabelPanel
                brand={whiteLabel}
                pinRecord={pinRecord}
                onUpdateBrand={handleUpdateBrand}
                onSavePin={handleSavePin}
              />
            )}
          </main>
        </div>
      </div>

      {/* Create / Edit Workflow Modal */}
      <WorkflowModal
        open={workflowModalOpen}
        initialWorkflow={editingWorkflow}
        onClose={() => {
          setWorkflowModalOpen(false);
          setEditingWorkflow(null);
        }}
        onSave={(wf) => void handleSaveWorkflow(wf)}
      />

      {/* Explicit Confirmation Dialog for Destructive & Google Drive Mutations */}
      <ConfirmDialog
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.type === 'delete_workflow'
            ? `Hapus Alur "${pendingConfirm.workflow.name}"?`
            : pendingConfirm?.type === 'push_drive'
              ? pendingConfirm.hasConflict
                ? 'Konflik Versi Google Drive Terdeteksi'
                : 'Konfirmasi Sinkronisasi ke Google Drive'
              : pendingConfirm?.type === 'pull_drive'
                ? 'Pulihkan Data dari Google Drive?'
                : 'Simpan Laporan PDF Resmi ke Google Drive?'
        }
        description={
          pendingConfirm?.type === 'delete_workflow'
            ? 'Alur kerja ini akan dihapus dari penyimpanan lokal dan perubahan akan dicatat ke antrean sinkronisasi.'
            : pendingConfirm?.type === 'push_drive'
              ? pendingConfirm.hasConflict
                ? `Snapshot cloud saat ini berada di Revisi #${pendingConfirm.remoteMeta?.revision}. Melanjutkan unggahan akan menimpa snapshot Google Drive AppData Anda dengan ${workflows.length} alur kerja lokal.`
                : `Aplikasi akan menulis snapshot terbaru (${workflows.length} alur kerja, ${logs.length} log) ke Google Drive AppData milik Anda.`
              : pendingConfirm?.type === 'pull_drive'
                ? `Database lokal perangkat akan diganti dengan snapshot Google Drive Revisi #${pendingConfirm.remoteMeta.revision} (${new Date(pendingConfirm.remoteMeta.modifiedTime).toLocaleString('id-ID')}).`
                : 'Berkas laporan PDF operasional akan dibuat dan disimpan langsung ke Google Drive Anda.'
        }
        confirmLabel={
          pendingConfirm?.type === 'delete_workflow'
            ? 'Ya, Hapus Alur'
            : pendingConfirm?.type === 'push_drive'
              ? 'Ya, Sinkronkan ke Drive'
              : pendingConfirm?.type === 'pull_drive'
                ? 'Ya, Pulihkan Data Lokal'
                : 'Ya, Simpan ke Drive'
        }
        tone={pendingConfirm?.type === 'delete_workflow' ? 'danger' : 'primary'}
        busy={confirmBusy}
        onConfirm={() => void handleConfirmAction()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
