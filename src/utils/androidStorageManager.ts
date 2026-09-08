import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export const ANDROID_DOCUMENTS_PHARMSY_PATH = '/storage/emulated/0/Documents/pharmsy';

export interface AndroidBackupFileInfo {
  name: string;
  sizeBytes?: number;
  mtime?: number;
  uri?: string;
  formattedTime?: string;
}

/**
 * Checks if running inside Capacitor native Android application
 */
export function isAndroidNative(): boolean {
  try {
    return Capacitor.isNativePlatform() || Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

/**
 * Helper: Converts Uint8Array to Base64 string safely without stack overflow
 */
export function uint8ArrayToBase64(uint8: Uint8Array): string {
  let binary = '';
  const len = uint8.byteLength;
  const CHUNK_SIZE = 0x8000;
  for (let i = 0; i < len; i += CHUNK_SIZE) {
    const chunk = uint8.subarray(i, Math.min(i + CHUNK_SIZE, len));
    binary += String.fromCharCode.apply(null, chunk as unknown as number[]);
  }
  return btoa(binary);
}

/**
 * Helper: Converts Base64 string to Uint8Array safely
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Initializes and creates the folder "pharmsy" inside /storage/emulated/0/Documents
 * so it is immediately visible in the phone's File Manager.
 */
export async function initPharmsyFolder(): Promise<{
  success: boolean;
  message: string;
  path: string;
  isNative: boolean;
}> {
  if (!isAndroidNative()) {
    return {
      success: true,
      message: 'يعمل في بيئة الويب، مجلد التخزين المقترح: ' + ANDROID_DOCUMENTS_PHARMSY_PATH,
      path: ANDROID_DOCUMENTS_PHARMSY_PATH,
      isNative: false,
    };
  }

  try {
    // 1. Request filesystem permissions on Android
    try {
      const permStatus = await Filesystem.checkPermissions();
      if (permStatus.publicStorage !== 'granted') {
        const reqStatus = await Filesystem.requestPermissions();
        console.log('Android Storage permission request result:', reqStatus);
      }
    } catch (permErr) {
      console.warn('Permission check warning:', permErr);
    }

    // 2. Ensure "pharmsy" directory exists inside Documents (/storage/emulated/0/Documents/pharmsy)
    try {
      await Filesystem.mkdir({
        path: 'pharmsy',
        directory: Directory.Documents,
        recursive: true,
      });
      console.log('Successfully verified/created directory: /storage/emulated/0/Documents/pharmsy');
    } catch (mkdirErr: any) {
      // If folder already exists, it's expected and fine
      if (!mkdirErr?.message?.includes('exists') && !mkdirErr?.message?.includes('Current directory')) {
        console.log('mkdir note:', mkdirErr?.message || mkdirErr);
      }
    }

    return {
      success: true,
      message: 'تم إنشاء وتأكيد مجلد pharmsy في ذاكرة الهاتف: ' + ANDROID_DOCUMENTS_PHARMSY_PATH,
      path: ANDROID_DOCUMENTS_PHARMSY_PATH,
      isNative: true,
    };
  } catch (error: any) {
    console.error('Failed to initialize pharmsy folder on Android:', error);
    return {
      success: false,
      message: 'تعذر إنشاء المجلد في ذاكرة الهاتف: ' + (error?.message || 'خطأ غير معروف'),
      path: ANDROID_DOCUMENTS_PHARMSY_PATH,
      isNative: true,
    };
  }
}

/**
 * Writes an SQLite backup file directly to /storage/emulated/0/Documents/pharmsy/
 * and automatically rotates existing backups to keep ONLY the latest 5 files.
 */
export async function saveSqliteToAndroidDocuments(
  fileName: string,
  binary: Uint8Array,
  maxBackups: number = 5
): Promise<{
  success: boolean;
  message: string;
  savedPath: string;
  prunedCount: number;
}> {
  if (!isAndroidNative()) {
    return {
      success: false,
      message: 'ليست بيئة تطبيق أندرويد الأصلية',
      savedPath: `${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}`,
      prunedCount: 0,
    };
  }

  try {
    // 1. Ensure folder exists
    await initPharmsyFolder();

    // 2. Convert binary to Base64
    const base64Data = uint8ArrayToBase64(binary);

    // 3. Write file directly to Documents/pharmsy/fileName.sqlite
    await Filesystem.writeFile({
      path: `pharmsy/${fileName}`,
      data: base64Data,
      directory: Directory.Documents,
      recursive: true,
    });

    console.log(`Saved backup directly to Android device: ${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}`);

    // 4. Rotate and prune older backups in /storage/emulated/0/Documents/pharmsy
    let prunedCount = 0;
    try {
      const dirResult = await Filesystem.readdir({
        path: 'pharmsy',
        directory: Directory.Documents,
      });

      // Filter sqlite files
      const sqliteFiles = dirResult.files.filter((f) => {
        const name = typeof f === 'string' ? f : f.name;
        return name && name.endsWith('.sqlite') && (name.startsWith('pharmsy_') || name.includes('backup'));
      });

      // Sort files descending (latest first)
      // filenames include timestamps like pharmsy_auto_YYYY-MM-DD_HH-mm.sqlite
      sqliteFiles.sort((a, b) => {
        const nameA = typeof a === 'string' ? a : a.name;
        const nameB = typeof b === 'string' ? b : b.name;
        const mtimeA = typeof a !== 'string' && a.mtime ? a.mtime : 0;
        const mtimeB = typeof b !== 'string' && b.mtime ? b.mtime : 0;

        if (mtimeA && mtimeB) return mtimeB - mtimeA;
        return nameB.localeCompare(nameA);
      });

      // If more than maxBackups (5), delete oldest
      if (sqliteFiles.length > maxBackups) {
        const toDelete = sqliteFiles.slice(maxBackups);
        for (const item of toDelete) {
          const itemName = typeof item === 'string' ? item : item.name;
          try {
            await Filesystem.deleteFile({
              path: `pharmsy/${itemName}`,
              directory: Directory.Documents,
            });
            prunedCount++;
            console.log(`Pruned old Android backup: pharmsy/${itemName}`);
          } catch (delErr) {
            console.warn(`Could not delete old backup ${itemName}:`, delErr);
          }
        }
      }
    } catch (pruneErr) {
      console.warn('Error during Android backup rotation:', pruneErr);
    }

    return {
      success: true,
      message: `تم حفظ النسخة بنجاح في مجلد الهاتف (${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}) مع الاحتفاظ بآخر ${maxBackups} نسخ فقط.`,
      savedPath: `${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}`,
      prunedCount,
    };
  } catch (err: any) {
    console.error('Error saving SQLite to Android Documents:', err);
    return {
      success: false,
      message: 'فشل الحفظ في ذاكرة الهاتف: ' + (err?.message || 'خطأ غير معروف'),
      savedPath: `${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}`,
      prunedCount: 0,
    };
  }
}

/**
 * Lists all backup files physically stored in /storage/emulated/0/Documents/pharmsy
 */
export async function listAndroidBackups(): Promise<AndroidBackupFileInfo[]> {
  if (!isAndroidNative()) {
    return [];
  }

  try {
    await initPharmsyFolder();
    const result = await Filesystem.readdir({
      path: 'pharmsy',
      directory: Directory.Documents,
    });

    const list: AndroidBackupFileInfo[] = [];
    for (const f of result.files) {
      const name = typeof f === 'string' ? f : f.name;
      if (name && name.endsWith('.sqlite')) {
        const sizeBytes = typeof f !== 'string' ? f.size : undefined;
        const mtime = typeof f !== 'string' ? f.mtime : undefined;
        const uri = typeof f !== 'string' ? f.uri : undefined;
        list.push({
          name,
          sizeBytes,
          mtime,
          uri,
          formattedTime: mtime ? new Date(mtime).toLocaleString('ar-SA') : undefined,
        });
      }
    }

    // Sort latest first
    list.sort((a, b) => {
      if (a.mtime && b.mtime) return b.mtime - a.mtime;
      return b.name.localeCompare(a.name);
    });

    return list;
  } catch (e) {
    console.warn('Could not list Android backups:', e);
    return [];
  }
}

/**
 * Reads a specific backup file from /storage/emulated/0/Documents/pharmsy as Uint8Array
 */
export async function readAndroidBackup(fileName: string): Promise<Uint8Array | null> {
  if (!isAndroidNative()) return null;

  try {
    const fileResult = await Filesystem.readFile({
      path: `pharmsy/${fileName}`,
      directory: Directory.Documents,
    });

    if (typeof fileResult.data === 'string') {
      return base64ToUint8Array(fileResult.data);
    }
    return null;
  } catch (err) {
    console.error(`Failed to read Android backup ${fileName}:`, err);
    return null;
  }
}

/**
 * Deletes a specific backup file from /storage/emulated/0/Documents/pharmsy
 */
export async function deleteAndroidBackup(fileName: string): Promise<boolean> {
  if (!isAndroidNative()) return false;

  try {
    await Filesystem.deleteFile({
      path: `pharmsy/${fileName}`,
      directory: Directory.Documents,
    });
    return true;
  } catch (err) {
    console.error(`Failed to delete Android backup ${fileName}:`, err);
    return false;
  }
}

/**
 * Shares a backup file via native Capacitor Share sheet on Android
 */
export async function shareAndroidBackupFile(
  fileName: string,
  binary?: Uint8Array
): Promise<{ success: boolean; shared: boolean; message: string }> {
  if (!isAndroidNative()) {
    return { success: false, shared: false, message: 'Not native Android platform' };
  }

  try {
    // 1. Ensure file exists on disk
    if (binary) {
      await saveSqliteToAndroidDocuments(fileName, binary, 5);
    }

    // 2. Get file URI
    const uriResult = await Filesystem.getUri({
      path: `pharmsy/${fileName}`,
      directory: Directory.Documents,
    });

    const canShareResult = await Share.canShare();
    if (canShareResult.value) {
      await Share.share({
        title: 'نسخة احتياطية لقاعدة بيانات الصيدلية (SQLite 3)',
        text: `ملف قاعدة بيانات SQLite 3 (${fileName}) - مسار المستندات: ${ANDROID_DOCUMENTS_PHARMSY_PATH}`,
        url: uriResult.uri,
        dialogTitle: 'مشاركة نسخة قاعدة البيانات',
      });
      return {
        success: true,
        shared: true,
        message: 'تم فتح نافذة المشاركة بنجاح لإرسال الملف.',
      };
    }
  } catch (err: any) {
    if (
      err?.name === 'AbortError' ||
      err?.message?.toLowerCase().includes('cancel') ||
      err?.message?.toLowerCase().includes('dismissed')
    ) {
      return { success: true, shared: false, message: 'تم إلغاء المشاركة بواسطة المستخدم.' };
    }
    console.warn('Native share error:', err);
  }

  return { success: false, shared: false, message: 'تعذر فتح نافذة المشاركة الأصلية' };
}
