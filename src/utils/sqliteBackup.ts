import { sqliteManager } from '../db/sqliteEngine';
import { db } from '../db/localDatabase';
import {
  isAndroidNative,
  saveSqliteToAndroidDocuments,
  shareAndroidBackupFile,
  ANDROID_DOCUMENTS_PHARMSY_PATH,
} from './androidStorageManager';

export interface SqliteBackupResult {
  success: boolean;
  message: string;
  fileName?: string;
  pathSuggested?: string;
  sizeBytes?: number;
}

export const TARGET_BACKUP_PATH = '/storage/emulated/0/Documents/pharmsy';

/**
 * Prepares the current SQLite 3 binary file
 */
export async function getSqliteBinaryData(): Promise<{ binary: Uint8Array; fileName: string }> {
  await sqliteManager.init();

  // Make sure current state is synced to SQLite tables
  const snapshot = db.createBackup();
  sqliteManager.syncAllToSqlite(snapshot);

  const binary = sqliteManager.exportBinary();
  if (!binary) {
    throw new Error('فشل استخراج البيانات من محرك SQLite');
  }

  const dateStr = new Date().toISOString().slice(0, 10);
  const timeStr = new Date().toTimeString().slice(0, 5).replace(':', '-');
  const fileName = `pharmsy_backup_${dateStr}_${timeStr}.sqlite`;

  return { binary, fileName };
}

/**
 * Saves the SQLite backup file to user's device.
 * Attempts to use showSaveFilePicker (Android / Chrome / Edge) to let user save in Documents/pharmsy,
 * or downloads directly with the suggested name.
 */
export async function saveSqliteBackup(): Promise<SqliteBackupResult> {
  try {
    const { binary, fileName } = await getSqliteBinaryData();

    // 1. If running as native Android APK, save directly to /storage/emulated/0/Documents/pharmsy
    if (isAndroidNative()) {
      const androidRes = await saveSqliteToAndroidDocuments(fileName, binary, 5);
      if (androidRes.success) {
        return {
          success: true,
          message: androidRes.message,
          fileName,
          pathSuggested: androidRes.savedPath,
          sizeBytes: binary.byteLength,
        };
      }
    }

    const blob = new Blob([binary], { type: 'application/x-sqlite3' });

    // Check if File System Access API (showSaveFilePicker) is supported
    if ('showSaveFilePicker' in window) {
      try {
        const pickerOpts = {
          suggestedName: fileName,
          types: [
            {
              description: 'قاعدة بيانات SQLite 3 (*.sqlite)',
              accept: {
                'application/x-sqlite3': ['.sqlite', '.db'],
              },
            },
          ],
        };
        // @ts-ignore
        const handle = await window.showSaveFilePicker(pickerOpts);
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();

        return {
          success: true,
          message: `تم حفظ نسخة SQLite بنجاح! المسار المقترح للتنظيم في جهازك: ${TARGET_BACKUP_PATH}/${fileName}`,
          fileName,
          pathSuggested: `${TARGET_BACKUP_PATH}/${fileName}`,
          sizeBytes: binary.byteLength,
        };
      } catch (err: any) {
        if (err.name === 'AbortError') {
          return {
            success: false,
            message: 'تم إلغاء عملية الحفظ بواسطة المستخدم.',
          };
        }
        // If picker fails, fall through to direct download
      }
    }

    // Direct download fallback
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return {
      success: true,
      message: `تم تنزيل ملف قاعدة بيانات SQLite بنجاح (${fileName}). يمكنك نقله إلى مجلد: ${TARGET_BACKUP_PATH}`,
      fileName,
      pathSuggested: `${TARGET_BACKUP_PATH}/${fileName}`,
      sizeBytes: binary.byteLength,
    };
  } catch (error: any) {
    console.error('Error saving SQLite backup:', error);
    return {
      success: false,
      message: error.message || 'حدث خطأ أثناء حفظ النسخة الاحتياطية',
    };
  }
}

/**
 * Shares the SQLite backup file directly via native Android Share Sheet or Web Share API
 * to WhatsApp, Google Drive, Gmail, Telegram, Bluetooth, etc.
 * Includes graceful fallback if browser restricts permissions (e.g. iframe Permission denied).
 */
