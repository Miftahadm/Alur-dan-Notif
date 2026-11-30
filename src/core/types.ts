export type TriggerType = 'webhook' | 'cron' | 'manual' | 'storage_change';

export type ActionType =
  | 'http_webhook'
  | 'telegram_alert'
  | 'whatsapp_alert'
  | 'export_snapshot'
  | 'local_transform';

export type WorkflowStatus = 'nominal' | 'warning' | 'error' | 'idle';

export interface TriggerConfig {
  cronExpression?: string;
  endpointPath?: string;
  filterKey?: string;
  filterValue?: string;
  watchedTable?: string;
}

export interface ActionConfig {
  targetUrl?: string;
  messageTemplate: string;
  includeSnapshot?: boolean;
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  triggerType: TriggerType;
  triggerConfig: TriggerConfig;
  actionType: ActionType;
  actionConfig: ActionConfig;
  runCount: number;
  lastRunAt: string | null;
  lastStatus: WorkflowStatus;
  updatedAt: string;
  revision: number;
}

export interface ExecutionLog {
  id: string;
  workflowId: string;
  workflowName: string;
  triggerSource: string;
  status: 'success' | 'failed' | 'queued_offline';
  durationMs: number;
  payloadSummary: string;
  errorMessage?: string;
  executedAt: string;
  syncedToDrive: boolean;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'workflow' | 'log' | 'white_label' | 'changelog';
  entityId: string;
  operation: 'upsert' | 'delete';
  payloadJson: string;
  checksum: string;
  createdAt: string;
  status: 'pending' | 'synced' | 'conflict';
}

export interface WhiteLabelConfig {
  appName: string;
  companyName: string;
  accentColor: string;
  themeMode: 'light' | 'dark';
  logoDataUrl: string;
  supportContact: string;
  apkDownloadUrl: string;
  updatedAt: string;
}

export interface VersionChangelogEntry {
  id: string;
  version: string;
  author: string;
  summary: string;
  createdAt: string;
}

export interface SecurityPinRecord {
  id: 'device_pin';
  pinHash: string;
  salt: string;
  enabled: boolean;
  updatedAt: string;
}

export interface SyncMetadata {
  id: 'sync_meta';
  lastSyncedAt: string | null;
  lastSyncedChecksum: string;
  lastSyncedRevision: number;
  driveFileId: string | null;
}

export interface MonitoringEvent {
  id: string;
  severity: 'info' | 'warning' | 'error';
  source: string;
  workflowName: string;
  message: string;
  stack?: string;
  createdAt: string;
  dispatchedTo: string[];
}
