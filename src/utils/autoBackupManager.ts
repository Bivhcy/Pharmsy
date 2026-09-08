import { getSqliteBinaryData, restoreFromSqliteBinary, TARGET_BACKUP_PATH } from './sqliteBackup';
import {
  isAndroidNative,
  initPharmsyFolder,
  saveSqliteToAndroidDocuments,
  readAndroidBackup,
  deleteAndroidBackup,
  shareAndroidBackupFile,
  ANDROID_DOCUMENTS_PHARMSY_PATH,
} from './androidStorageManager';

export interface AutoBackupRecord {
  id: string;
  fileName: string;
  timestamp: number;
  sizeBytes: number;
  trigger: 'hourly' | 'on_close' | 'manual';
  binary?: Uint8Array;
  pathSuggested: string;
  savedToDisk?: boolean;
}

export interface AutoBackupSettings {
  enabled: boolean;
  intervalMinutes: number; // default: 60 (every 1 hour)
  backupOnClose: boolean; // default: true
  maxBackupsToKeep: number; // strictly 5
  lastBackupTimestamp: number;
  lastBackupFileName?: string;
  directoryConnected: boolean;
  connectedDirectoryName?: string;
}

const SETTINGS_KEY = 'pharmsy_auto_backup_settings';
const DB_NAME = 'pharmsy_auto_backups_idb';
const DB_VERSION = 1;
const STORE_BACKUPS = 'backups';
const STORE_META = 'meta';
const HANDLE_KEY = 'pharmsy_dir_handle';

const DEFAULT_SETTINGS: AutoBackupSettings = {
  enabled: true,
  intervalMinutes: 60,
  backupOnClose: true,
  maxBackupsToKeep: 5,
  lastBackupTimestamp: 0,
  directoryConnected: false,
};

let cachedDirectoryHandle: any = null;
let isSchedulerInitialized = false;
let lastAutoBackupAttempt = 0;

/**
 * Open IndexedDB for persistent auto backups storage
 */
function openAutoBackupsDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BACKUPS)) {
        const store = db.createObjectStore(STORE_BACKUPS, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Retrieve user settings for Auto-Backup
 */
export function getAutoBackupSettings(): AutoBackupSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      maxBackupsToKeep: 5, // Strictly preserve 5 backups
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Save user settings for Auto-Backup
 */
export function saveAutoBackupSettings(settings: Partial<AutoBackupSettings>): AutoBackupSettings {
  const current = getAutoBackupSettings();
  const updated: AutoBackupSettings = {
    ...current,
    ...settings,
    maxBackupsToKeep: 5,
  };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
  } catch (e) {
    console.warn('Could not save auto backup settings:', e);
  }
  dispatchBackupEvent('settings_changed', updated);
  return updated;
}

/**
 * Stores the directory handle in IndexedDB
 */
async function saveDirectoryHandle(handle: any): Promise<void> {
  cachedDirectoryHandle = handle;
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put(handle, HANDLE_KEY);
  } catch (e) {
    console.warn('Could not save directory handle to IndexedDB:', e);
  }
}

/**
 * Loads the saved directory handle from IndexedDB
 */
export async function getSavedDirectoryHandle(): Promise<any | null> {
  if (cachedDirectoryHandle) return cachedDirectoryHandle;
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_META, 'readonly');
    return new Promise((resolve) => {
      const req = tx.objectStore(STORE_META).get(HANDLE_KEY);
      req.onsuccess = async () => {
        const handle = req.result;
        if (!handle) {
          resolve(null);
          return;
        }
        // Verify permission if possible
        try {
          if (handle.queryPermission) {
            const perm = await handle.queryPermission({ mode: 'readwrite' });
            if (perm === 'granted') {
              cachedDirectoryHandle = handle;
              resolve(handle);
              return;
            }
          }
        } catch {
          // Ignore
        }
        cachedDirectoryHandle = handle;
        resolve(handle);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Connect the user's folder (/storage/emulated/0/Documents/pharmsy) via showDirectoryPicker
 */
export async function connectBackupDirectory(): Promise<{ success: boolean; message: string; dirName?: string }> {
  if (!('showDirectoryPicker' in window)) {
    return {
      success: false,
      message: 'متصفحك الحالي لا يدعم الربط المباشر بالمجلد عبر File System Access API. يتم حفظ النسخ الـ 5 محلياً تلقائياً مع خيار التنزيل والمشاركة.',
    };
  }

  try {
    // @ts-ignore
    const handle = await window.showDirectoryPicker({
      id: 'pharmsy_backups_dir',
      mode: 'readwrite',
      startIn: 'documents',
    });

    if (!handle) {
      return { success: false, message: 'تم إلغاء اختيار المجلد' };
    }

    // Verify write permissions
    if (handle.requestPermission) {
      const perm = await handle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') {
        return { success: false, message: 'لم يتم منح إذن الكتابة في المجلد المختار' };
      }
    }

    await saveDirectoryHandle(handle);
    saveAutoBackupSettings({
      directoryConnected: true,
      connectedDirectoryName: handle.name || 'pharmsy',
    });

    return {
      success: true,
      message: `تم ربط المجلد (${handle.name}) بنجاح! سيتم حفظ آخر 5 نسخ احتياطية تلقائياً فيه وحذف النسخ الأقدم.`,
      dirName: handle.name,
    };
  } catch (err: any) {
    if (err.name === 'AbortError') {
      return { success: false, message: 'تم إلغاء العملية بواسطة المستخدم' };
    }
    return {
      success: false,
      message: err.message || 'حدث خطأ أثناء ربط المجلد',
    };
  }
}

/**
 * Disconnects the directory handle
 */
export async function disconnectBackupDirectory(): Promise<void> {
  cachedDirectoryHandle = null;
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).delete(HANDLE_KEY);
  } catch {
    // Ignore
  }
  saveAutoBackupSettings({
    directoryConnected: false,
    connectedDirectoryName: undefined,
  });
}

