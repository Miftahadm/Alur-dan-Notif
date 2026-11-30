import type {
  ExecutionLog,
  SyncMetadata,
  VersionChangelogEntry,
  WhiteLabelConfig,
  WorkflowDefinition,
} from '../core/types';
import { computeSha256Hex } from '../storage/pin-security';

const SNAPSHOT_FILENAME = 'alur-notif-snapshot.json';

export interface CloudSnapshotPayload {
  schemaVersion: string;
  revision: number;
  checksum: string;
  updatedAt: string;
  workflows: WorkflowDefinition[];
  logs: ExecutionLog[];
  whiteLabel: WhiteLabelConfig;
  changelog: VersionChangelogEntry[];
}

export interface RemoteDriveFileMeta {
  id: string;
  name: string;
  modifiedTime: string;
  revision: number;
  checksum: string;
}

export async function findRemoteSnapshotFile(accessToken: string): Promise<RemoteDriveFileMeta | null> {
  const query = encodeURIComponent(`name='${SNAPSHOT_FILENAME}' and trashed=false`);
  const url = `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime,appProperties)`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Gagal memeriksa Google Drive AppData (${res.status}): ${detail.slice(0, 140)}`);
  }
  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      appProperties?: Record<string, string>;
    }>;
  };
  const file = data.files?.[0];
  if (!file) return null;

  return {
    id: file.id,
    name: file.name,
    modifiedTime: file.modifiedTime || new Date().toISOString(),
    revision: Number(file.appProperties?.revision || 1),
    checksum: file.appProperties?.checksum || '',
  };
}

export async function downloadRemoteSnapshot(
  accessToken: string,
  fileId: string
): Promise<CloudSnapshotPayload> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`Gagal mengunduh snapshot Drive (${res.status}).`);
  }
  return (await res.json()) as CloudSnapshotPayload;
}

export async function buildLocalCloudPayload(
  workflows: WorkflowDefinition[],
  logs: ExecutionLog[],
  whiteLabel: WhiteLabelConfig,
  changelog: VersionChangelogEntry[],
  nextRevision: number
): Promise<CloudSnapshotPayload> {
  const coreBody = JSON.stringify({ workflows, logs, whiteLabel, changelog });
  const checksum = await computeSha256Hex(coreBody);
  return {
    schemaVersion: '1.4.0',
    revision: nextRevision,
    checksum,
    updatedAt: new Date().toISOString(),
    workflows,
    logs,
    whiteLabel,
    changelog,
  };
}

export async function uploadSnapshotToAppData(
  accessToken: string,
  payload: CloudSnapshotPayload,
  existingFileId: string | null
): Promise<SyncMetadata> {
  const boundary = `alur_notif_boundary_${Date.now()}`;
  const metadata = existingFileId
    ? {
        name: SNAPSHOT_FILENAME,
        appProperties: {
          revision: String(payload.revision),
          checksum: payload.checksum,
        },
      }
    : {
        name: SNAPSHOT_FILENAME,
        parents: ['appDataFolder'],
        appProperties: {
          revision: String(payload.revision),
          checksum: payload.checksum,
        },
      };

  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload)}\r\n` +
    `--${boundary}--`;

  const endpoint = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=multipart`
    : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

  const res = await fetch(endpoint, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Gagal mengunggah snapshot ke Google Drive (${res.status}): ${detail.slice(0, 140)}`);
  }

  const saved = (await res.json()) as { id: string };
  return {
    id: 'sync_meta',
    lastSyncedAt: payload.updatedAt,
    lastSyncedChecksum: payload.checksum,
    lastSyncedRevision: payload.revision,
    driveFileId: saved.id,
  };
}

export async function uploadOfficialReportToDriveFiles(
  accessToken: string,
  blob: Blob,
  filename: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const boundary = `alur_notif_export_${Date.now()}`;
  const metadata = {
    name: filename,
    mimeType: blob.type || 'application/octet-stream',
  };

  const metadataPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${blob.type || 'application/octet-stream'}\r\n\r\n`;

  const closingPart = `\r\n--${boundary}--`;
  const combinedBlob = new Blob([metadataPart, blob, closingPart], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: combinedBlob,
    }
  );

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Gagal menyimpan laporan ke Google Drive (${res.status}): ${detail.slice(0, 140)}`);
  }

  return (await res.json()) as { id: string; name: string; webViewLink?: string };
}
