import type {
  ExecutionLog,
  SecurityPinRecord,
  SyncMetadata,
  SyncQueueItem,
  VersionChangelogEntry,
  WhiteLabelConfig,
  WorkflowDefinition,
} from '../core/types';
import { computeSha256Hex } from './pin-security';

const DB_NAME = 'AlurNotifDB';
const DB_VERSION = 1;

export const DEFAULT_WHITE_LABEL: WhiteLabelConfig = {
  appName: 'Alur & Notif',
  companyName: 'Divisi Otomasi Operasional',
  accentColor: '#1D4ED8',
  themeMode: 'light',
  logoDataUrl: '',
  supportContact: 'ops@alurnotif.local',
  apkDownloadUrl: '',
  updatedAt: new Date().toISOString(),
};

export const SEED_WORKFLOWS: WorkflowDefinition[] = [
  {
    id: 'wf-order-telegram',
    name: 'Notifikasi Pembayaran Webhook ke Telegram',
    description: 'Menerima webhook pembayaran lunas dari POS/ERP dan meneruskan ringkasan ke grup Telegram operasional.',
    enabled: true,
    triggerType: 'webhook',
    triggerConfig: {
      endpointPath: '/api/webhooks/inbound/wf-order-telegram',
      filterKey: 'event',
      filterValue: 'order.paid',
    },
    actionType: 'telegram_alert',
    actionConfig: {
      targetUrl: 'https://httpbin.org/post',
      messageTemplate: 'Faktur {{invoice_id}} dari {{customer}} senilai Rp{{amount}} telah lunas.',
    },
    runCount: 14,
    lastRunAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    lastStatus: 'nominal',
    updatedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    revision: 2,
  },
  {
    id: 'wf-cron-rekap-harian',
    name: 'Penjadwalan Rekap Audit Harian',
    description: 'Berjalan otomatis berdasarkan ekspresi Cron setiap 15 menit untuk memverifikasi antrean sinkronisasi lokal.',
    enabled: true,
    triggerType: 'cron',
    triggerConfig: {
      cronExpression: '*/15 * * * *',
    },
    actionType: 'export_snapshot',
    actionConfig: {
      messageTemplate: 'Snapshot audit otomatis berhasil disiapkan pada {{timestamp}}.',
      includeSnapshot: true,
    },
    runCount: 42,
    lastRunAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    lastStatus: 'nominal',
    updatedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    revision: 4,
  },
  {
    id: 'wf-sync-erp-webhook',
    name: 'Sinkronisasi Perubahan Stok ke ERP',
    description: 'Memicu HTTP Webhook keluar saat entri database lokal diperbarui secara offline maupun online.',
    enabled: true,
    triggerType: 'storage_change',
    triggerConfig: {
      watchedTable: 'workflows',
    },
    actionType: 'http_webhook',
    actionConfig: {
      targetUrl: 'https://httpbin.org/post',
      messageTemplate: 'Perubahan entitas lokal {{entity_id}} dikirim ke webhook ERP.',
    },
    runCount: 7,
    lastRunAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    lastStatus: 'warning',
    updatedAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    revision: 1,
  },
];

export const SEED_LOGS: ExecutionLog[] = [
  {
    id: 'log-seed-1',
    workflowId: 'wf-order-telegram',
    workflowName: 'Notifikasi Pembayaran Webhook ke Telegram',
    triggerSource: 'Inbound Webhook',
    status: 'success',
    durationMs: 148,
    payloadSummary: 'Faktur INV-2026-0091 dari PT Maju Jaya senilai Rp1450000 telah lunas.',
    executedAt: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    syncedToDrive: true,
  },
  {
    id: 'log-seed-2',
    workflowId: 'wf-cron-rekap-harian',
    workflowName: 'Penjadwalan Rekap Audit Harian',
    triggerSource: 'Cron (*/15 * * * *)',
    status: 'success',
    durationMs: 22,
    payloadSummary: 'Snapshot audit otomatis berhasil disiapkan.',
    executedAt: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    syncedToDrive: true,
  },
];