/**
 * Writes the SQLite backup to the connected directory and prunes excess files (> 5)
 */
async function writeToDirectoryAndPrune(
  handle: any,
  fileName: string,
  binary: Uint8Array,
  maxKeep: number = 5
): Promise<boolean> {
  try {
    // Check if we should create or use a 'pharmsy' subfolder if in root Documents
    let targetDir = handle;
    if (handle.name && handle.name.toLowerCase() !== 'pharmsy') {
      try {
        targetDir = await handle.getDirectoryHandle('pharmsy', { create: true });
      } catch {
        targetDir = handle;
      }
    }

    // Write current backup file
    const fileHandle = await targetDir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(binary);
    await writable.close();

    // Prune older files in folder to keep strictly 5 latest pharmsy_*.sqlite files
    try {
      const backupFiles: { name: string; time: number }[] = [];
      // @ts-ignore
      for await (const entry of targetDir.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.sqlite') && entry.name.startsWith('pharmsy_')) {
          try {
            const file = await entry.getFile();
            backupFiles.push({ name: entry.name, time: file.lastModified });
          } catch {
            backupFiles.push({ name: entry.name, time: 0 });
          }
        }
      }

      // Sort descending by time
      backupFiles.sort((a, b) => b.time - a.time);

      // If more than maxKeep (5), delete oldest ones
      if (backupFiles.length > maxKeep) {
        const toDelete = backupFiles.slice(maxKeep);
        for (const f of toDelete) {
          try {
            await targetDir.removeEntry(f.name);
          } catch (e) {
            console.warn(`Could not remove old backup ${f.name}:`, e);
          }
        }
      }
    } catch (pruneErr) {
      console.warn('Could not prune directory backups:', pruneErr);
    }

    return true;
  } catch (err) {
    console.warn('Could not write backup to connected directory:', err);
    return false;
  }
}

/**
 * Fetch all stored auto-backups from IndexedDB (latest 5)
 */
export async function getStoredBackups(): Promise<AutoBackupRecord[]> {
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_BACKUPS, 'readonly');
    const store = tx.objectStore(STORE_BACKUPS);

    return new Promise((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const records = (req.result || []) as AutoBackupRecord[];
        // Sort descending by timestamp
        records.sort((a, b) => b.timestamp - a.timestamp);
        resolve(records);
      };
      req.onerror = () => resolve([]);
    });
  } catch (e) {
    console.warn('Failed to load auto backups:', e);
    return [];
  }
}

/**
 * Performs an Auto-Backup and rotates backups to strictly retain only 5
 */
