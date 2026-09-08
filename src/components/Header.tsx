import React, { useState } from 'react';
import {
  Pill,
  WifiOff,
  Bell,
  User as UserIcon,
  Download,
  Upload,
  RefreshCw,
  AlertTriangle,
  Clock,
  Package,
  ShieldCheck,
  CheckCircle,
  Search,
  Mic,
  Database,
  Share2,
  Sparkles,
  Key,
} from 'lucide-react';
import { User, SystemNotification } from '../types';
import { db, DatabaseSnapshot } from '../db/localDatabase';
import { SqliteBackupModal } from './SqliteBackupModal';
import { GeminiApiKeyModal } from './GeminiApiKeyModal';

interface HeaderProps {
  currentUser: User;
  users: User[];
  onSelectUser: (user: User) => void;
  notifications: SystemNotification[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  onDataRefresh: () => void;
  onOpenCommandPalette?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  users,
  onSelectUser,
  notifications,
  activeTab,
  onTabChange,
  onDataRefresh,
  onOpenCommandPalette,
}) => {
  const [showNotifs, setShowNotifs] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showGeminiKeyModal, setShowGeminiKeyModal] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);

  const expiredCount = notifications.filter((n) => n.type === 'expired').length;
  const expiringSoonCount = notifications.filter((n) => n.type === 'expiring_soon').length;
  const lowStockCount = notifications.filter((n) => n.type === 'low_stock' || n.type === 'out_of_stock').length;

  const handleExportBackup = () => {
    const data = db.createBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmaccount-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMsg('تم تصدير النسخة الاحتياطية وحفظها محلياً بنجاح!');
    setTimeout(() => setBackupMsg(null), 3500);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string) as DatabaseSnapshot;
        const success = db.restoreBackup(json);
        if (success) {
          onDataRefresh();
          setBackupMsg('تم استرجاع النسخة الاحتياطية بنجاح!');
          setTimeout(() => setBackupMsg(null), 3500);
        } else {
          alert('الملف غير صالح لاسترجاع البيانات');
        }
      } catch {
        alert('حدث خطأ أثناء قراءة ملف النسخة الاحتياطية');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetDefaults = () => {
    if (confirm('هل أنت متأكد من رغبتك في إعادة ضبط النظام إلى البيانات الافتراضية الأولية؟ سيتم استبدال الحسابات والأصناف الحالية.')) {
      db.resetToDefaults();
      onDataRefresh();
      setBackupMsg('تمت إعادة ضبط البيانات بنجاح!');
      setTimeout(() => setBackupMsg(null), 3500);
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'الرئيسية والمؤشرات' },
    { id: 'gemini_assistant', label: 'مساعد جيميني الذكي ✨', badge: 'AI' },
    { id: 'sales', label: 'المبيعات ونقطة البيع (POS)', permission: currentUser.permissions.canCreateSales },
    { id: 'purchases', label: 'المشتريات والموردين', permission: currentUser.permissions.canCreatePurchases },
    { id: 'products', label: 'الأصناف والمخزون والرفوف', permission: currentUser.permissions.canManageProducts },
    { id: 'medical_guide', label: 'الدليل الطبي للصيادلة', badge: 'جديد' },
    { id: 'chart_accounts', label: 'شجرة الحسابات الهرمية', permission: currentUser.permissions.canViewAccounts },
    { id: 'vouchers', label: 'السندات والقيود اليومية', permission: currentUser.permissions.canCreateVouchers },
    { id: 'reports', label: 'التقارير المالية والمخزنية', permission: currentUser.permissions.canViewReports },
    { id: 'users', label: 'المستخدمين والصلاحيات', permission: currentUser.permissions.canManageUsers },
  ];

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
      {/* Top Banner */}
      <div className="bg-slate-900 text-slate-200 px-4 py-1.5 text-xs flex flex-wrap items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5 bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full border border-emerald-500/30">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            محرك WASM SQLite 3 حقيقي نشط محلياً
          </span>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="text-slate-300 hidden sm:inline">نظام بدون إنترنت (Offline) مع دعم مشاركة قاعدة البيانات</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowGeminiKeyModal(true)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 transition px-2.5 py-1 rounded-lg cursor-pointer border border-amber-500/40 text-xs font-bold shadow-2xs"
            title="مصادقة وإعداد مفتاح Google Gemini AI للأوامر الصوتية والروشتات"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>مفتاح الذكاء الاصطناعي ✨</span>
          </button>

          <button
            onClick={() => setShowBackupModal(true)}
            className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white transition px-2.5 py-1 rounded-lg cursor-pointer border border-emerald-500/40 text-xs font-bold shadow-2xs"
            title="النسخ الاحتياطي التلقائي لـ SQLite 3 (كل ساعة وعند الإغلاق - آخر 5 نسخ)"
          >
            <Clock className="w-3.5 h-3.5 text-emerald-200" />
            <span>النسخ التلقائي (كل ساعة / عند الإغلاق)</span>
            <span className="bg-emerald-900/80 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded font-mono font-bold">
              5 نسخ
            </span>
          </button>

          <button
            onClick={() => setShowUserModal(true)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 px-2.5 py-0.5 rounded-full cursor-pointer transition border border-slate-700"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>المستخدم: <strong className="text-white">{currentUser.name}</strong></span>
            <span className="bg-emerald-900/60 text-emerald-300 text-[10px] px-1.5 py-0.2 rounded font-mono">
              {currentUser.role === 'admin' ? 'مدير' : currentUser.role === 'pharmacist' ? 'صيدلي' : currentUser.role === 'accountant' ? 'محاسب' : 'كاشير'}
            </span>
          </button>
        </div>
      </div>

      {/* Main Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 ring-2 ring-emerald-400/30">
            <Pill className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-black text-slate-900 tracking-tight">PharmAccount</h1>
              <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-md">
                محاسبة الصيدليات
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">نظام شجرة الحسابات، المخزون، الرفوف، والمبيعات والمشتريات</p>
          </div>
        </div>

        {/* Smart Search & Voice Command Trigger Button */}
        {onOpenCommandPalette && (
          <div className="flex-1 max-w-md mx-4 hidden md:block">
            <button
              onClick={onOpenCommandPalette}
              className="w-full flex items-center justify-between bg-slate-100/80 hover:bg-slate-100 text-slate-500 hover:text-slate-800 px-3.5 py-2 rounded-xl border border-slate-200 transition text-xs font-medium cursor-pointer shadow-2xs group"
              title="البحث الهجين والتنبؤ الصوتي والكتابي (Ctrl + K)"
            >
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition-transform" />
                <span>ابحث عن دواء (صوتي / نص)، أو أمر بنظام...</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-rose-500" />
                <span className="bg-white border border-slate-200 text-slate-500 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold shadow-2xs">
                  Ctrl + K
                </span>
              </div>
            </button>
          </div>
        )}

        {/* Action icons & Notifications */}
        <div className="flex items-center gap-2">
          {/* Mobile search button */}
          {onOpenCommandPalette && (
            <button
              onClick={onOpenCommandPalette}
              className="md:hidden p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"
              title="البحث الذكي والأوامر"
            >
              <Search className="w-5 h-5 text-emerald-600" />
            </button>
          )}
          {/* Notifications Button */}
          <div className="relative">
            <button
              onClick={() => setShowNotifs(!showNotifs)}
              className="relative p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
              title="تنبيهات الصلاحية والمخزون"
            >
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center animate-pulse shadow-sm">
                  {notifications.length}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifs && (
              <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden text-right">
                <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-400" />
                    <span className="font-bold text-sm">تنبيهات الصيدلية الفورية</span>
                  </div>
                  <span className="text-xs bg-slate-800 px-2 py-0.5 rounded-full text-slate-300">
                    {notifications.length} تنبيه
                  </span>
                </div>

                <div className="p-2 border-b border-slate-100 bg-slate-50 flex gap-2 text-xs">
                  <span className="text-rose-700 bg-rose-100 px-2 py-0.5 rounded font-medium">
                    منتهي: {expiredCount}
                  </span>
                  <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded font-medium">
                    قريب انتهاء: {expiringSoonCount}
                  </span>
                  <span className="text-sky-700 bg-sky-100 px-2 py-0.5 rounded font-medium">
                    نواقص المخزون: {lowStockCount}
                  </span>
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 p-1">
                  {notifications.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 text-sm">
                      <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                      لا توجد تنبيهات حالياً. المخزون وتواريخ الصلاحية سليمة!
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3 text-xs rounded-lg transition ${
                          n.type === 'expired'
                            ? 'bg-rose-50/70 border-r-4 border-rose-500 text-rose-900'
                            : n.type === 'expiring_soon'
                            ? 'bg-amber-50/70 border-r-4 border-amber-500 text-amber-900'
                            : 'bg-sky-50/70 border-r-4 border-sky-500 text-sky-900'
                        }`}
                      >
                        <div className="flex items-center justify-between font-bold mb-1">
                          <span className="flex items-center gap-1.5">
                            {n.type === 'expired' && <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />}
                            {n.type === 'expiring_soon' && <Clock className="w-3.5 h-3.5 text-amber-600" />}
                            {(n.type === 'low_stock' || n.type === 'out_of_stock') && (
                              <Package className="w-3.5 h-3.5 text-sky-600" />
                            )}
                            {n.productName}
                          </span>
                          {n.batchNumber && (
                            <span className="text-[10px] font-mono bg-white/80 px-1.5 py-0.5 rounded border">
                              تشغيلة: {n.batchNumber}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-700 leading-relaxed">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-2.5 bg-slate-50 border-t border-slate-200 text-center">
                  <button
                    onClick={() => {
                      setShowNotifs(false);
                      onTabChange('reports');
                    }}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    عرض تقارير الصلاحيات والجرد بالتفصيل ←
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <nav className="bg-slate-100/80 border-t border-slate-200 overflow-x-auto scrollbar-thin">
        <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 py-1.5">
          {navItems.map((item) => {
            if (item.permission === false) return null;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-lg whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-200/80 hover:text-slate-900'
                }`}
              >
                {item.label}
                {item.badge && (
                  <span className="bg-amber-400 text-slate-950 text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* User Switch Modal */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserIcon className="w-5 h-5 text-emerald-600" />
                تبديل المستخدم الحالي
              </h3>
              <button
                onClick={() => setShowUserModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-500 my-3">
              اختر المستخدم لتسجيل الدخول والعمل بصلاحياته المخصصة:
            </p>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {users.map((u) => {
                const isSelected = currentUser.id === u.id;
                return (
                  <button
                    key={u.id}
                    onClick={() => {
                      onSelectUser(u);
                      setShowUserModal(false);
                    }}
                    className={`w-full p-3 rounded-xl border text-right transition cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-bold text-sm text-slate-900">{u.name}</div>
                      <div className="text-xs text-slate-500">
                        اسم الدخول: <span className="font-mono">{u.username}</span> | PIN: {u.pin}
                      </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                      {u.role === 'admin' && '👑 مدير النظام'}
                      {u.role === 'pharmacist' && '💊 صيدلي مسؤول'}
                      {u.role === 'accountant' && '📊 محاسب عام'}
                      {u.role === 'cashier' && '🛒 كاشير ومبيعات'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowUserModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer transition"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SQLite 3 & Storage Backup Modal */}
      <SqliteBackupModal
        isOpen={showBackupModal}
        onClose={() => setShowBackupModal(false)}
        onDataRestored={onDataRefresh}
      />

      {/* Gemini AI Key & Setup Modal */}
      <GeminiApiKeyModal
        isOpen={showGeminiKeyModal}
        onClose={() => setShowGeminiKeyModal(false)}
        onKeyConfigured={onDataRefresh}
      />
    </header>
  );
};
