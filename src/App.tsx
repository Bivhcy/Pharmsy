import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Pill,
  ShoppingCart,
  Truck,
  Package,
  Layers,
  FileCheck2,
  FileHeart,
  BarChart3,
  Users,
  AlertTriangle,
  Clock,
  Warehouse as WarehouseIcon,
  Search,
  ArrowRight,
  Printer,
  Calendar,
  CheckCircle,
  Mic,
  Tag,
  FileSpreadsheet,
  BookOpen,
  Database,
  Share2,
  Download,
} from 'lucide-react';
import { db } from './db/localDatabase';
import { sqliteManager } from './db/sqliteEngine';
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
  SystemNotification,
} from './types';
import { Header } from './components/Header';
import { ChartOfAccounts } from './components/ChartOfAccounts';
import { ProductsManager } from './components/ProductsManager';
import { PurchasesManager } from './components/PurchasesManager';
import { SalesManager } from './components/SalesManager';
import { VouchersManager } from './components/VouchersManager';
import { ReportsManager } from './components/ReportsManager';
import { MedicalInfoManager } from './components/MedicalInfoManager';
import { UsersManager } from './components/UsersManager';
import { CommandPalette } from './components/CommandPalette';
import { SqliteBackupModal } from './components/SqliteBackupModal';
import { GeminiOrderAssistant } from './components/GeminiOrderAssistant';
import { searchProductsSmart } from './utils/searchEngine';
import { useSpeechRecognition } from './hooks/useSpeechRecognition';
import {
  initAutoBackupScheduler,
  AutoBackupRecord,
  getAutoBackupSettings,
} from './utils/autoBackupManager';

