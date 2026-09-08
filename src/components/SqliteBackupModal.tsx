import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Download,
  Share2,
  Upload,
  CheckCircle2,
  FolderDown,
  ShieldCheck,
  Terminal,
  HardDrive,
  RefreshCw,
  AlertCircle,
  Copy,
  Clock,
  Trash2,
  RotateCcw,
  FolderCheck,
  FolderPlus,
  Settings2,
  Power,
  FileCheck,
  ArrowDownToLine,
  Sparkles,
} from 'lucide-react';
import { sqliteManager } from '../db/sqliteEngine';
import {
  saveSqliteBackup,
  shareSqliteBackup,
  restoreFromSqliteFile,
  TARGET_BACKUP_PATH,
} from '../utils/sqliteBackup';
import {
  AutoBackupRecord,
  AutoBackupSettings,
  getAutoBackupSettings,
  saveAutoBackupSettings,
  getStoredBackups,
  performAutoBackup,
  restoreFromBackupRecord,
  downloadBackupRecord,
  shareBackupRecord,
  deleteBackupRecord,
  connectBackupDirectory,
  disconnectBackupDirectory,
} from '../utils/autoBackupManager';
import {
  isAndroidNative,
  initPharmsyFolder,
  ANDROID_DOCUMENTS_PHARMSY_PATH,
} from '../utils/androidStorageManager';
import { db } from '../db/localDatabase';

interface SqliteBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDataRestored: () => void;
}

