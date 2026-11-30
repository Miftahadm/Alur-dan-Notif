-- Alur & Notif Dual-Layer Database Schema (SQLite / Capacitor + IndexedDB Mirror)
-- Lapisan 3: Offline-First Persistent Storage

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workflows (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  enabled INTEGER NOT NULL DEFAULT 1,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('webhook', 'cron', 'manual', 'storage_change')),
  trigger_config_json TEXT NOT NULL,
  action_type TEXT NOT NULL CHECK (action_type IN ('http_webhook', 'telegram_alert', 'whatsapp_alert', 'export_snapshot', 'local_transform')),
  action_config_json TEXT NOT NULL,
  run_count INTEGER NOT NULL DEFAULT 0,
  last_run_at TEXT,
  last_status TEXT CHECK (last_status IN ('nominal', 'warning', 'error', 'idle')) DEFAULT 'idle',
  updated_at TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS execution_logs (
  id TEXT PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  workflow_name TEXT NOT NULL,
  trigger_source TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'failed', 'queued_offline')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  payload_summary TEXT NOT NULL,
  error_message TEXT,
  executed_at TEXT NOT NULL,
  synced_to_drive INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (workflow_id) REFERENCES workflows(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sync_queue (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('workflow', 'log', 'white_label', 'changelog')),
  entity_id TEXT NOT NULL,
  operation TEXT NOT NULL CHECK (operation IN ('upsert', 'delete')),
  payload_json TEXT NOT NULL,
  checksum TEXT NOT NULL,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'synced', 'conflict')) DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS white_label_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  app_name TEXT NOT NULL,
  company_name TEXT NOT NULL,
  accent_color TEXT NOT NULL DEFAULT '#1D4ED8',
  theme_mode TEXT NOT NULL CHECK (theme_mode IN ('light', 'dark')) DEFAULT 'light',
  logo_data_url TEXT NOT NULL DEFAULT '',
  support_contact TEXT NOT NULL DEFAULT '',
  apk_download_url TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS version_changelog (
  id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  author TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS security_pin (
  id TEXT PRIMARY KEY DEFAULT 'device_pin',
  pin_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