export async function performAutoBackup(
  trigger: 'hourly' | 'on_close' | 'manual' = 'manual',
  force: boolean = false
): Promise<{ success: boolean; record?: AutoBackupRecord; message: string }> {
  const now = Date.now();

  // Cooldown check (prevent multiple triggers in rapid succession unless manual/force)
  if (!force && trigger !== 'manual') {
    if (now - lastAutoBackupAttempt < 120_000) { // 2 minutes cooldown
      return { success: false, message: 'تم تخطي النسخ لتجنب التكرار في وقت متقارب' };
    }
  }

  const settings = getAutoBackupSettings();
  if (!settings.enabled && trigger !== 'manual') {
    return { success: false, message: 'النسخ الاحتياطي التلقائي معطل في الإعدادات' };
  }

  lastAutoBackupAttempt = now;

  try {
    // 1. Get real SQLite WASM binary
    const { binary, fileName: generatedName } = await getSqliteBinaryData();

    // Create uniform filename with tag
    const dateStr = new Date().toISOString().slice(0, 10);
    const timeStr = new Date().toTimeString().slice(0, 5).replace(':', '-');
    const fileName = `pharmsy_auto_${dateStr}_${timeStr}.sqlite`;

    const record: AutoBackupRecord = {
      id: `bk_${now}_${Math.random().toString(36).slice(2, 7)}`,
      fileName,
      timestamp: now,
      sizeBytes: binary.byteLength,
      trigger,
      binary,
      pathSuggested: `${TARGET_BACKUP_PATH}/${fileName}`,
      savedToDisk: false,
    };

    // 2. Write to Android native Documents/pharmsy or web connected directory
    if (isAndroidNative()) {
      const androidSave = await saveSqliteToAndroidDocuments(fileName, binary, 5);
      if (androidSave.success) {
        record.savedToDisk = true;
        record.pathSuggested = androidSave.savedPath;
      }
    } else {
      const dirHandle = await getSavedDirectoryHandle();
      if (dirHandle) {
        const diskSaved = await writeToDirectoryAndPrune(dirHandle, fileName, binary, 5);
        record.savedToDisk = diskSaved;
      }
    }

    // 3. Save to IndexedDB and rotate to keep strictly 5 latest
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_BACKUPS, 'readwrite');
    const store = tx.objectStore(STORE_BACKUPS);

    // Put new record
    store.put(record);

    // Enforce 5 backups limit
    const allRecordsReq = store.getAll();
    allRecordsReq.onsuccess = () => {
      const records = (allRecordsReq.result || []) as AutoBackupRecord[];
      records.sort((a, b) => b.timestamp - a.timestamp);

      // Delete older than 5
      if (records.length > 5) {
        const toDelete = records.slice(5);
        for (const item of toDelete) {
          store.delete(item.id);
        }
      }
    };

    // Update settings
    saveAutoBackupSettings({
      lastBackupTimestamp: now,
      lastBackupFileName: fileName,
    });

    dispatchBackupEvent('backup_completed', record);

    return {
      success: true,
      record,
      message: `تم إنشاء نسخة احتياطية تلقائية (${fileName}) والاحتفاظ بآخر 5 نسخ فقط لإدارة المساحة.`,
    };
  } catch (err: any) {
    console.error('Auto backup failed:', err);
    return {
      success: false,
      message: err.message || 'فشل النسخ الاحتياطي التلقائي',
    };
  }
}

/**
 * Restores state from a specific AutoBackupRecord
 */
export async function restoreFromBackupRecord(recordId: string): Promise<boolean> {
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_BACKUPS, 'readonly');
    const store = tx.objectStore(STORE_BACKUPS);

    return new Promise((resolve) => {
      const req = store.get(recordId);
      req.onsuccess = async () => {
        const record = req.result as AutoBackupRecord;
        if (!record) {
          resolve(false);
          return;
        }

        let binaryData = record.binary;
        // If binary is missing from IDB and running on Android, try reading from disk
        if (!binaryData && isAndroidNative() && record.fileName) {
          binaryData = (await readAndroidBackup(record.fileName)) || undefined;
        }

        if (!binaryData) {
          resolve(false);
          return;
        }

        const ok = await restoreFromSqliteBinary(binaryData);
        if (ok) {
          dispatchBackupEvent('restored', record);
        }
        resolve(ok);
      };
      req.onerror = () => resolve(false);
    });
  } catch (err) {
    console.error('Error restoring backup:', err);
    return false;
  }
}

/**
 * Downloads a specific AutoBackupRecord as a .sqlite file
 */