export default function App() {
  // SQLite Modal state
  const [showSqliteModal, setShowSqliteModal] = useState(false);

  // Auto Backup Toast state
  const [autoBackupToast, setAutoBackupToast] = useState<{
    title: string;
    fileName: string;
    time: string;
    trigger: string;
  } | null>(null);

  // Database state
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [purchaseInvoices, setPurchaseInvoices] = useState<PurchaseInvoice[]>([]);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);

  // Navigation tab
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [reportsInitialTab, setReportsInitialTab] = useState<
    'statement' | 'journal' | 'accounts' | 'inventory' | 'customers' | 'suppliers' | 'items'
  >('statement');
  const [reportsInitialAccountId, setReportsInitialAccountId] = useState<string | undefined>(undefined);

  const handleOpenAccountStatement = (accountId?: string) => {
    setReportsInitialTab('statement');
    setReportsInitialAccountId(accountId);
    setActiveTab('reports');
  };

  const handleOpenGeneralJournal = () => {
    setReportsInitialTab('journal');
    setActiveTab('reports');
  };

  // Command Palette state & Global shortcut (Ctrl+K / Cmd+K)
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);

  // Quick shelf search on dashboard with voice recognition
  const [dashShelfSearch, setDashShelfSearch] = useState('');
  const { isListening: isDashShelfListening, startListening: startDashShelfListening, stopListening: stopDashShelfListening } = useSpeechRecognition((voiceText) => {
    setDashShelfSearch(voiceText);
  });

  const scoredShelfProducts = useMemo(() => {
    return searchProductsSmart(products, dashShelfSearch);
  }, [products, dashShelfSearch]);

  // Reload all data from localDatabase
  const loadAllData = useCallback(() => {
    const accs = db.getAccounts();
    const prods = db.getProducts();
    const bats = db.getBatches();
    const whs = db.getWarehouses();
    const shs = db.getShelves();
    const cats = db.getCategories();
    const sups = db.getSuppliers();
    const custs = db.getCustomers();
    const pinvs = db.getPurchaseInvoices();
    const sinvs = db.getSalesInvoices();
    const vchs = db.getVouchers();
    const jes = db.getJournalEntries();
    const usrs = db.getUsers();
    const notifs = db.getSystemNotifications();

    setAccounts(accs);
    setProducts(prods);
    setBatches(bats);
    setWarehouses(whs);
    setShelves(shs);
    setCategories(cats);
    setSuppliers(sups);
    setCustomers(custs);
    setPurchaseInvoices(pinvs);
    setSalesInvoices(sinvs);
    setVouchers(vchs);
    setJournalEntries(jes);
    setUsers(usrs);
    setNotifications(notifs);

    if (!currentUser && usrs.length > 0) {
      setCurrentUser(usrs[0]);
    }

    // Sync to SQLite WASM in background
    sqliteManager.init().then(() => {
      const snapshot = db.createBackup();
      sqliteManager.syncAllToSqlite(snapshot);
    }).catch((e) => console.warn('SQLite init/sync error:', e));
  }, [currentUser]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Initialize Auto-Backup Background Scheduler & Event Listener
  useEffect(() => {
    const cleanupScheduler = initAutoBackupScheduler();

    const handleBackupBroadcast = (event: any) => {
      const detail = event.detail;
      if (detail?.type === 'backup_completed') {
        const rec = detail.data as AutoBackupRecord;
        const triggerLabel =
          rec.trigger === 'hourly'
            ? 'دوري (كل ساعة)'
            : rec.trigger === 'on_close'
            ? 'عند إغلاق التطبيق'
            : 'يدوي';
        setAutoBackupToast({
          title: 'تم النسخ الاحتياطي التلقائي (SQLite 3)',
          fileName: rec.fileName,
          time: new Date(rec.timestamp).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
          trigger: triggerLabel,
        });
        setTimeout(() => setAutoBackupToast(null), 5000);
      } else if (detail?.type === 'restored') {
        loadAllData();
      }
    };

    window.addEventListener('pharmsy:autobackup', handleBackupBroadcast);

    return () => {
      cleanupScheduler();
      window.removeEventListener('pharmsy:autobackup', handleBackupBroadcast);
    };
  }, [loadAllData]);

  // Global Keyboard Shortcut: Ctrl+K or Cmd+K to open Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-bold">جارٍ تحميل قاعدة البيانات المحلية للصيدلية...</p>
        </div>
      </div>
    );
  }

  // Dashboard Stats Calculations
  const totalStockCount = batches.reduce((acc, b) => acc + b.quantity, 0);
  const totalSalesAmount = salesInvoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalPurchasesAmount = purchaseInvoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalCustomersReceivable = customers.reduce((acc, c) => acc + c.currentBalance, 0);
  const totalSuppliersPayable = suppliers.reduce((acc, s) => acc + s.currentBalance, 0);

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900 flex flex-col font-sans selection:bg-emerald-600 selection:text-white pb-16">
      {/* Universal Header with Navigation, Notifications, Backup, and User Profile */}
      <Header
        currentUser={currentUser}
        users={users}
        onSelectUser={(u) => setCurrentUser(u)}
        notifications={notifications}
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onDataRefresh={loadAllData}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 flex-1 w-full">
        {/* VIEW 1: Dashboard */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 text-right">
            {/* SQLite 3 Engine & Android Auto-Backup Banner */}
            <div className="bg-gradient-to-l from-emerald-950 via-slate-900 to-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-emerald-500/30 flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-inner">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm sm:text-base font-black text-white">
                      محرك SQLite 3 والنسخ الاحتياطي التلقائي (Auto-Backup)
                    </h4>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-500/40 font-bold">
                      كل ساعة وعند الإغلاق
                    </span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-full border border-amber-500/40 font-bold">
                      الاحتفاظ بآخر 5 نسخ فقط لإدارة المساحة
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    يتم استخراج نسخة احتياطية حقيقية <code className="text-emerald-300 font-bold font-mono">.sqlite</code> تلقائياً دورياً كل ساعة وعند إغلاق أو مغادرة التطبيق، مع حفظها في مجلد <code className="text-emerald-300 font-mono text-[11px]">/storage/emulated/0/Documents/pharmsy/</code> وتدوير النسخ تلقائياً وحذف القديم لتوفير الذاكرة.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  onClick={() => setShowSqliteModal(true)}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-md hover:shadow-lg active:scale-95"
                >
                  <Clock className="w-4 h-4" />
                  <span>إدارة النسخ التلقائية الـ 5</span>
                  <Share2 className="w-3.5 h-3.5 text-emerald-200 mr-0.5" />
                </button>
              </div>
            </div>

            {/* Top Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Sales Card */}
              <div
                onClick={() => setActiveTab('sales')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-500 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500">إجمالي مبيعات الصيدلية</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center group-hover:scale-110 transition">
                    <ShoppingCart className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-slate-900">
                  {totalSalesAmount.toLocaleString('ar-SA')} ريال
                </div>
                <div className="text-[11px] text-emerald-700 font-bold mt-1 flex items-center gap-1">
                  <span>{salesInvoices.length} فواتير بيع منجزة</span>
                  <span>←</span>
                </div>
              </div>

              {/* Purchases Card */}
              <div
                onClick={() => setActiveTab('purchases')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-500 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500">إجمالي مشتريات الأدوية</span>
                  <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center group-hover:scale-110 transition">
                    <Truck className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-slate-900">
                  {totalPurchasesAmount.toLocaleString('ar-SA')} ريال
                </div>
                <div className="text-[11px] text-sky-700 font-bold mt-1 flex items-center gap-1">
                  <span>{purchaseInvoices.length} فواتير توريد ومصروفات نقل</span>
                  <span>←</span>
                </div>
              </div>

              {/* Stock Card */}
              <div
                onClick={() => setActiveTab('products')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-500 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500">رصيد المخزون المتوفر</span>
                  <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center group-hover:scale-110 transition">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-black font-mono text-slate-900">
                  {totalStockCount.toLocaleString('ar-SA')} عبوة
                </div>
                <div className="text-[11px] text-indigo-700 font-bold mt-1 flex items-center gap-1">
                  <span>{products.length} صنف مسجل في {shelves.length} رف</span>
                  <span>←</span>
                </div>
              </div>

              {/* Receivables/Payables Card */}
              <div
                onClick={() => setActiveTab('vouchers')}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-500 transition cursor-pointer group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-500">ديون العملاء / مستحقات الموردين</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center group-hover:scale-110 transition">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-lg font-black font-mono text-slate-900">
                  <span className="text-emerald-700 font-mono">{totalCustomersReceivable.toLocaleString('ar-SA')}</span>
                  <span className="text-xs text-slate-400 font-sans mx-1">لنا /</span>
                  <span className="text-rose-700 font-mono">{totalSuppliersPayable.toLocaleString('ar-SA')}</span>
                  <span className="text-xs text-slate-400 font-sans mx-1">علينا</span>
                </div>
                <div className="text-[11px] text-amber-700 font-bold mt-1 flex items-center gap-1">
                  <span>سندات القبض والصرف والقيود</span>
                  <span>←</span>
                </div>
              </div>
            </div>

            {/* Middle Section: Quick Shelf Finder & Expiry Radar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Quick Shelf Finder Widget (7 cols) - Essential for Fast Pharmacy Retrieval */}
              <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <WarehouseIcon className="w-5 h-5 text-indigo-600" />
                      الاستعلام السريع عن أماكن رفوف الأدوية (Shelf Quick Finder)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      حدد فوراً مكان تواجد أي دواء (الرف، الخزانة، الثلاجة) لسحبه للمريض بلا تأخير
                    </p>
                  </div>
                </div>

                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="text"
                    placeholder="ابحث بالاسم التجاري، العلمي، أو انطق اسم الدواء (مثال: ابوقرن، بنادول)..."
                    value={dashShelfSearch}
                    onChange={(e) => setDashShelfSearch(e.target.value)}
                    className="w-full pr-9 pl-11 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (isDashShelfListening) {
                        stopDashShelfListening();
                      } else {
                        startDashShelfListening('ar-SA');
                      }
                    }}
                    className={`absolute left-2.5 p-1.5 rounded-lg transition-all cursor-pointer ${
                      isDashShelfListening
                        ? 'bg-rose-500 text-white animate-pulse shadow-xs'
                        : 'text-slate-400 hover:text-indigo-600 hover:bg-slate-200/60'
                    }`}
                    title={isDashShelfListening ? 'جارٍ الاستماع بالصوت... انقر للإيقاف' : 'البحث والتنبؤ الصوتي'}
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                </div>

                {isDashShelfListening && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 text-[11px] p-2 rounded-xl flex items-center justify-between animate-pulse">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                      <span>الميكروفون نشط: تفضل بنطق اسم الدواء لمعرفة موقعه على الرفوف فوراً...</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopDashShelfListening}
                      className="text-xs font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                    >
                      إيقاف
                    </button>
                  </div>
                )}

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {scoredShelfProducts.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      لم يتم العثور على أدوية تطابق «{dashShelfSearch}»
                    </div>
                  ) : (
                    scoredShelfProducts.map((scoredItem) => {
                      const prod = scoredItem.product;
                      const prodBatches = batches.filter((b) => b.productId === prod.id && b.quantity > 0);
                      const defaultShelf = shelves.find((s) => s.id === prod.defaultShelfId);
                      const totalQty = prodBatches.reduce((s, b) => s + b.quantity, 0);

                      return (
                        <div
                          key={prod.id}
                          className="p-3 bg-slate-50 hover:bg-slate-100/80 rounded-xl border border-slate-200/80 flex items-center justify-between transition"
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-slate-900">{prod.tradeName}</span>
                              <span className="font-mono text-[10px] text-slate-500">({prod.scientificName})</span>
                              {scoredItem.matchReason && (
                                <span className="text-[9px] bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-bold flex items-center gap-0.5">
                                  <Tag className="w-2.5 h-2.5 text-amber-600" />
                                  {scoredItem.matchReason}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                              <span>السعر: <strong className="font-mono text-emerald-800">{prod.salePrice} ريال</strong></span>
                              <span>|</span>
                              <span>الرصيد: <strong className="font-mono">{totalQty} {prod.unit}</strong></span>
                              {prod.commonNames && (
                                <span className="text-[10px] text-slate-400">
                                  | شائع: {prod.commonNames}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Prominent Shelf Code Badge */}
                          <div className="text-left shrink-0">
                            <span className="bg-indigo-700 text-white font-mono font-black text-xs px-3 py-1.5 rounded-lg shadow-2xs block">
                              {defaultShelf ? `الرف: ${defaultShelf.code}` : 'غير مخصص'}
                            </span>
                            <span className="text-[10px] text-indigo-900 mt-0.5 block font-semibold">
                              {defaultShelf?.name}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Expiry Radar & Stock Alerts Widget (5 cols) */}
              <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    رادار الصلاحيات ونواقص الأدوية
                  </h3>
                  <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full font-mono">
                    {notifications.length} تنبيه نشط
                  </span>
                </div>

                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-xs">
                      لا توجد أدوية منتهية أو قريبة الانتهاء حالياً.
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 rounded-xl border text-xs ${
                          n.type === 'expired'
                            ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                            : n.type === 'expiring_soon'
                            ? 'bg-amber-50/80 border-amber-200 text-amber-950'
                            : 'bg-sky-50/80 border-sky-200 text-sky-950'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold mb-1">
                          <span className="flex items-center gap-1.5">
                            {n.type === 'expired' ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                            )}
                            {n.productName}
                          </span>
                          {n.batchNumber && (
                            <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded border">
                              تشغيلة: {n.batchNumber}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] leading-relaxed opacity-90">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>

                <button
                  onClick={() => setActiveTab('reports')}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  فتح تقرير تواريخ الصلاحية والجرد الشامل ←
                </button>
              </div>
            </div>

            {/* Quick Action Navigation Grid */}
            <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
              <h3 className="text-sm font-black text-slate-900 mb-4 pb-2 border-b border-slate-100">
                الوصول السريع لجميع أقسام نظام الصيدلية المحاسبي
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
                <button
                  onClick={() => setActiveTab('sales')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <ShoppingCart className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">نقطة البيع (POS)</span>
                </button>

                <button
                  onClick={() => setActiveTab('purchases')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-800 flex items-center justify-center">
                    <Truck className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">فواتير الشراء</span>
                </button>

                <button
                  onClick={() => setActiveTab('products')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">المخازن والرفوف</span>
                </button>

                <button
                  onClick={() => setActiveTab('medical_guide')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center">
                    <FileHeart className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">الدليل الطبي</span>
                </button>

                <button
                  onClick={() => setActiveTab('chart_accounts')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">شجرة الحسابات</span>
                </button>

                <button
                  onClick={() => setActiveTab('vouchers')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <FileCheck2 className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">السندات والقيود</span>
                </button>

                <button
                  onClick={() => handleOpenAccountStatement()}
                  className="p-3 rounded-xl border border-emerald-300 bg-emerald-50/50 hover:bg-emerald-100/60 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black text-emerald-900">كشف حساب م4</span>
                </button>

                <button
                  onClick={() => handleOpenGeneralJournal()}
                  className="p-3 rounded-xl border border-sky-300 bg-sky-50/50 hover:bg-sky-100/60 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-2xs">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black text-sky-900">دفتر اليومية العامة</span>
                </button>

                <button
                  onClick={() => setActiveTab('reports')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center">
                    <BarChart3 className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">ميزان وأرباح</span>
                </button>

                <button
                  onClick={() => setActiveTab('users')}
                  className="p-3 rounded-xl border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 transition text-center cursor-pointer flex flex-col items-center gap-1.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-bold text-slate-800">المستخدمين</span>
                </button>

                <button
                  onClick={() => setShowSqliteModal(true)}
                  className="p-3 rounded-xl border border-emerald-300 bg-emerald-50/60 hover:bg-emerald-100/70 transition text-center cursor-pointer flex flex-col items-center gap-1.5 col-span-2 sm:col-span-1"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-2xs">
                    <Database className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black text-emerald-950">قاعدة SQLite 3</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* VIEW: GEMINI AI PHARMACY ASSISTANT */}
        {activeTab === 'gemini_assistant' && (
          <div className="space-y-4">
            <GeminiOrderAssistant
              products={products}
              batches={batches}
              customers={customers}
              suppliers={suppliers}
              warehouses={warehouses}
              shelves={shelves}
              currentUser={currentUser}
              onDataUpdated={loadAllData}
              onTransferToSales={() => {
                setActiveTab('sales');
              }}
              onTransferToPurchases={() => {
                setActiveTab('purchases');
              }}
            />
          </div>
        )}

        {/* VIEW 2: Sales & POS */}
        {activeTab === 'sales' && (
          <SalesManager
            customers={customers}
            products={products}
            batches={batches}
            warehouses={warehouses}
            shelves={shelves}
            salesInvoices={salesInvoices}
            accounts={accounts}
            onDataUpdated={loadAllData}
            canCreate={currentUser.permissions.canCreateSales !== false}
          />
        )}

        {/* VIEW 3: Purchases & Suppliers */}
        {activeTab === 'purchases' && (
          <PurchasesManager
            suppliers={suppliers}
            products={products}
            warehouses={warehouses}
            shelves={shelves}
            purchaseInvoices={purchaseInvoices}
            accounts={accounts}
            onDataUpdated={loadAllData}
            canCreate={currentUser.permissions.canCreatePurchases !== false}
          />
        )}

        {/* VIEW 4: Products & Shelves & Inventory */}
        {activeTab === 'products' && (
          <ProductsManager
            products={products}
            batches={batches}
            warehouses={warehouses}
            shelves={shelves}
            categories={categories}
            onDataUpdated={loadAllData}
            canManage={currentUser.permissions.canManageProducts !== false}
          />
        )}

        {/* VIEW 5: Chart of Accounts (4-Level Hierarchical) */}
        {activeTab === 'chart_accounts' && (
          <ChartOfAccounts
            accounts={accounts}
            onAccountsUpdated={loadAllData}
            canEdit={currentUser.permissions.canManageAccounts !== false}
            onOpenStatement={handleOpenAccountStatement}
          />
        )}

        {/* VIEW 6: Vouchers & Journal Entries */}
        {activeTab === 'vouchers' && (
          <VouchersManager
            vouchers={vouchers}
            journalEntries={journalEntries}
            accounts={accounts}
            customers={customers}
            suppliers={suppliers}
            onDataUpdated={loadAllData}
            canCreate={currentUser.permissions.canCreateVouchers !== false}
          />
        )}

        {/* VIEW 7: Medical Pharmacology Guide */}
        {activeTab === 'medical_guide' && (
          <MedicalInfoManager
            products={products}
            onDataUpdated={loadAllData}
            canEdit={currentUser.permissions.canManageMedicalInfo !== false}
          />
        )}

        {/* VIEW 8: Reports & Financial Analytics */}
        {activeTab === 'reports' && (
          <ReportsManager
            accounts={accounts}
            products={products}
            batches={batches}
            warehouses={warehouses}
            shelves={shelves}
            customers={customers}
            suppliers={suppliers}
            salesInvoices={salesInvoices}
            purchaseInvoices={purchaseInvoices}
            vouchers={vouchers}
            journalEntries={journalEntries}
            initialReport={reportsInitialTab}
            initialAccountId={reportsInitialAccountId}
          />
        )}

        {/* VIEW 9: Users & Permissions */}
        {activeTab === 'users' && (
          <UsersManager
            users={users}
            currentUser={currentUser}
            onSelectUser={(u) => setCurrentUser(u)}
            onDataUpdated={loadAllData}
          />
        )}
      </main>

      {/* Footer Info */}
      <footer className="mt-12 py-4 border-t border-slate-200 text-center text-xs text-slate-500 font-medium">
        PharmAccount • نظام إدارة ومحاسبة الصيدليات المحلي المتكامل (Offline-First) • جميع البيانات مشفرة ومحفوظة محلياً في المتصفح
      </footer>

      {/* Multimodal Smart Search & Command Palette (Ctrl+K / Mic) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={(tab) => {
          setActiveTab(tab);
          setIsCommandPaletteOpen(false);
        }}
        products={products}
        batches={batches}
        accounts={accounts}
      />

      {/* SQLite 3 Database & Storage Backup Modal */}
      <SqliteBackupModal
        isOpen={showSqliteModal}
        onClose={() => setShowSqliteModal(false)}
        onDataRestored={loadAllData}
      />

      {/* Auto Backup Notification Toast */}
      {autoBackupToast && (
        <div className="fixed bottom-5 left-5 z-50 bg-slate-900 text-white p-3.5 rounded-2xl border border-emerald-500/50 shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-300 max-w-md">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
            <CheckCircle className="w-4 h-4" />
          </div>
          <div className="text-right flex-1">
            <div className="text-xs font-black text-emerald-300 flex items-center justify-between">
              <span>{autoBackupToast.title}</span>
              <span className="text-[10px] text-slate-400 font-mono">{autoBackupToast.time}</span>
            </div>
            <div className="text-[11px] text-slate-300 font-mono truncate dir-ltr text-left mt-0.5">
              {autoBackupToast.fileName}
            </div>
            <div className="text-[10px] text-emerald-400 font-medium mt-0.5">
              السبب: {autoBackupToast.trigger} • تم تدوير النسخ وحفظ آخر 5 فقط
            </div>
          </div>
          <button
            onClick={() => setAutoBackupToast(null)}
            className="text-slate-400 hover:text-white text-xs p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