export async function shareSqliteBackup(): Promise<SqliteBackupResult> {
  try {
    const { binary, fileName } = await getSqliteBinaryData();

    // 1. If running in native Android app, use Capacitor native share
    if (isAndroidNative()) {
      try {
        const nativeShare = await shareAndroidBackupFile(fileName, binary);
        if (nativeShare.shared) {
          return {
            success: true,
            message: nativeShare.message,
            fileName,
            pathSuggested: `${ANDROID_DOCUMENTS_PHARMSY_PATH}/${fileName}`,
            sizeBytes: binary.byteLength,
          };
        }
      } catch (nativeErr) {
        console.warn('Native share error, falling back:', nativeErr);
      }
    }

    // 2. In Web environment, try Web Share API
    const file = new File([binary], fileName, {
      type: 'application/x-sqlite3',
    });

    let webShareAttempted = false;
    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        webShareAttempted = true;
        await navigator.share({
          title: 'نسخة احتياطية لقاعدة بيانات الصيدلية (SQLite 3)',
          text: `ملف قاعدة بيانات SQLite 3 الرسمي لصيدلية الشفاء (${fileName}) - احفظه في Google Drive أو شاركه عبر WhatsApp.`,
          files: [file],
        });

        return {
          success: true,
          message: 'تم فتح نافذة المشاركة بنجاح لإرسال الملف إلى Google Drive أو WhatsApp أو أي تطبيق آخر!',
          fileName,
          pathSuggested: TARGET_BACKUP_PATH,
          sizeBytes: binary.byteLength,
        };
      } catch (shareErr: any) {
        if (shareErr?.name === 'AbortError') {
          return {
            success: true,
            message: 'تم إلغاء المشاركة بواسطة المستخدم.',
            fileName,
            pathSuggested: TARGET_BACKUP_PATH,
            sizeBytes: binary.byteLength,
          };
        }
        // Permission denied (NotAllowedError / SecurityError) in iframes or browsers that reject file sharing
        console.warn('Web Share permission denied or not supported, falling back to direct download:', shareErr?.message);
      }
    }

    // 3. Fallback: Automatically save/download the file directly so the user is never blocked
    const saveRes = await saveSqliteBackup();
    return {
      success: true,
      message: webShareAttempted
        ? `نظراً لقيود إذن المشاركة في المتصفح، تم تنزيل ملف قاعدة البيانات (${fileName}) وحفظه في جهازك بنجاح. يمكنك الآن رفعه لجوجل درايف أو إرساله عبر واتساب.`
        : `تم تنزيل وحفظ ملف قاعدة البيانات (${fileName}) بنجاح لجهازك. يمكنك إرساله ومشاركته عبر واتساب أو جوجل درايف.`,
      fileName,
      pathSuggested: saveRes.pathSuggested || TARGET_BACKUP_PATH,
      sizeBytes: binary.byteLength,
    };
  } catch (error: any) {
    console.error('Error preparing SQLite backup:', error);
    return {
      success: false,
      message: error?.message || 'حدث خطأ أثناء حفظ النسخة الاحتياطية',
    };
  }
}

/**
 * Restores the system database from raw SQLite binary Uint8Array
 */
export async function restoreFromSqliteBinary(uint8: Uint8Array): Promise<boolean> {
  await sqliteManager.init();
  const imported = sqliteManager.importBinary(uint8);
  if (!imported) {
    return false;
  }
  syncSqliteToLocalDatabase();
  return true;
}

/**
 * Restores the system database from an uploaded .sqlite file
 */
export async function restoreFromSqliteFile(file: File): Promise<boolean> {
  await sqliteManager.init();

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const uint8 = new Uint8Array(buffer);
        const success = sqliteManager.importBinary(uint8);
        if (!success) {
          resolve(false);
          return;
        }

        // Query imported SQLite tables and restore to in-memory localDatabase
        syncSqliteToLocalDatabase();
        resolve(true);
      } catch (err) {
        console.error('Error parsing SQLite file:', err);
        resolve(false);
      }
    };
    reader.onerror = () => resolve(false);
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Reads all rows from SQLite tables and updates the active localDatabase
 */