export const SEED_CHANGELOG: VersionChangelogEntry[] = [
  {
    id: 'chg-1',
    version: '1.4.0',
    author: 'System Architect',
    summary: 'Inisialisasi arsitektur Enam Lapis, penyimpanan Offline-First, dan sinkronisasi Google Drive.',
    createdAt: new Date().toISOString(),
  },
];

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('workflows')) {
        db.createObjectStore('workflows', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('execution_logs')) {
        db.createObjectStore('execution_logs', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sync_queue')) {
        db.createObjectStore('sync_queue', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('white_label_config')) {
        db.createObjectStore('white_label_config', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('version_changelog')) {
        db.createObjectStore('version_changelog', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('security_pin')) {
        db.createObjectStore('security_pin', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('sync_metadata')) {
        db.createObjectStore('sync_metadata', { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function getByKey<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function putRecord<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteRecord(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearAndSeedStore<T>(storeName: string, records: T[]): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of records) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface LocalSnapshot {
  workflows: WorkflowDefinition[];
  logs: ExecutionLog[];
  syncQueue: SyncQueueItem[];
  whiteLabel: WhiteLabelConfig;
  changelog: VersionChangelogEntry[];
  pinRecord: SecurityPinRecord | null;
  syncMeta: SyncMetadata;
}

export async function bootstrapLocalDatabase(): Promise<LocalSnapshot> {
  const existingWorkflows = await getAllFromStore<WorkflowDefinition>('workflows');
  const existingBrand = await getByKey<WhiteLabelConfig & { id: string }>('white_label_config', 'default');

  if (existingWorkflows.length === 0 && !existingBrand) {
    await clearAndSeedStore('workflows', SEED_WORKFLOWS);
    await clearAndSeedStore('execution_logs', SEED_LOGS);
    await clearAndSeedStore('version_changelog', SEED_CHANGELOG);
    await putRecord('white_label_config', { id: 'default', ...DEFAULT_WHITE_LABEL });
    await putRecord<SyncMetadata>('sync_metadata', {
      id: 'sync_meta',
      lastSyncedAt: null,
      lastSyncedChecksum: '',
      lastSyncedRevision: 0,
      driveFileId: null,
    });
  }

  return loadFullSnapshot();
}

export async function loadFullSnapshot(): Promise<LocalSnapshot> {
  const [workflows, logs, syncQueue, brandRow, changelog, pinRecord, syncMeta] = await Promise.all([
    getAllFromStore<WorkflowDefinition>('workflows'),
    getAllFromStore<ExecutionLog>('execution_logs'),
    getAllFromStore<SyncQueueItem>('sync_queue'),
    getByKey<WhiteLabelConfig & { id: string }>('white_label_config', 'default'),
    getAllFromStore<VersionChangelogEntry>('version_changelog'),
    getByKey<SecurityPinRecord>('security_pin', 'device_pin'),
    getByKey<SyncMetadata>('sync_metadata', 'sync_meta'),
  ]);

  logs.sort((a, b) => b.executedAt.localeCompare(a.executedAt));
  changelog.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  syncQueue.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    workflows,
    logs,
    syncQueue,
    whiteLabel: brandRow ? { ...DEFAULT_WHITE_LABEL, ...brandRow } : DEFAULT_WHITE_LABEL,
    changelog,
    pinRecord,
    syncMeta: syncMeta ?? {
      id: 'sync_meta',
      lastSyncedAt: null,
      lastSyncedChecksum: '',
      lastSyncedRevision: 0,
      driveFileId: null,
    },
  };
}

async function enqueueSyncMutation(
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown
): Promise<void> {
  const payloadJson = JSON.stringify(payload);
  const checksum = await computeSha256Hex(payloadJson);
  const item: SyncQueueItem = {
    id: `sq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    entityType,
    entityId,
    operation,
    payloadJson,
    checksum,
    createdAt: new Date().toISOString(),
    status: 'pending',
  };
  await putRecord('sync_queue', item);
}

export async function saveWorkflowLocally(workflow: WorkflowDefinition): Promise<void> {
  await putRecord('workflows', workflow);
  await enqueueSyncMutation('workflow', workflow.id, 'upsert', workflow);
}

export async function deleteWorkflowLocally(workflowId: string): Promise<void> {
  await deleteRecord('workflows', workflowId);
  await enqueueSyncMutation('workflow', workflowId, 'delete', { id: workflowId });
}

export async function appendExecutionLogLocally(log: ExecutionLog): Promise<void> {
  await putRecord('execution_logs', log);
  await enqueueSyncMutation('log', log.id, 'upsert', log);
}

export async function saveWhiteLabelLocally(config: WhiteLabelConfig): Promise<void> {
  await putRecord('white_label_config', { id: 'default', ...config });
  await enqueueSyncMutation('white_label', 'default', 'upsert', config);
}

export async function appendChangelogLocally(entry: VersionChangelogEntry): Promise<void> {
  await putRecord('version_changelog', entry);
  await enqueueSyncMutation('changelog', entry.id, 'upsert', entry);
}

export async function savePinLocally(pinRecord: SecurityPinRecord): Promise<void> {
  await putRecord('security_pin', pinRecord);
}

export async function markQueueSynced(meta: SyncMetadata, logs: ExecutionLog[]): Promise<void> {
  const queue = await getAllFromStore<SyncQueueItem>('sync_queue');
  for (const item of queue) {
    if (item.status === 'pending' || item.status === 'conflict') {
      await putRecord('sync_queue', { ...item, status: 'synced' });
    }
  }
  for (const log of logs) {
    if (!log.syncedToDrive) {
      await putRecord('execution_logs', { ...log, syncedToDrive: true });
    }
  }
  await putRecord('sync_metadata', meta);
}

export async function replaceLocalStateFromCloud(
  payload: {
    workflows: WorkflowDefinition[];
    logs: ExecutionLog[];
    whiteLabel: WhiteLabelConfig;
    changelog: VersionChangelogEntry[];
  },
  meta: SyncMetadata
): Promise<void> {
  await clearAndSeedStore('workflows', payload.workflows);
  await clearAndSeedStore(
    'execution_logs',
    payload.logs.map((l) => ({ ...l, syncedToDrive: true }))
  );
  await clearAndSeedStore('version_changelog', payload.changelog);
  await putRecord('white_label_config', { id: 'default', ...payload.whiteLabel });
  await clearAndSeedStore('sync_queue', []);
  await putRecord('sync_metadata', meta);
}