export const SqliteBackupModal: React.FC<SqliteBackupModalProps> = ({
  isOpen,
  onClose,
  onDataRestored,
}) => {
  const [engineInfo, setEngineInfo] = useState({
    engine: 'WASM SQLite 3',
    version: 'جارٍ التحميل...',
    binarySize: 0,
    tablesCount: 0,
    integrity: 'ok',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [customSql, setCustomSql] = useState('SELECT name, type, level, balance FROM accounts LIMIT 5;');
  const [sqlResult, setSqlResult] = useState<any[] | null>(null);
  const [sqlError, setSqlError] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  // Auto-backup states
  const [autoSettings, setAutoSettings] = useState<AutoBackupSettings>(getAutoBackupSettings());
  const [storedBackups, setStoredBackups] = useState<AutoBackupRecord[]>([]);
  const [activeTab, setActiveTab] = useState<'auto' | 'manual' | 'sql'>('auto');

  const refreshBackupsList = useCallback(async () => {
    try {
      const list = await getStoredBackups();
      setStoredBackups(list);
      setAutoSettings(getAutoBackupSettings());
    } catch (e) {
      console.warn('Error fetching stored backups:', e);
    }
  }, []);

  const refreshEngineStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      await sqliteManager.init();
      const snapshot = db.createBackup();
      sqliteManager.syncAllToSqlite(snapshot);
      const info = sqliteManager.getEngineInfo();
      setEngineInfo(info);
      await refreshBackupsList();
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  }, [refreshBackupsList]);

  useEffect(() => {
    if (isOpen) {
      refreshEngineStatus();
    }
  }, [isOpen, refreshEngineStatus]);

  // Listen to auto backup events
  useEffect(() => {
    const handleBackupEvent = () => {
      refreshBackupsList();
    };
    window.addEventListener('pharmsy:autobackup', handleBackupEvent);
    return () => window.removeEventListener('pharmsy:autobackup', handleBackupEvent);
  }, [refreshBackupsList]);

  if (!isOpen) return null;

  // Toggle Auto-Backup master switch
  const handleToggleAutoBackup = () => {
    const updated = saveAutoBackupSettings({ enabled: !autoSettings.enabled });
    setAutoSettings(updated);
    setStatusMsg({
      text: updated.enabled
        ? 'تم تفعيل النسخ الاحتياطي التلقائي (كل ساعة وعند إغلاق التطبيق) مع حفظ آخر 5 نسخ فقط.'
        : 'تم إيقاف النسخ الاحتياطي التلقائي.',
      type: updated.enabled ? 'success' : 'info',
    });
  };

  // Toggle Backup on close
  const handleToggleOnClose = () => {
    const updated = saveAutoBackupSettings({ backupOnClose: !autoSettings.backupOnClose });
    setAutoSettings(updated);
  };

  // Connect directory (/storage/emulated/0/Documents/pharmsy)
  const handleConnectDirectory = async () => {
    setIsLoading(true);
    setStatusMsg({ text: 'جارٍ فتح نافذة اختيار وتفويض مجلد Documents/pharmsy...', type: 'info' });
    try {
      const res = await connectBackupDirectory();
      if (res.success) {
        setStatusMsg({ text: res.message, type: 'success' });
        setAutoSettings(getAutoBackupSettings());
      } else {
        setStatusMsg({ text: res.message, type: 'error' });
      }
    } catch (e: any) {
      setStatusMsg({ text: e.message || 'حدث خطأ أثناء ربط المجلد', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnectDirectory = async () => {
    await disconnectBackupDirectory();
    setAutoSettings(getAutoBackupSettings());
    setStatusMsg({ text: 'تم إلغاء ربط المجلد المباشر. يستمر الحفظ التلقائي محلياً.', type: 'info' });
  };

  // Manual Trigger for Auto-Backup
  const handleTriggerAutoBackupNow = async () => {
    setIsLoading(true);
    setStatusMsg({ text: 'جارٍ إنشاء نسخة احتياطية فورية وتطبيق سياسة الاحتفاظ بـ 5 نسخ...', type: 'info' });
    try {
      const res = await performAutoBackup('manual', true);
      if (res.success) {
        setStatusMsg({ text: res.message, type: 'success' });
        await refreshBackupsList();
        refreshEngineStatus();
      } else {
        setStatusMsg({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setStatusMsg({ text: err.message || 'حدث خطأ أثناء إنشاء النسخة', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnsureAndroidFolder = async () => {
    setIsLoading(true);
    setStatusMsg({ text: 'جارٍ فحص وإنشاء مجلد pharmsy بذاكرة الهاتف داخل المستندات...', type: 'info' });
    try {
      const res = await initPharmsyFolder();
      setStatusMsg({
        text: res.message,
        type: res.success ? 'success' : 'error',
      });
    } catch (e: any) {
      setStatusMsg({ text: e?.message || 'فشل فحص مجلد الهاتف', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  // Actions on individual backups in the 5-slots pool
  const handleDownloadSingleRecord = (rec: AutoBackupRecord) => {
    downloadBackupRecord(rec);
    setStatusMsg({ text: `تم تنزيل النسخة الاحتياطية (${rec.fileName}) بنجاح.`, type: 'success' });
  };

  const handleShareSingleRecord = async (rec: AutoBackupRecord) => {
    try {
      const res = await shareBackupRecord(rec);
      setStatusMsg({ text: res.message, type: res.success ? 'success' : 'info' });
    } catch (e: any) {
      setStatusMsg({ text: e.message || 'فشل فتح نافذة المشاركة', type: 'error' });
    }
  };

  const handleRestoreSingleRecord = async (rec: AutoBackupRecord) => {
    if (confirm(`تحذير: هل أنت متأكد من استرجاع البيانات من النسخة الاحتياطية المؤرخة (${formatDate(rec.timestamp)})؟ سيتم استبدال البيانات الحالية.`)) {
      setIsLoading(true);
      setStatusMsg({ text: 'جارٍ استرجاع قاعدة البيانات وإعادة تحميل الجداول...', type: 'info' });
      try {
        const ok = await restoreFromBackupRecord(rec.id);
        if (ok) {
          setStatusMsg({ text: 'تم استرجاع قاعدة بيانات SQLite بنجاح!', type: 'success' });
          onDataRestored();
          refreshEngineStatus();
        } else {
          setStatusMsg({ text: 'فشل استرجاع النسخة الاحتياطية المحددة.', type: 'error' });
        }
      } catch (err: any) {
        setStatusMsg({ text: err.message || 'خطأ أثناء الاسترجاع', type: 'error' });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleDeleteSingleRecord = async (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذه النسخة الاحتياطية؟')) {
      await deleteBackupRecord(id);
      await refreshBackupsList();
      setStatusMsg({ text: 'تم حذف النسخة الاحتياطية من القائمة.', type: 'info' });
    }
  };

  // Traditional manual export & share
  const handleSaveToDocuments = async () => {
    setIsLoading(true);
    setStatusMsg({ text: 'جارٍ تجهيز ملف قاعدة بيانات SQLite 3 الحقيقي...', type: 'info' });
    try {
      const res = await saveSqliteBackup();
      if (res.success) {
        setStatusMsg({
          text: `تم تصدير ملف (${res.fileName}) بنجاح! المسار المخصص لأجهزة الأندرويد هو: ${TARGET_BACKUP_PATH}`,
          type: 'success',
        });
        refreshEngineStatus();
      } else {
        setStatusMsg({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setStatusMsg({ text: err.message || 'حدث خطأ أثناء الحفظ', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleShareBackup = async () => {
    setIsLoading(true);
    setStatusMsg({ text: 'جارٍ تجهيز ومشاركة ملف SQLite 3 عبر نافذة النظام...', type: 'info' });
    try {
      const res = await shareSqliteBackup();
      if (res.success) {
        setStatusMsg({ text: res.message, type: 'success' });
      } else {
        setStatusMsg({ text: res.message, type: 'error' });
      }
    } catch (err: any) {
      setStatusMsg({ text: err.message || 'حدث خطأ أثناء محاولة المشاركة', type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImportSqlite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsLoading(true);
    setStatusMsg({ text: `جارٍ التحقق من ملف قاعدة البيانات (${file.name}) وقراءة الجداول...`, type: 'info' });

    try {
      const success = await restoreFromSqliteFile(file);
      if (success) {
        setStatusMsg({ text: 'تم استرجاع قاعدة بيانات SQLite بنجاح وتحديث كافة الجداول!', type: 'success' });
        onDataRestored();
        refreshEngineStatus();
      } else {
        setStatusMsg({ text: 'الملف المرفوع غير صالح أو ليس قاعدة بيانات SQLite 3 سليمة.', type: 'error' });
      }
    } catch {
      setStatusMsg({ text: 'حدث خطأ أثناء قراءة ملف SQLite.', type: 'error' });
    } finally {
      setIsLoading(false);
      e.target.value = '';
    }
  };

  const handleExecuteSql = () => {
    setSqlError(null);
    setSqlResult(null);
    try {
      const res = sqliteManager.runQuery(customSql);
      setSqlResult(res);
    } catch (err: any) {
      setSqlError(err.message || 'خطأ في استعلام SQL');
    }
  };

  const copyPathToClipboard = () => {
    navigator.clipboard.writeText(TARGET_BACKUP_PATH);
    setCopiedPath(true);
    setTimeout(() => setCopiedPath(false), 2000);
  };

  const formatSize = (bytes: number) => {
    if (!bytes || isNaN(bytes)) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const formatDate = (ts: number) => {
    if (!ts) return '—';
    const d = new Date(ts);
    return `${d.toLocaleDateString('ar-SA')} ${d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const totalBackupsBytes = storedBackups.reduce((acc, b) => acc + (b.sizeBytes || 0), 0);

  return (
    <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center z-50 p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 text-right my-auto max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shadow-md shadow-emerald-700/20">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                محرك SQLite 3 والنسخ الاحتياطي التلقائي
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Auto-Backup System & WASM SQLite 3 Engine
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-bold cursor-pointer transition"
          >
            ✕
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1.5 border-b border-slate-100 pt-2 pb-1 shrink-0">
          <button
            onClick={() => setActiveTab('auto')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'auto'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>النسخ التلقائي وإدارة الـ 5 نسخ</span>
            <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
              activeTab === 'auto' ? 'bg-emerald-900/60 text-emerald-200' : 'bg-slate-200 text-slate-700'
            }`}>
              {storedBackups.length}/5
            </span>
          </button>

          <button
            onClick={() => setActiveTab('manual')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <FolderDown className="w-3.5 h-3.5" />
            <span>التصدير والاسترجاع اليدوي</span>
          </button>

          <button
            onClick={() => setActiveTab('sql')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'sql'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>استعلامات SQL المباشرة</span>
          </button>
        </div>

        {/* Status Toast */}
        {statusMsg && (
          <div
            className={`my-3 p-3 rounded-xl text-xs font-bold border flex items-start gap-2.5 shrink-0 ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                : statusMsg.type === 'error'
                ? 'bg-rose-50 text-rose-900 border-rose-300'
                : 'bg-sky-50 text-sky-900 border-sky-300'
            }`}
          >
            {statusMsg.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            {statusMsg.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
            {statusMsg.type === 'info' && <RefreshCw className="w-4 h-4 text-sky-600 shrink-0 mt-0.5 animate-spin" />}
            <div className="flex-1 leading-relaxed">{statusMsg.text}</div>
          </div>
        )}

        {/* Scrollable Content Body */}
        <div className="space-y-4 my-2 overflow-y-auto pr-1 pl-1">
          {/* TAB 1: AUTO BACKUP & RETENTION */}
          {activeTab === 'auto' && (
            <div className="space-y-4">
              {/* Auto Backup Control & Status Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white border border-slate-700 shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-700/80 mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white flex items-center gap-2">
                        النسخ الاحتياطي التلقائي (Auto-Backup)
                        {autoSettings.enabled ? (
                          <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full border border-emerald-500/30 font-bold">
                            مُفعّل ونشط
                          </span>
                        ) : (
                          <span className="text-[10px] bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full border border-rose-500/30 font-bold">
                            مُعطّل
                          </span>
                        )}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        يعمل كل ساعة وعند إغلاق التطبيق مع الاحتفاظ بآخر 5 نسخ فقط
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleToggleAutoBackup}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs ${
                        autoSettings.enabled
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      {autoSettings.enabled ? 'إيقاف النسخ التلقائي' : 'تشغيل النسخ التلقائي'}
                    </button>

                    <button
                      onClick={handleTriggerAutoBackupNow}
                      disabled={isLoading}
                      className="px-3 py-1.5 bg-sky-700 hover:bg-sky-600 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-sky-200" />
                      <span>إنشاء نسخة الآن</span>
                    </button>
                  </div>
                </div>

                {/* Rules & Triggers Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  {/* Trigger 1: Hourly */}
                  <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-900/50 text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-bold text-white">النسخ الدوري كل ساعة</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        يتم التحقق كل دقيقة وإنشاء نسخة جديدة بمجرد مرور 60 دقيقة.
                      </div>
                    </div>
                  </div>

                  {/* Trigger 2: On Close */}
                  <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-sky-900/50 text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Power className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">عند إغلاق التطبيق</span>
                        <input
                          type="checkbox"
                          checked={autoSettings.backupOnClose}
                          onChange={handleToggleOnClose}
                          className="accent-emerald-500 cursor-pointer"
                        />
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        التقاط نسخة فورية عند مغادرة الصفحة أو إغلاق التبويب.
                      </div>
                    </div>
                  </div>

                  {/* Retention Policy: Max 5 */}
                  <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700 flex items-start gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-amber-900/50 text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                      <HardDrive className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="font-bold text-amber-300">إدارة المساحة (آخر 5 نسخ)</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        يتم حذف النسخ الأقدم تلقائياً للاحتفاظ بـ 5 نسخ كحد أقصى.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Target Folder Connection Card */}
              <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-amber-700 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-black text-amber-950">
                      مجلد الحفظ في ذاكرة الهاتف (Android Documents Storage):
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={copyPathToClipboard}
                      className="text-[11px] bg-white text-amber-800 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-300 font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedPath ? 'تم النسخ!' : 'نسخ المسار'}
                    </button>

                    {isAndroidNative() ? (
                      <button
                        onClick={handleEnsureAndroidFolder}
                        disabled={isLoading}
                        className="text-[11px] bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                      >
                        <FolderCheck className="w-3.5 h-3.5" />
                        فحص وتأكيد إنشاء المجلد في الهاتف
                      </button>
                    ) : autoSettings.directoryConnected ? (
                      <button
                        onClick={handleDisconnectDirectory}
                        className="text-[11px] bg-rose-100 text-rose-800 hover:bg-rose-200 px-2.5 py-1 rounded-lg font-bold transition cursor-pointer"
                      >
                        إلغاء الربط
                      </button>
                    ) : (
                      <button
                        onClick={handleConnectDirectory}
                        disabled={isLoading}
                        className="text-[11px] bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                      >
                        <FolderPlus className="w-3.5 h-3.5" />
                        ربط المجلد تلقائياً
                      </button>
                    )}
                  </div>
                </div>

                <div className="font-mono text-xs bg-white text-slate-800 px-3 py-2 rounded-xl border border-amber-200 dir-ltr text-left select-all font-semibold flex items-center justify-between">
                  <span>{TARGET_BACKUP_PATH}</span>
                  {isAndroidNative() ? (
                    <span className="text-[10px] text-emerald-800 bg-emerald-100 font-bold px-2 py-0.5 rounded flex items-center gap-1">
                      <FolderCheck className="w-3 h-3 text-emerald-600" />
                      مجلد نشط وظاهر في "ملفاتي" بالهاتف
                    </span>
                  ) : autoSettings.directoryConnected ? (
                    <span className="text-[10px] text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded flex items-center gap-1">
                      <FolderCheck className="w-3 h-3" />
                      متصل بالكتابة المباشرة
                    </span>
                  ) : null}
                </div>

                <p className="text-[11px] text-amber-900 mt-2 leading-relaxed">
                  💡 <strong>الإنشاء التلقائي وإدارة المساحة:</strong> يتم أولاً إنشاء مجلد <code className="bg-amber-200/70 px-1 rounded font-bold font-mono">pharmsy</code> تلقائياً بداخل مجلد المستندات <code className="bg-amber-200/70 px-1 rounded font-bold font-mono">/storage/emulated/0/Documents/</code> بذاكرة الهاتف الداخلية الظاهرة للمستخدم في تطبيق "ملفاتي / مدير الملفات"، وتُحفظ النسخ بصيغة <code className="bg-amber-200/70 px-1 rounded font-bold font-mono">.sqlite</code> مع حذف أي نسخة تزيد عن 5 نسخ تلقائياً لتوفير مساحة الذاكرة.
                </p>
              </div>

              {/* Retained Backups List (The 5 Slots) */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-4 h-4 text-emerald-700" />
                    <h4 className="text-xs sm:text-sm font-black text-slate-900">
                      النسخ الاحتياطية المحفوظة حالياً ({storedBackups.length} من أصل 5)
                    </h4>
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium flex items-center gap-2">
                    <span>إجمالي المساحة: <strong className="font-mono text-slate-800">{formatSize(totalBackupsBytes)}</strong></span>
                    <button
                      onClick={refreshBackupsList}
                      className="text-slate-500 hover:text-slate-800 transition cursor-pointer p-1"
                      title="تحديث القائمة"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {storedBackups.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <Clock className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
                    <p className="text-xs font-bold text-slate-600">لا توجد نسخ احتياطية مسجلة بعد</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      سيتم إنشاء أول نسخة تلقائياً خلال الساعة القادمة أو عند إغلاق التطبيق، أو يمكنك إنشاء واحدة الآن.
                    </p>
                    <button
                      onClick={handleTriggerAutoBackupNow}
                      className="mt-3 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      إنشاء أول نسخة الآن
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {storedBackups.map((item, index) => (
                      <div
                        key={item.id}
                        className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs hover:border-emerald-300 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 font-bold font-mono text-xs flex items-center justify-center shrink-0 mt-0.5">
                            #{index + 1}
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-xs font-bold text-slate-900 dir-ltr text-left">
                                {item.fileName}
                              </span>
                              <span className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                                item.trigger === 'hourly'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : item.trigger === 'on_close'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}>
                                {item.trigger === 'hourly' ? 'دوري (كل ساعة)' : item.trigger === 'on_close' ? 'عند الإغلاق' : 'يدوي'}
                              </span>
                              {index === 0 && (
                                <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.2 rounded">
                                  الأحدث
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-[11px] text-slate-500 mt-1">
                              <span>التاريخ: <strong className="text-slate-700 font-medium">{formatDate(item.timestamp)}</strong></span>
                              <span>•</span>
                              <span>الحجم: <strong className="font-mono text-slate-700">{formatSize(item.sizeBytes)}</strong></span>
                            </div>
                          </div>
                        </div>

                        {/* Actions for this backup */}
                        <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                          <button
                            onClick={() => handleDownloadSingleRecord(item)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="تنزيل ملف .sqlite لجهازك"
                          >
                            <Download className="w-3 h-3 text-slate-600" />
                            <span>تنزيل</span>
                          </button>

                          <button
                            onClick={() => handleShareSingleRecord(item)}
                            className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="مشاركة عبر واتساب أو جوجل درايف"
                          >
                            <Share2 className="w-3 h-3 text-sky-600" />
                            <span>مشاركة</span>
                          </button>

                          <button
                            onClick={() => handleRestoreSingleRecord(item)}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="استرجاع البيانات من هذه النسخة"
                          >
                            <RotateCcw className="w-3 h-3 text-emerald-600" />
                            <span>استرجاع</span>
                          </button>

                          <button
                            onClick={() => handleDeleteSingleRecord(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                            title="حذف هذه النسخة"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MANUAL EXPORT, SHARE, IMPORT */}
          {activeTab === 'manual' && (
            <div className="space-y-4">
              {/* Engine Specs Card */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-md">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-700/80 mb-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold text-slate-200">حالة محرك قاعدة البيانات:</span>
                    <span className="text-xs font-black text-emerald-300 bg-emerald-900/60 px-2 py-0.5 rounded-full border border-emerald-700">
                      SQLite 3 WASM متصل ونشط
                    </span>
                  </div>
                  <button
                    onClick={refreshEngineStatus}
                    disabled={isLoading}
                    className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg border border-slate-700 transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
                    تحديث الحالة
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                  <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
                    <div className="text-[10px] text-slate-400 mb-1">نوع المحرك</div>
                    <div className="text-xs font-black text-white">WASM SQLite 3</div>
                  </div>

                  <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
                    <div className="text-[10px] text-slate-400 mb-1">إصدار SQLite</div>
                    <div className="text-xs font-black text-emerald-400 font-mono">{engineInfo.version}</div>
                  </div>

                  <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
                    <div className="text-[10px] text-slate-400 mb-1">حجم ملف .sqlite</div>
                    <div className="text-xs font-black text-sky-400 font-mono">{formatSize(engineInfo.binarySize)}</div>
                  </div>

                  <div className="bg-slate-800/80 p-2.5 rounded-xl border border-slate-700">
                    <div className="text-[10px] text-slate-400 mb-1">سلامة البيانات</div>
                    <div className="text-xs font-black text-emerald-400">{engineInfo.integrity === 'ok' ? 'سليمة (100%)' : engineInfo.integrity}</div>
                  </div>
                </div>
              </div>

              {/* Action Buttons Section */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Save SQLite to Device / Documents */}
                <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex flex-col justify-between">
                  <div>
                    <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center mb-2 shadow-xs">
                      <FolderDown className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-emerald-950 mb-1">
                      1. تصدير وحفظ ملف SQLite (.sqlite)
                    </h4>
                    <p className="text-[11px] text-emerald-800 leading-relaxed mb-3">
                      تصدير ملف قاعدة بيانات SQLite 3 حقيقي مستقل مع كافة الجداول والقيود للمستندات.
                    </p>
                  </div>
                  <button
                    onClick={handleSaveToDocuments}
                    disabled={isLoading}
                    className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:shadow active:scale-[0.99]"
                  >
                    <Download className="w-4 h-4" />
                    تصدير وحفظ ملف .sqlite
                  </button>
                </div>

                {/* 2. Share SQLite directly (Google Drive / WhatsApp) */}
                <div className="p-4 rounded-2xl border border-sky-200 bg-sky-50/40 flex flex-col justify-between">
                  <div>
                    <div className="w-8 h-8 rounded-xl bg-sky-700 text-white flex items-center justify-center mb-2 shadow-xs">
                      <Share2 className="w-4 h-4" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-sky-950 mb-1">
                      2. مشاركة إلى Drive / واتساب
                    </h4>
                    <p className="text-[11px] text-sky-800 leading-relaxed mb-3">
                      فتح نافذة المشاركة بالنظام لإرسال ملف .sqlite إلى Google Drive أو محادثة WhatsApp.
                    </p>
                  </div>
                  <button
                    onClick={handleShareBackup}
                    disabled={isLoading}
                    className="w-full py-2.5 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm hover:shadow active:scale-[0.99]"
                  >
                    <Share2 className="w-4 h-4" />
                    مشاركة الملف (Drive / واتس)
                  </button>
                </div>
              </div>

              {/* Import / Restore .sqlite File */}
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50">
                <h4 className="text-xs sm:text-sm font-black text-slate-900 mb-1 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-purple-700" />
                  3. استرجاع قاعدة بيانات من ملف SQLite (.sqlite / .db)
                </h4>
                <p className="text-[11px] text-slate-500 mb-3 leading-relaxed">
                  اختر أي ملف نسخة احتياطية بامتداد <code className="bg-slate-200 px-1 py-0.5 rounded font-mono font-bold">.sqlite</code> أو <code className="bg-slate-200 px-1 py-0.5 rounded font-mono font-bold">.db</code> لاستبدال واستعادة كافة البيانات المالية فوراً.
                </p>
                <label className="w-full py-2.5 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs">
                  <Upload className="w-4 h-4" />
                  اختيار ملف .sqlite لاسترجاعه
                  <input
                    type="file"
                    accept=".sqlite,.db,application/x-sqlite3"
                    onChange={handleImportSqlite}
                    className="hidden"
                    disabled={isLoading}
                  />
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: INTERACTIVE SQL CONSOLE */}
          {activeTab === 'sql' && (
            <div className="p-4 rounded-2xl border border-slate-200 bg-white shadow-xs">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-700" />
                  مستعرض استعلامات SQL المباشر (SQLite Interactive Query)
                </h4>
                <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                  SQL Console
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mb-2">
                يمكنك كتابة أي استعلام SQL للاطلاع على الجداول الفعلية والتأكد من عمل محرك SQLite 3:
              </p>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={customSql}
                  onChange={(e) => setCustomSql(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-slate-900 text-emerald-400 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500 dir-ltr text-left"
                  placeholder="SELECT * FROM accounts;"
                />
                <button
                  onClick={handleExecuteSql}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                >
                  تنفيذ SQL
                </button>
              </div>

              {sqlError && (
                <div className="p-2 bg-rose-50 text-rose-800 rounded-lg text-xs font-mono border border-rose-200 dir-ltr text-left">
                  {sqlError}
                </div>
              )}

              {sqlResult && sqlResult.length > 0 && (
                <div className="mt-2 overflow-x-auto max-h-56 border border-slate-200 rounded-xl">
                  <table className="w-full text-xs text-right dir-ltr">
                    <thead className="bg-slate-100 text-slate-700 font-mono">
                      <tr>
                        {sqlResult[0].columns.map((col: string, idx: number) => (
                          <th key={idx} className="p-2 border-b font-bold text-left">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {sqlResult[0].values.map((row: any[], rIdx: number) => (
                        <tr key={rIdx} className="hover:bg-slate-50">
                          {row.map((val: any, cIdx: number) => (
                            <td key={cIdx} className="p-2 text-left text-slate-800">
                              {val !== null && val !== undefined ? String(val) : 'NULL'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>النسخ التلقائي: <strong>{autoSettings.enabled ? 'كل ساعة وعند الإغلاق (5 نسخ فقط)' : 'معطل'}</strong></span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
          >
            إغلاق النافذة
          </button>
        </div>
      </div>
    </div>
  );
};
