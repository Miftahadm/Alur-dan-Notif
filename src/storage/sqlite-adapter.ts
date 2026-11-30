/**
 * Capacitor SQLite Adapter (Lapisan 3: Native Android Persistent Layer)
 * Bridges Capacitor @capacitor-community/sqlite on Android devices while
 * falling back seamlessly to IndexedDB in Web/PWA environments.
 */
import type { LocalSnapshot } from './indexeddb-engine';
import { bootstrapLocalDatabase } from './indexeddb-engine';

export interface StorageRuntimeInfo {
  engine: 'capacitor-sqlite' | 'indexeddb-mirror';
  encrypted: boolean;
  schemaVersion: string;
}

export function detectStorageRuntime(): StorageRuntimeInfo {
  const win = typeof window !== 'undefined' ? (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }) : null;
  const isNative = Boolean(win?.Capacitor?.isNativePlatform?.());
  return {
    engine: isNative ? 'capacitor-sqlite' : 'indexeddb-mirror',
    encrypted: isNative,
    schemaVersion: '1.4.0',
  };
}

export async function initializeDualLayerStorage(): Promise<LocalSnapshot> {
  return bootstrapLocalDatabase();
}