export function downloadBackupRecord(record: AutoBackupRecord): void {
  if (!record.binary) return;
  const blob = new Blob([record.binary], { type: 'application/x-sqlite3' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = record.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Shares a specific AutoBackupRecord via native Android Share Sheet or Web Share API.
 * Gracefully falls back to direct download if permissions are restricted.
 */
export async function shareBackupRecord(
  record: AutoBackupRecord
): Promise<{ success: boolean; message: string }> {
  let binary = record.binary;
  if (!binary && isAndroidNative()) {
    binary = (await readAndroidBackup(record.fileName)) || undefined;
  }
  if (!binary) {
    return { success: false, message: 'تعذر العثور على محتوى ملف النسخة الاحتياطية' };
  }

  // 1. Try native Android share if available
  if (isAndroidNative()) {
    try {
      const nativeShareRes = await shareAndroidBackupFile(record.fileName, binary);
      if (nativeShareRes.shared) {
        return { success: true, message: nativeShareRes.message };
      }
    } catch {
      // Continue to web/download fallback
    }
  }

  // 2. Try Web Share
  const file = new File([binary], record.fileName, { type: 'application/x-sqlite3' });
  let attemptedWebShare = false;

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      attemptedWebShare = true;
      await navigator.share({
        title: 'نسخة احتياطية لقاعدة بيانات الصيدلية (SQLite 3)',
        text: `ملف قاعدة بيانات SQLite 3 (${record.fileName}) - مسار المستندات: ${TARGET_BACKUP_PATH}`,
        files: [file],
      });
      return { success: true, message: 'تم فتح نافذة المشاركة بنجاح.' };
    } catch (e: any) {
      if (e?.name === 'AbortError') {
        return { success: true, message: 'تم إلغاء المشاركة بواسطة المستخدم.' };
      }
      console.warn('Web share restricted, downloading instead:', e?.message || e);
    }
  }

  // 3. Fallback: Download file directly
  downloadBackupRecord({ ...record, binary });
  return {
    success: true,
    message: attemptedWebShare
      ? `نظراً لقيود إذن المشاركة في المتصفح، تم تنزيل ملف (${record.fileName}) لجهازك بنجاح لمشاركته يدوياً.`
      : `تم تنزيل النسخة الاحتياطية (${record.fileName}) بنجاح لجهازك.`,
  };
}

/**
 * Deletes a single backup record from IndexedDB and physical Android storage
 */
export async function deleteBackupRecord(recordId: string): Promise<boolean> {
  try {
    const idb = await openAutoBackupsDB();
    const tx = idb.transaction(STORE_BACKUPS, 'readwrite');
    const store = tx.objectStore(STORE_BACKUPS);

    const getReq = store.get(recordId);
    getReq.onsuccess = async () => {
      const rec = getReq.result as AutoBackupRecord;
      if (rec?.fileName && isAndroidNative()) {
        try {
          await deleteAndroidBackup(rec.fileName);
        } catch {
          // ignore
        }
      }
    };

    store.delete(recordId);
    dispatchBackupEvent('backup_deleted', { id: recordId });
    return true;
  } catch {
    return false;
  }
}

/**
 * Dispatch custom system event for reactive UI updates
 */
function dispatchBackupEvent(eventType: string, detail: any): void {
  try {
    const event = new CustomEvent('pharmsy:autobackup', {
      detail: { type: eventType, data: detail },
    });
    window.dispatchEvent(event);
  } catch {
    // Ignore
  }
}

/**
 * Initializes the background scheduler:
 * - Creates /storage/emulated/0/Documents/pharmsy immediately if on Android
 * - Hourly check (every 1 hour)
 * - On application close / leave (beforeunload, pagehide, visibilitychange)
 */
export function initAutoBackupScheduler(): () => void {
  if (isSchedulerInitialized) {
    return () => {};
  }
  isSchedulerInitialized = true;

  // Immediately initialize and create /storage/emulated/0/Documents/pharmsy on app start
  initPharmsyFolder()
    .then((res) => {
      console.log('Pharmsy Documents folder ready status:', res);
    })
    .catch((err) => {
      console.warn('initPharmsyFolder error on startup:', err);
    });

  // 1. Hourly interval checker (runs every 60 seconds to check if 1 hour has elapsed)
  const intervalId = setInterval(() => {
    const settings = getAutoBackupSettings();
    if (!settings.enabled) return;

    const now = Date.now();
    const intervalMs = (settings.intervalMinutes || 60) * 60 * 1000;
    if (now - settings.lastBackupTimestamp >= intervalMs) {
      performAutoBackup('hourly').catch((e) => console.warn('Hourly auto-backup error:', e));
    }
  }, 60_000);

  // 2. On application close / tab switch / pagehide
  const handleAppClose = () => {
    const settings = getAutoBackupSettings();
    if (!settings.enabled || !settings.backupOnClose) return;

    // Use sendBeacon or synchronous write if supported, but performAutoBackup
    // updates IndexedDB & localStorage immediately
    performAutoBackup('on_close').catch((e) => console.warn('On-close auto-backup error:', e));
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      const settings = getAutoBackupSettings();
      if (!settings.enabled || !settings.backupOnClose) return;

      const now = Date.now();
      // Only do close backup if at least 10 minutes passed since last backup or if it's the first time
      if (now - settings.lastBackupTimestamp >= 10 * 60 * 1000) {
        performAutoBackup('on_close').catch((e) => console.warn('Visibility auto-backup error:', e));
      }
    }
  };

  window.addEventListener('beforeunload', handleAppClose);
  window.addEventListener('pagehide', handleAppClose);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    clearInterval(intervalId);
    window.removeEventListener('beforeunload', handleAppClose);
    window.removeEventListener('pagehide', handleAppClose);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    isSchedulerInitialized = false;
  };
}
