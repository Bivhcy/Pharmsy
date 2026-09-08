import initSqlJs, { Database, SqlJsStatic } from 'sql.js';
// @ts-ignore
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {
  Account,
  Product,
  Batch,
  Warehouse,
  Shelf,
  Category,
  Supplier,
  Customer,
  SalesInvoice,
  PurchaseInvoice,
  Voucher,
  JournalEntry,
  User,
} from '../types';
import { DatabaseSnapshot } from './localDatabase';

const SQLITE_INDEXED_DB_NAME = 'pharmaccount_sqlite_store';
const SQLITE_INDEXED_DB_STORE = 'sqlite_file';
const SQLITE_INDEXED_DB_KEY = 'current_database_binary';
const SQLITE_WASM_BINARY_KEY = 'wasm_engine_binary';

class SqliteManager {
  private SQL: SqlJsStatic | null = null;
  private db: Database | null = null;
  private initialized = false;
  private isInitializing = false;
  private initPromise: Promise<boolean> | null = null;

  /**
   * Loads WASM binary via multiple strategies:
   * 1. IndexedDB cache (instant offline)
   * 2. Vite asset URL (sqlWasmUrl)
   * 3. Local /sql-wasm.wasm
   * 4. Reliable CDN mirrors
   * Validates genuine WebAssembly magic header (\0asm) before using.
   */
  private async loadWasmBinary(): Promise<ArrayBuffer | null> {
    // 1. Try to load cached WASM binary from IndexedDB
    try {
      const cached = await this.loadFromIndexedDB(SQLITE_WASM_BINARY_KEY);
      if (cached && cached.byteLength > 100000) {
        const magic = new Uint8Array(cached.buffer || cached, 0, 4);
        if (magic[0] === 0x00 && magic[1] === 0x61 && magic[2] === 0x73 && magic[3] === 0x6d) {
          return cached.buffer instanceof ArrayBuffer ? cached.buffer : (cached as any).buffer;
        }
      }
    } catch (e) {
      console.warn('Could not read cached WASM binary:', e);
    }

    // 2. Candidate URLs in order of preference
    const candidates: string[] = [
      sqlWasmUrl,
      '/sql-wasm.wasm',
      'https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.14.2/sql-wasm.wasm',
      'https://unpkg.com/sql.js@1.14.2/dist/sql-wasm.wasm',
    ].filter(Boolean);

    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const buffer = await res.arrayBuffer();
        const magic = new Uint8Array(buffer, 0, 4);
        // Ensure authentic WebAssembly magic header: 0x00, 'a', 's', 'm' (0x00, 0x61, 0x73, 0x6d)
        if (magic[0] === 0x00 && magic[1] === 0x61 && magic[2] === 0x73 && magic[3] === 0x6d) {
          // Cache it in IndexedDB for subsequent instant offline starts
          try {
            await this.persistToIndexedDB(new Uint8Array(buffer), SQLITE_WASM_BINARY_KEY);
          } catch {
            // cache save error can be ignored
          }
          return buffer;
        } else {
          console.warn(`URL returned non-WASM response: ${url}`);
        }
      } catch (err) {
        console.warn(`Failed fetching WASM binary from ${url}:`, err);
      }
    }

    return null;
  }

  /**
   * Initializes the WASM SQLite 3 engine
   */
  public async init(): Promise<boolean> {
    if (this.initialized && this.db) {
      return true;
    }
    if (this.isInitializing && this.initPromise) {
      return this.initPromise;
    }

    this.isInitializing = true;
    this.initPromise = (async () => {
      try {
        const wasmBinary = await this.loadWasmBinary();
        if (wasmBinary) {
          this.SQL = await initSqlJs({
            wasmBinary,
          });
        } else {
          // Fallback to locateFile
          this.SQL = await initSqlJs({
            locateFile: (file: string) => {
              if (file.endsWith('.wasm')) {
                return sqlWasmUrl || `/${file}`;
              }
              return `/${file}`;
            },
          });
        }

        // Try to load existing binary database from IndexedDB
        const existingBinary = await this.loadFromIndexedDB(SQLITE_INDEXED_DB_KEY);
        if (existingBinary && existingBinary.length > 0) {
          try {
            this.db = new this.SQL.Database(existingBinary);
            this.initialized = true;
            this.isInitializing = false;
            return true;
          } catch (e) {
            console.warn('Existing SQLite binary corrupted, creating fresh one', e);
          }
        }

        // Create a new in-memory SQLite database
        this.db = new this.SQL.Database();
        this.createSchema();
        this.initialized = true;
        this.isInitializing = false;
        return true;
      } catch (err) {
        console.error('Failed to initialize WASM SQLite engine:', err);
        this.isInitializing = false;
        return false;
      }
    })();

    return this.initPromise;
  }

  /**
   * Creates the relational schema in SQLite
   */
  private createSchema(): void {
    if (!this.db) return;

    this.db.run(`
      CREATE TABLE IF NOT EXISTS system_metadata (
        key TEXT PRIMARY KEY,
        value TEXT
      );

      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        level INTEGER NOT NULL,
        type TEXT NOT NULL,
        nature TEXT NOT NULL,
        parentId TEXT,
        isHeader INTEGER DEFAULT 0,
        balance REAL DEFAULT 0,
        description TEXT
      );

      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        color TEXT
      );

      CREATE TABLE IF NOT EXISTS warehouses (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        location TEXT,
        isMain INTEGER DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS shelves (
        id TEXT PRIMARY KEY,
        warehouseId TEXT,
        code TEXT NOT NULL,
        name TEXT NOT NULL,
        notes TEXT
      );

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        tradeName TEXT NOT NULL,
        scientificName TEXT,
        manufacturer TEXT,
        barcode TEXT,
        categoryId TEXT,
        unit TEXT,
        subUnit TEXT,
        subUnitConversion REAL,
        costPrice REAL NOT NULL,
        salePrice REAL NOT NULL,
        reorderLevel INTEGER DEFAULT 5,
        taxRate REAL DEFAULT 0,
        defaultWarehouseId TEXT,
        defaultShelfId TEXT,
        commonNames TEXT,
        medical_info_json TEXT,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS batches (
        id TEXT PRIMARY KEY,
        productId TEXT NOT NULL,
        batchNumber TEXT NOT NULL,
        expiryDate TEXT NOT NULL,
        warehouseId TEXT,
        shelfId TEXT,
        quantity REAL NOT NULL,
        costPrice REAL NOT NULL,
        receivedDate TEXT
      );

      CREATE TABLE IF NOT EXISTS suppliers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        address TEXT,
        taxNumber TEXT,
        accountId TEXT,
        currentBalance REAL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS customers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        creditLimit REAL DEFAULT 0,
        accountId TEXT,
        currentBalance REAL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS sales_invoices (
        id TEXT PRIMARY KEY,
        invoiceNumber TEXT NOT NULL UNIQUE,
        customerId TEXT,
        warehouseId TEXT,
        invoiceType TEXT NOT NULL,
        paymentMethod TEXT NOT NULL,
        invoiceDate TEXT NOT NULL,
        subtotal REAL NOT NULL,
        taxTotal REAL DEFAULT 0,
        discountTotal REAL DEFAULT 0,
        grandTotal REAL NOT NULL,
        items_json TEXT NOT NULL,
        notes TEXT,
        journalEntryId TEXT,
        userId TEXT,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS purchase_invoices (
        id TEXT PRIMARY KEY,
        invoiceNumber TEXT NOT NULL UNIQUE,
        supplierInvoiceNumber TEXT,
        supplierId TEXT NOT NULL,
        warehouseId TEXT,
        invoiceType TEXT,
        paymentMethod TEXT NOT NULL,
        invoiceDate TEXT NOT NULL,
        shippingCost REAL DEFAULT 0,
        subtotal REAL NOT NULL,
        taxTotal REAL DEFAULT 0,
        discountTotal REAL DEFAULT 0,
        grandTotal REAL NOT NULL,
        items_json TEXT NOT NULL,
        notes TEXT,
        journalEntryId TEXT,
        userId TEXT,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS vouchers (
        id TEXT PRIMARY KEY,
        voucherNumber TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        date TEXT NOT NULL,
        amount REAL NOT NULL,
        accountId TEXT NOT NULL,
        paymentMethod TEXT NOT NULL,
        receivedFromOrPaidTo TEXT,
        description TEXT NOT NULL,
        journalEntryId TEXT,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS journal_entries (
        id TEXT PRIMARY KEY,
        entryNumber TEXT NOT NULL UNIQUE,
        date TEXT NOT NULL,
        description TEXT NOT NULL,
        referenceType TEXT,
        referenceId TEXT,
        lines_json TEXT NOT NULL,
        totalDebit REAL DEFAULT 0,
        totalCredit REAL DEFAULT 0,
        userId TEXT,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        username TEXT NOT NULL UNIQUE,
        pin TEXT,
        role TEXT NOT NULL,
        phone TEXT,
        active INTEGER DEFAULT 1,
        permissions_json TEXT NOT NULL,
        createdAt TEXT
      );

      CREATE TABLE IF NOT EXISTS ai_assistant_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        prompt TEXT,
        actionType TEXT,
        result_json TEXT,
        applied INTEGER DEFAULT 0
      );
    `);

    this.db.run(`
      INSERT OR REPLACE INTO system_metadata (key, value)
      VALUES ('engine', 'WASM SQLite 3'),
             ('created_at', datetime('now')),
             ('app_name', 'PharmAccount Pharmacy Accounting System');
    `);
  }

  /**
   * Syncs all in-memory entities into SQLite tables
   */
  public syncAllToSqlite(data: DatabaseSnapshot): void {
    if (!this.db) return;

    try {
      this.db.run('BEGIN TRANSACTION;');

      // Clear tables
      this.db.run(`
        DELETE FROM accounts;
        DELETE FROM products;
        DELETE FROM batches;
        DELETE FROM warehouses;
        DELETE FROM shelves;
        DELETE FROM categories;
        DELETE FROM suppliers;
        DELETE FROM customers;
        DELETE FROM sales_invoices;
        DELETE FROM purchase_invoices;
        DELETE FROM vouchers;
        DELETE FROM journal_entries;
        DELETE FROM users;
      `);

      // 1. Accounts
      const accStmt = this.db.prepare(`
        INSERT INTO accounts (id, code, name, level, type, nature, parentId, isHeader, balance, description)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const a of data.accounts || []) {
        accStmt.run([
          a.id,
          a.code,
          a.name,
          a.level,
          a.type,
          a.nature,
          a.parentId || null,
          a.isHeader ? 1 : 0,
          a.balance || 0,
          a.description || '',
        ]);
      }
      accStmt.free();

      // 2. Categories
      const catStmt = this.db.prepare(`
        INSERT INTO categories (id, name, description, color)
        VALUES (?, ?, ?, ?)
      `);
      for (const c of data.categories || []) {
        catStmt.run([c.id, c.name, c.description || '', c.color || '']);
      }
      catStmt.free();

      // 3. Warehouses
      const whStmt = this.db.prepare(`
        INSERT INTO warehouses (id, name, location, isMain)
        VALUES (?, ?, ?, ?)
      `);
      for (const w of data.warehouses || []) {
        whStmt.run([w.id, w.name, w.location || '', w.isMain ? 1 : 0]);
      }
      whStmt.free();

      // 4. Shelves
      const shelfStmt = this.db.prepare(`
        INSERT INTO shelves (id, warehouseId, code, name, notes)
        VALUES (?, ?, ?, ?, ?)
      `);
      for (const s of data.shelves || []) {
        shelfStmt.run([s.id, s.warehouseId, s.code, s.name, s.notes || '']);
      }
      shelfStmt.free();

      // 5. Products
      const prodStmt = this.db.prepare(`
        INSERT INTO products (id, tradeName, scientificName, manufacturer, barcode, categoryId, unit, subUnit, subUnitConversion, costPrice, salePrice, reorderLevel, taxRate, defaultWarehouseId, defaultShelfId, commonNames, medical_info_json, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const p of data.products || []) {
        prodStmt.run([
          p.id,
          p.tradeName,
          p.scientificName || '',
          p.manufacturer || '',
          p.barcode || '',
          p.categoryId,
          p.unit,
          p.subUnit || '',
          p.subUnitConversion || 1,
          p.costPrice,
          p.salePrice,
          p.reorderLevel || 0,
          p.taxRate || 0,
          p.defaultWarehouseId,
          p.defaultShelfId || '',
          p.commonNames || '',
          JSON.stringify(p.medicalInfo || {}),
          p.createdAt || new Date().toISOString(),
        ]);
      }
      prodStmt.free();

      // 6. Batches
      const batchStmt = this.db.prepare(`
        INSERT INTO batches (id, productId, batchNumber, expiryDate, warehouseId, shelfId, quantity, costPrice, receivedDate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const b of data.batches || []) {
        batchStmt.run([
          b.id,
          b.productId,
          b.batchNumber,
          b.expiryDate,
          b.warehouseId,
          b.shelfId,
          b.quantity,
          b.costPrice,
          b.receivedDate || '',
        ]);
      }
      batchStmt.free();

      // 7. Suppliers
      const supStmt = this.db.prepare(`
        INSERT INTO suppliers (id, name, phone, email, address, taxNumber, accountId, currentBalance)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const sp of data.suppliers || []) {
        supStmt.run([
          sp.id,
          sp.name,
          sp.phone || '',
          sp.email || '',
          sp.address || '',
          sp.taxNumber || '',
          sp.accountId,
          sp.currentBalance || 0,
        ]);
      }
      supStmt.free();

      // 8. Customers
      const custStmt = this.db.prepare(`
        INSERT INTO customers (id, name, phone, address, creditLimit, accountId, currentBalance)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const cu of data.customers || []) {
        custStmt.run([
          cu.id,
          cu.name,
          cu.phone || '',
          cu.address || '',
          cu.creditLimit || 0,
          cu.accountId,
          cu.currentBalance || 0,
        ]);
      }
      custStmt.free();

      // 9. Sales Invoices
      const saleStmt = this.db.prepare(`
        INSERT INTO sales_invoices (id, invoiceNumber, customerId, warehouseId, invoiceType, paymentMethod, invoiceDate, subtotal, taxTotal, discountTotal, grandTotal, items_json, notes, journalEntryId, userId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const si of data.salesInvoices || []) {
        saleStmt.run([
          si.id,
          si.invoiceNumber,
          si.customerId || '',
          si.warehouseId,
          si.invoiceType,
          si.paymentMethod,
          si.invoiceDate,
          si.subtotal,
          si.taxTotal || 0,
          si.discountTotal || 0,
          si.grandTotal,
          JSON.stringify(si.items || []),
          si.notes || '',
          si.journalEntryId || '',
          si.userId || '',
          si.createdAt || '',
        ]);
      }
      saleStmt.free();

      // 10. Purchase Invoices
      const purStmt = this.db.prepare(`
        INSERT INTO purchase_invoices (id, invoiceNumber, supplierInvoiceNumber, supplierId, warehouseId, invoiceType, paymentMethod, invoiceDate, shippingCost, subtotal, taxTotal, discountTotal, grandTotal, items_json, notes, journalEntryId, userId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const pi of data.purchaseInvoices || []) {
        purStmt.run([
          pi.id,
          pi.invoiceNumber,
          pi.supplierInvoiceNumber || '',
          pi.supplierId,
          pi.warehouseId,
          pi.invoiceType,
          pi.paymentMethod,
          pi.invoiceDate,
          pi.shippingCost || 0,
          pi.subtotal,
          pi.taxTotal || 0,
          pi.discountTotal || 0,
          pi.grandTotal,
          JSON.stringify(pi.items || []),
          pi.notes || '',
          pi.journalEntryId || '',
          pi.userId || '',
          pi.createdAt || '',
        ]);
      }
      purStmt.free();

      // 11. Vouchers
      const vStmt = this.db.prepare(`
        INSERT INTO vouchers (id, voucherNumber, type, date, amount, accountId, paymentMethod, receivedFromOrPaidTo, description, journalEntryId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const allVouchers = data.vouchers || [];
      for (const vo of allVouchers) {
        vStmt.run([
          vo.id,
          vo.voucherNumber,
          vo.type,
          vo.date,
          vo.amount,
          vo.accountId,
          vo.paymentMethod,
          vo.receivedFromOrPaidTo || '',
          vo.description || '',
          vo.journalEntryId || '',
          vo.createdAt || '',
        ]);
      }
      vStmt.free();

      // 12. Journal Entries
      const jeStmt = this.db.prepare(`
        INSERT INTO journal_entries (id, entryNumber, date, description, referenceType, referenceId, lines_json, totalDebit, totalCredit, userId, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const je of data.journalEntries || []) {
        jeStmt.run([
          je.id,
          je.entryNumber,
          je.date,
          je.description,
          je.referenceType || '',
          je.referenceId || '',
          JSON.stringify(je.lines || []),
          je.totalDebit || 0,
          je.totalCredit || 0,
          je.userId || '',
          je.createdAt || '',
        ]);
      }
      jeStmt.free();

      // 13. Users
      const uStmt = this.db.prepare(`
        INSERT INTO users (id, name, username, pin, role, phone, active, permissions_json, createdAt)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const u of data.users || []) {
        uStmt.run([
          u.id,
          u.name,
          u.username,
          u.pin || '',
          u.role,
          u.phone || '',
          u.active !== false ? 1 : 0,
          JSON.stringify(u.permissions || {}),
          u.createdAt || '',
        ]);
      }
      uStmt.free();

      this.db.run(`
        UPDATE system_metadata SET value = datetime('now') WHERE key = 'last_synced';
      `);

      this.db.run('COMMIT;');

      // Persist binary to IndexedDB
      this.persistToIndexedDB();
    } catch (e) {
      console.error('Error syncing to SQLite:', e);
      try {
        this.db.run('ROLLBACK;');
      } catch {
        // ignore
      }
    }
  }

  /**
   * Exports the entire database as authentic SQLite 3 binary Uint8Array
   */
  public exportBinary(): Uint8Array | null {
    if (!this.db) return null;
    return this.db.export();
  }

  /**
   * Imports an external SQLite 3 binary database file
   */
  public importBinary(binaryData: Uint8Array): boolean {
    if (!this.SQL) return false;
    try {
      const newDb = new this.SQL.Database(binaryData);
      // Run sanity check
      const res = newDb.exec('PRAGMA integrity_check;');
      if (!res || res.length === 0 || res[0].values[0][0] !== 'ok') {
        console.error('Integrity check failed on imported SQLite file');
        return false;
      }
      this.db = newDb;
      this.persistToIndexedDB();
      return true;
    } catch (e) {
      console.error('Failed to import SQLite binary file:', e);
      return false;
    }
  }

  /**
   * Runs a SQL query and returns results
   */
  public runQuery(sql: string): any[] {
    if (!this.db) return [];
    try {
      const results = this.db.exec(sql);
      return results;
    } catch (e) {
      console.error('SQL query error:', e);
      throw e;
    }
  }

  /**
   * Returns SQLite Engine & Database Information
   */
  public getEngineInfo(): {
    engine: string;
    version: string;
    binarySize: number;
    tablesCount: number;
    integrity: string;
  } {
    if (!this.db) {
      return {
        engine: 'WASM SQLite 3',
        version: 'غير متصل',
        binarySize: 0,
        tablesCount: 0,
        integrity: 'غير متاح',
      };
    }

    try {
      const versionRes = this.db.exec('SELECT sqlite_version() as v;');
      const version = (versionRes[0]?.values[0]?.[0] as string) || '3.x WASM';

      const tablesRes = this.db.exec("SELECT count(*) FROM sqlite_master WHERE type='table';");
      const tablesCount = (tablesRes[0]?.values[0]?.[0] as number) || 0;

      const integrityRes = this.db.exec('PRAGMA integrity_check;');
      const integrity = (integrityRes[0]?.values[0]?.[0] as string) || 'ok';

      const binary = this.exportBinary();
      const binarySize = binary ? binary.byteLength : 0;

      return {
        engine: 'WASM SQLite 3 (WebAssembly SQLite Official)',
        version,
        binarySize,
        tablesCount,
        integrity,
      };
    } catch {
      return {
        engine: 'WASM SQLite 3',
        version: '3.x',
        binarySize: 0,
        tablesCount: 0,
        integrity: 'ok',
      };
    }
  }

  /**
   * IndexedDB persistence helpers
   */
  private async persistToIndexedDB(customBinary?: Uint8Array, key: string = SQLITE_INDEXED_DB_KEY): Promise<void> {
    const binary = customBinary || this.exportBinary();
    if (!binary) return;

    try {
      const idb = await this.openIndexedDB();
      const tx = idb.transaction(SQLITE_INDEXED_DB_STORE, 'readwrite');
      tx.objectStore(SQLITE_INDEXED_DB_STORE).put(binary, key);
    } catch (e) {
      console.warn('Could not persist SQLite to IndexedDB:', e);
    }
  }

  private async loadFromIndexedDB(key: string = SQLITE_INDEXED_DB_KEY): Promise<Uint8Array | null> {
    try {
      const idb = await this.openIndexedDB();
      return new Promise((resolve) => {
        const tx = idb.transaction(SQLITE_INDEXED_DB_STORE, 'readonly');
        const req = tx.objectStore(SQLITE_INDEXED_DB_STORE).get(key);
        req.onsuccess = () => {
          resolve(req.result ? (req.result as Uint8Array) : null);
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  private openIndexedDB(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(SQLITE_INDEXED_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const idb = request.result;
        if (!idb.objectStoreNames.contains(SQLITE_INDEXED_DB_STORE)) {
          idb.createObjectStore(SQLITE_INDEXED_DB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

export const sqliteManager = new SqliteManager();