export function syncSqliteToLocalDatabase(): void {
  try {
    // 1. Accounts
    const accRows = sqliteManager.runQuery('SELECT * FROM accounts;');
    if (accRows.length > 0 && accRows[0].values) {
      const accounts = accRows[0].values.map((v: any[]) => ({
        id: v[0],
        code: v[1],
        name: v[2],
        level: Number(v[3]),
        type: v[4],
        nature: v[5],
        parentId: v[6] || null,
        isHeader: Boolean(v[7]),
        balance: Number(v[8]) || 0,
        description: v[9] || undefined,
      }));
      db.saveAccounts(accounts as any);
    }

    // 2. Categories
    const catRows = sqliteManager.runQuery('SELECT * FROM categories;');
    if (catRows.length > 0 && catRows[0].values) {
      const categories = catRows[0].values.map((v: any[]) => ({
        id: v[0],
        name: v[1],
        description: v[2] || undefined,
        color: v[3] || undefined,
      }));
      db.saveCategories(categories as any);
    }

    // 3. Warehouses
    const whRows = sqliteManager.runQuery('SELECT * FROM warehouses;');
    if (whRows.length > 0 && whRows[0].values) {
      const warehouses = whRows[0].values.map((v: any[]) => ({
        id: v[0],
        name: v[1],
        location: v[2] || '',
        isMain: Boolean(v[3]),
      }));
      db.saveWarehouses(warehouses as any);
    }

    // 4. Shelves
    const shelfRows = sqliteManager.runQuery('SELECT * FROM shelves;');
    if (shelfRows.length > 0 && shelfRows[0].values) {
      const shelves = shelfRows[0].values.map((v: any[]) => ({
        id: v[0],
        warehouseId: v[1],
        code: v[2],
        name: v[3],
        notes: v[4] || undefined,
      }));
      db.saveShelves(shelves as any);
    }

    // 5. Products
    const prodRows = sqliteManager.runQuery('SELECT * FROM products;');
    if (prodRows.length > 0 && prodRows[0].values) {
      const products = prodRows[0].values.map((v: any[]) => ({
        id: v[0],
        tradeName: v[1],
        scientificName: v[2] || '',
        manufacturer: v[3] || '',
        barcode: v[4] || '',
        categoryId: v[5],
        unit: v[6] || 'علبة',
        subUnit: v[7] || undefined,
        subUnitConversion: v[8] ? Number(v[8]) : undefined,
        costPrice: Number(v[9]) || 0,
        salePrice: Number(v[10]) || 0,
        reorderLevel: Number(v[11]) || 5,
        taxRate: Number(v[12]) || 0,
        defaultWarehouseId: v[13] || 'wh-1',
        defaultShelfId: v[14] || undefined,
        commonNames: v[15] || undefined,
        medicalInfo: v[16] ? JSON.parse(v[16]) : undefined,
        createdAt: v[17] || new Date().toISOString(),
      }));
      db.saveProducts(products as any);
    }

    // 6. Batches
    const batchRows = sqliteManager.runQuery('SELECT * FROM batches;');
    if (batchRows.length > 0 && batchRows[0].values) {
      const batches = batchRows[0].values.map((v: any[]) => ({
        id: v[0],
        productId: v[1],
        batchNumber: v[2],
        expiryDate: v[3],
        warehouseId: v[4],
        shelfId: v[5],
        quantity: Number(v[6]) || 0,
        costPrice: Number(v[7]) || 0,
        receivedDate: v[8] || new Date().toISOString(),
      }));
      db.saveBatches(batches as any);
    }

    // 7. Suppliers
    const supRows = sqliteManager.runQuery('SELECT * FROM suppliers;');
    if (supRows.length > 0 && supRows[0].values) {
      const suppliers = supRows[0].values.map((v: any[]) => ({
        id: v[0],
        name: v[1],
        phone: v[2] || '',
        email: v[3] || undefined,
        address: v[4] || undefined,
        taxNumber: v[5] || undefined,
        accountId: v[6],
        currentBalance: Number(v[7]) || 0,
      }));
      db.saveSuppliers(suppliers as any);
    }

    // 8. Customers
    const custRows = sqliteManager.runQuery('SELECT * FROM customers;');
    if (custRows.length > 0 && custRows[0].values) {
      const customers = custRows[0].values.map((v: any[]) => ({
        id: v[0],
        name: v[1],
        phone: v[2] || '',
        address: v[3] || undefined,
        creditLimit: Number(v[4]) || 0,
        accountId: v[5],
        currentBalance: Number(v[6]) || 0,
      }));
      db.saveCustomers(customers as any);
    }

    // 9. Sales Invoices
    const saleRows = sqliteManager.runQuery('SELECT * FROM sales_invoices;');
    if (saleRows.length > 0 && saleRows[0].values) {
      const salesInvoices = saleRows[0].values.map((v: any[]) => ({
        id: v[0],
        invoiceNumber: v[1],
        customerId: v[2] || '',
        warehouseId: v[3],
        invoiceType: v[4],
        paymentMethod: v[5],
        invoiceDate: v[6],
        subtotal: Number(v[7]) || 0,
        taxTotal: Number(v[8]) || 0,
        discountTotal: Number(v[9]) || 0,
        grandTotal: Number(v[10]) || 0,
        items: v[11] ? JSON.parse(v[11]) : [],
        notes: v[12] || undefined,
        journalEntryId: v[13] || undefined,
        userId: v[14] || '',
        createdAt: v[15] || '',
      }));
      db.saveSalesInvoices(salesInvoices as any);
    }

    // 10. Purchase Invoices
    const purRows = sqliteManager.runQuery('SELECT * FROM purchase_invoices;');
    if (purRows.length > 0 && purRows[0].values) {
      const purchaseInvoices = purRows[0].values.map((v: any[]) => ({
        id: v[0],
        invoiceNumber: v[1],
        supplierInvoiceNumber: v[2] || undefined,
        supplierId: v[3],
        warehouseId: v[4],
        invoiceType: v[5] || 'cash',
        paymentMethod: v[6] || 'cash',
        invoiceDate: v[7],
        shippingCost: Number(v[8]) || 0,
        subtotal: Number(v[9]) || 0,
        taxTotal: Number(v[10]) || 0,
        discountTotal: Number(v[11]) || 0,
        grandTotal: Number(v[12]) || 0,
        items: v[13] ? JSON.parse(v[13]) : [],
        notes: v[14] || undefined,
        journalEntryId: v[15] || undefined,
        userId: v[16] || '',
        createdAt: v[17] || '',
      }));
      db.savePurchaseInvoices(purchaseInvoices as any);
    }

    // 11. Vouchers
    const vRows = sqliteManager.runQuery('SELECT * FROM vouchers;');
    if (vRows.length > 0 && vRows[0].values) {
      const vouchers = vRows[0].values.map((v: any[]) => ({
        id: v[0],
        voucherNumber: v[1],
        type: v[2],
        date: v[3],
        amount: Number(v[4]) || 0,
        accountId: v[5],
        paymentMethod: v[6],
        receivedFromOrPaidTo: v[7] || '',
        description: v[8] || '',
        journalEntryId: v[9] || undefined,
        createdAt: v[10] || '',
      }));
      db.saveVouchers(vouchers as any);
    }

    // 12. Journal Entries
    const jeRows = sqliteManager.runQuery('SELECT * FROM journal_entries;');
    if (jeRows.length > 0 && jeRows[0].values) {
      const journalEntries = jeRows[0].values.map((v: any[]) => ({
        id: v[0],
        entryNumber: v[1],
        date: v[2],
        description: v[3],
        referenceType: v[4] || undefined,
        referenceId: v[5] || undefined,
        lines: v[6] ? JSON.parse(v[6]) : [],
        totalDebit: Number(v[7]) || 0,
        totalCredit: Number(v[8]) || 0,
        userId: v[9] || '',
        createdAt: v[10] || '',
      }));
      db.saveJournalEntries(journalEntries as any);
    }

    // 13. Users
    const userRows = sqliteManager.runQuery('SELECT * FROM users;');
    if (userRows.length > 0 && userRows[0].values) {
      const users = userRows[0].values.map((v: any[]) => ({
        id: v[0],
        name: v[1],
        username: v[2],
        pin: v[3] || undefined,
        role: v[4],
        phone: v[5] || undefined,
        active: Boolean(v[6]),
        permissions: v[7] ? JSON.parse(v[7]) : {},
        createdAt: v[8] || '',
      }));
      db.saveUsers(users as any);
    }
  } catch (e) {
    console.error('Failed to sync SQLite to active state:', e);
  }
}
