import React, { useState, useMemo } from 'react';
import {
  FileText,
  Calendar,
  Search,
  Printer,
  ArrowDownLeft,
  ArrowUpRight,
  Filter,
  CheckCircle2,
  DollarSign,
  Layers,
  ChevronDown,
  Info,
  Building2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Account, JournalEntry } from '../types';
import {
  StatementFilter,
  generateAccountStatement,
  StatementRow,
} from '../utils/accountingLedger';

interface AccountStatementReportProps {
  accounts: Account[];
  journalEntries: JournalEntry[];
  initialAccountId?: string;
}

export const AccountStatementReport: React.FC<AccountStatementReportProps> = ({
  accounts,
  journalEntries,
  initialAccountId,
}) => {
  // Filter strictly to Level 4 accounts
  const level4Accounts = useMemo(() => {
    return accounts
      .filter((a) => a.level === 4)
      .sort((a, b) => a.code.localeCompare(b.code));
  }, [accounts]);

  // Selected account: default to initialAccountId or first level 4 account
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    if (initialAccountId && level4Accounts.some((a) => a.id === initialAccountId)) {
      return initialAccountId;
    }
    // Default to first customer or cash drawer or first level 4
    const preferred =
      level4Accounts.find((a) => a.code === '1210001') ||
      level4Accounts.find((a) => a.code === '1220001') ||
      level4Accounts[0];
    return preferred ? preferred.id : '';
  });

  const [accountSearch, setAccountSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Date Filter State
  const [periodType, setPeriodType] = useState<
    'all' | 'today' | 'this_month' | 'specific_day' | 'specific_month' | 'custom'
  >('this_month');

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [startDate, setStartDate] = useState<string>(`${currentMonthStr}-01`);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [specificDay, setSpecificDay] = useState<string>(todayStr);
  const [specificMonth, setSpecificMonth] = useState<string>(currentMonthStr);

  // Filtered accounts list for the selector modal / dropdown
  const filteredLevel4Accounts = useMemo(() => {
    let list = level4Accounts;
    if (selectedCategory !== 'all') {
      list = list.filter((a) => a.type === selectedCategory);
    }
    if (accountSearch.trim()) {
      const q = accountSearch.trim().toLowerCase();
      list = list.filter(
        (a) => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q)
      );
    }
    return list;
  }, [level4Accounts, selectedCategory, accountSearch]);

  const selectedAccount = useMemo(() => {
    return accounts.find((a) => a.id === selectedAccountId) || level4Accounts[0];
  }, [accounts, selectedAccountId, level4Accounts]);

  // Build filter object
  const statementFilter: StatementFilter = useMemo(() => {
    if (periodType === 'today') {
      return { periodType: 'today' };
    }
    if (periodType === 'this_month') {
      return { periodType: 'this_month' };
    }
    if (periodType === 'specific_day') {
      return { periodType: 'specific_day', startDate: specificDay };
    }
    if (periodType === 'specific_month') {
      return { periodType: 'specific_month', startDate: specificMonth };
    }
    if (periodType === 'custom') {
      return { periodType: 'custom', startDate, endDate };
    }
    return { periodType: 'all' };
  }, [periodType, startDate, endDate, specificDay, specificMonth]);

  // Generate Statement
  const statementResult = useMemo(() => {
    if (!selectedAccount) return null;
    return generateAccountStatement(selectedAccount, journalEntries, statementFilter);
  }, [selectedAccount, journalEntries, statementFilter]);

  // Quick period presets
  const handleSetPreset = (
    preset: 'all' | 'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_month' | 'year'
  ) => {
    const now = new Date();
    const nowStr = now.toISOString().slice(0, 10);

    if (preset === 'all') {
      setPeriodType('all');
    } else if (preset === 'today') {
      setPeriodType('today');
      setSpecificDay(nowStr);
    } else if (preset === 'yesterday') {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yStr = y.toISOString().slice(0, 10);
      setPeriodType('specific_day');
      setSpecificDay(yStr);
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (preset === 'this_week') {
      const curr = new Date();
      const first = curr.getDate() - curr.getDay(); // Sunday
      const firstDay = new Date(curr.setDate(first)).toISOString().slice(0, 10);
      setPeriodType('custom');
      setStartDate(firstDay);
      setEndDate(nowStr);
    } else if (preset === 'this_month') {
      setPeriodType('this_month');
      setSpecificMonth(currentMonthStr);
    } else if (preset === 'last_month') {
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevMonthStr = prev.toISOString().slice(0, 7);
      setPeriodType('specific_month');
      setSpecificMonth(prevMonthStr);
    } else if (preset === 'year') {
      setPeriodType('custom');
      setStartDate(`${now.getFullYear()}-01-01`);
      setEndDate(nowStr);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getReferenceBadge = (type?: string) => {
    switch (type) {
      case 'sales':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            فاتورة مبيعات
          </span>
        );
      case 'purchase':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-sky-100 text-sky-800 border border-sky-200">
            فاتورة مشتريات
          </span>
        );
      case 'receipt':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-100 text-teal-800 border border-teal-200">
            سند قبض
          </span>
        );
      case 'payment':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
            سند صرف
          </span>
        );
      case 'manual':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
            قيد يومية
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600">
            حركة مالية
          </span>
        );
    }
  };

  if (!selectedAccount) {
    return (
      <div className="bg-white rounded-2xl p-8 text-center border border-slate-200 shadow-xs">
        <p className="text-slate-500 font-bold">لا توجد حسابات من الدرجة الرابعة مسجلة في شجرة الحسابات.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Print-Only Header */}
      <div className="hidden print:block mb-6 pb-4 border-b-2 border-slate-800 text-center">
        <div className="flex items-center justify-between">
          <div className="text-right">
            <h1 className="text-xl font-black text-slate-900">صيدلية الشفاء النموذجية</h1>
            <p className="text-xs text-slate-600">القسم المالي والمحاسبي - كشف حساب تفصيلي</p>
          </div>
          <div className="text-left text-xs text-slate-500 font-mono">
            <p>تاريخ الاستخراج: {new Date().toLocaleDateString('ar-SA')}</p>
            <p>الوقت: {new Date().toLocaleTimeString('ar-SA')}</p>
          </div>
        </div>
        <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
          <div>
            <strong>اسم الحساب:</strong> {selectedAccount.name} ({selectedAccount.code})
          </div>
          <div>
            <strong>طبيعة الحساب:</strong> {selectedAccount.nature === 'debit' ? 'مدين' : 'دائن'}
          </div>
          <div>
            <strong>الفترة المحددة:</strong>{' '}
            {statementResult?.effectiveStartDate || 'البداية'} إلى{' '}
            {statementResult?.effectiveEndDate || 'تاريخه'}
          </div>
        </div>
      </div>

      {/* Control Panel (Screen Only) */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 print:hidden space-y-5">
        {/* Title and Print button */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                <FileText className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  كشف حساب تفصيلي لحركة الحساب (حسابات الدرجة الرابعة فقط)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  استعراض تفصيلي لدفتر الأستاذ المساعد للحسابات التحليلية (عملاء، موردين، صناديق، ومخازن) مع الرصيد السابق التراكمي.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة كشف الحساب الرسمي</span>
            </button>
          </div>
        </div>

        {/* Account Selector (Restricted to Level 4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end bg-slate-50/70 p-4 rounded-xl border border-slate-200/80">
          <div className="lg:col-span-6 space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              اختر حساب الدرجة الرابعة (المستوى 4 - حساب تحليلي):
            </label>
            <div className="relative">
              <select
                value={selectedAccountId}
                onChange={(e) => setSelectedAccountId(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-emerald-600 cursor-pointer shadow-2xs"
              >
                {level4Accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.code} - {acc.name} ({acc.type === 'asset' ? 'أصول' : acc.type === 'liability' ? 'خصوم' : acc.type === 'revenue' ? 'إيرادات' : acc.type === 'expense' ? 'مصروفات' : 'حقوق ملكية'}) - {acc.nature === 'debit' ? 'طبيعته مدين' : 'طبيعته دائن'}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">بحث سريع في الحسابات:</label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
              <input
                type="text"
                placeholder="ابحث برقم أو اسم الحساب..."
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
                className="w-full bg-white pr-9 pl-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-emerald-600 shadow-2xs"
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">تصفية نوع الحساب:</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-emerald-600 cursor-pointer shadow-2xs"
            >
              <option value="all">كافة أنواع الحسابات</option>
              <option value="asset">الأصول (عملاء، صناديق، بنوك، مخزون)</option>
              <option value="liability">الخصوم (موردين، التزامات)</option>
              <option value="revenue">الإيرادات (مبيعات، أرباح)</option>
              <option value="expense">المصروفات (تكلفة مبيعات، تشغيلية)</option>
            </select>
          </div>
        </div>

        {/* Quick Filter Badges if searching */}
        {accountSearch.trim() && (
          <div className="flex flex-wrap gap-1.5 p-2 bg-emerald-50/50 rounded-lg border border-emerald-100 max-h-32 overflow-y-auto">
            <span className="text-[11px] font-bold text-emerald-800 self-center ml-2">نتائج البحث:</span>
            {filteredLevel4Accounts.slice(0, 10).map((acc) => (
              <button
                key={acc.id}
                onClick={() => {
                  setSelectedAccountId(acc.id);
                  setAccountSearch('');
                }}
                className={`text-[11px] px-2.5 py-1 rounded-md font-mono transition cursor-pointer border ${
                  selectedAccountId === acc.id
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                }`}
              >
                {acc.code} - {acc.name}
              </button>
            ))}
          </div>
        )}

        {/* Period Selection Controls */}
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              تحديد الفترة الزمنية لكشف الحساب:
            </span>

            {/* Quick buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'today', label: 'اليوم' },
                { id: 'yesterday', label: 'أمس' },
                { id: 'this_week', label: 'هذا الأسبوع' },
                { id: 'this_month', label: 'الشهر الحالي' },
                { id: 'last_month', label: 'الشهر السابق' },
                { id: 'year', label: 'من أول السنة' },
                { id: 'all', label: 'جميع الحركات (كامل الفترة)' },
              ].map((b) => (
                <button
                  key={b.id}
                  onClick={() => handleSetPreset(b.id as any)}
                  className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition cursor-pointer border ${
                    periodType === b.id
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {/* Date Picker Form Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200/70 text-xs">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع التحديد:</label>
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value as any)}
                className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-semibold text-slate-800"
              >
                <option value="this_month">الشهر الحالي</option>
                <option value="today">خلال اليوم</option>
                <option value="specific_day">خلال يوم محدد</option>
                <option value="specific_month">خلال شهر محدد</option>
                <option value="custom">من تاريخ إلى تاريخ (فترة مخصصة)</option>
                <option value="all">جميع الحركات دون تحديد فترة</option>
              </select>
            </div>

            {periodType === 'custom' && (
              <>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">من تاريخ:</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-mono text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">إلى تاريخ:</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-mono text-slate-800"
                  />
                </div>
              </>
            )}

            {periodType === 'specific_day' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">اليوم المختار:</label>
                <input
                  type="date"
                  value={specificDay}
                  onChange={(e) => setSpecificDay(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-mono text-slate-800"
                />
              </div>
            )}

            {periodType === 'specific_month' && (
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">الشهر المختار:</label>
                <input
                  type="month"
                  value={specificMonth}
                  onChange={(e) => setSpecificMonth(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-mono text-slate-800"
                />
              </div>
            )}

            <div className="flex items-end">
              <span className="text-[11px] text-slate-500 leading-tight">
                {statementResult?.effectiveStartDate ? (
                  <>
                    سيتم احتساب <strong>الرصيد السابق المنقول</strong> لما قبل تاريخ{' '}
                    <span className="font-mono font-bold text-slate-800">
                      {statementResult.effectiveStartDate}
                    </span>
                  </>
                ) : (
                  'يتم عرض كامل الحركات المسجلة من تاريخ تأسيس الحساب'
                )}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Account Identity & Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Account Info */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-500">حساب المستوى 4</span>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 text-slate-700">
              {selectedAccount.code}
            </span>
          </div>
          <h3 className="text-base font-black text-slate-900 truncate" title={selectedAccount.name}>
            {selectedAccount.name}
          </h3>
          <div className="flex items-center gap-2 mt-2 text-xs">
            <span
              className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                selectedAccount.nature === 'debit'
                  ? 'bg-sky-100 text-sky-800'
                  : 'bg-indigo-100 text-indigo-800'
              }`}
            >
              طبيعته: {selectedAccount.nature === 'debit' ? 'مدين (طبيعي)' : 'دائن (طبيعي)'}
            </span>
            <span className="text-slate-400 text-[11px]">درجة 4 تحليلية</span>
          </div>
        </div>

        {/* Card 2: Opening / Prior Balance */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-slate-500">الرصيد السابق المنقول</span>
            <RotateCcw className="w-4 h-4 text-slate-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-slate-800">
              {statementResult ? statementResult.openingBalance.toLocaleString('ar-SA', { minimumFractionDigits: 2 }) : '0.00'}
            </span>
            <span className="text-xs text-slate-500">ريال</span>
          </div>
          <div className="mt-2 text-xs">
            <span
              className={`inline-block font-bold text-[11px] px-2 py-0.5 rounded ${
                statementResult?.openingNature === 'debit'
                  ? 'bg-sky-50 text-sky-700 border border-sky-200'
                  : 'bg-purple-50 text-purple-700 border border-purple-200'
              }`}
            >
              {statementResult?.openingNature === 'debit' ? 'رصيد سابق مدين' : 'رصيد سابق دائن'}
            </span>
            <span className="text-[10px] text-slate-400 mr-2">
              (ما قبل {statementResult?.effectiveStartDate || 'البداية'})
            </span>
          </div>
        </div>

        {/* Card 3: Period Movement */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-500 mb-2">حركة الفترة المختارة</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-emerald-50/70 p-2 rounded-xl border border-emerald-100">
              <span className="block text-[10px] font-bold text-emerald-800">إجمالي المدين (+)</span>
              <span className="font-mono font-black text-emerald-700 text-sm">
                {statementResult?.totalPeriodDebit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <div className="bg-rose-50/70 p-2 rounded-xl border border-rose-100">
              <span className="block text-[10px] font-bold text-rose-800">إجمالي الدائن (-)</span>
              <span className="font-mono font-black text-rose-700 text-sm">
                {statementResult?.totalPeriodCredit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>
          <div className="text-[10px] text-slate-400 mt-2">
            عدد الحركات المسجلة بالفترة: {statementResult?.rows.filter((r) => !r.isOpeningBalance).length || 0}
          </div>
        </div>

        {/* Card 4: Final Closing Balance (The prominent requirement) */}
        <div
          className={`rounded-2xl p-5 border shadow-xs ${
            statementResult?.closingNature === 'debit'
              ? 'bg-gradient-to-br from-sky-50 to-white border-sky-300'
              : 'bg-gradient-to-br from-emerald-50 to-white border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-slate-700">الرصيد الختامي الحالي</span>
            <Sparkles className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span
              className={`text-2xl font-black font-mono ${
                statementResult?.closingNature === 'debit' ? 'text-sky-900' : 'text-emerald-900'
              }`}
            >
              {statementResult
                ? statementResult.closingBalance.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                : '0.00'}
            </span>
            <span className="text-xs font-bold text-slate-600">ريال سعودي</span>
          </div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1 text-xs font-black px-2.5 py-1 rounded-lg ${
                statementResult?.closingNature === 'debit'
                  ? 'bg-sky-600 text-white'
                  : 'bg-emerald-700 text-white'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                رصيد {statementResult?.closingNature === 'debit' ? 'مـديـن' : 'دائـن'}
              </span>
              <span className="text-[10px] font-normal opacity-90">
                ({selectedAccount.type === 'asset'
                  ? statementResult?.closingNature === 'debit'
                    ? 'مستحق على العميل / رصيد متوفر'
                    : 'دائن لصالح العميل'
                  : selectedAccount.type === 'liability'
                  ? statementResult?.closingNature === 'credit'
                    ? 'مستحق للمورد / التزام قائم'
                    : 'مدين على المورد'
                  : statementResult?.closingNature === 'debit'
                  ? 'رصيد مدين'
                  : 'رصيد دائن'})
              </span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Statement Table */}
      <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
        {/* Table Title Bar */}
        <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <h4 className="text-sm font-black text-slate-900">
              جدول حركة الحساب التفصيلية - {selectedAccount.name} ({selectedAccount.code})
            </h4>
            <span className="text-xs text-slate-400">
              [الفترة: {statementResult?.effectiveStartDate || 'بداية التعامل'} وحتى{' '}
              {statementResult?.effectiveEndDate || 'اليوم'}]
            </span>
          </div>

          <span className="text-xs font-semibold text-slate-500">
            إجمالي الأسطر: {statementResult?.rows.length || 0}
          </span>
        </div>

        {/* The Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/90 text-slate-700 font-bold border-b border-slate-200">
                <th className="py-3 px-3 w-12 text-center">#</th>
                <th className="py-3 px-3 w-24">التاريخ</th>
                <th className="py-3 px-3 w-32">رقم القيد / المستند</th>
                <th className="py-3 px-3 w-28">نوع الحركة</th>
                <th className="py-3 px-4 min-w-[220px]">البيان والشرح التفصيلي</th>
                <th className="py-3 px-3 w-40">الحساب المقابل</th>
                <th className="py-3 px-3 w-28 text-left bg-emerald-50/50 text-emerald-900 font-bold">
                  مدين (+)
                </th>
                <th className="py-3 px-3 w-28 text-left bg-rose-50/50 text-rose-900 font-bold">
                  دائن (-)
                </th>
                <th className="py-3 px-3 w-36 text-left bg-slate-200/60 font-black text-slate-900">
                  الرصيد التراكمي
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {statementResult && statementResult.rows.length > 0 ? (
                statementResult.rows.map((row, idx) => {
                  if (row.isOpeningBalance) {
                    return (
                      <tr
                        key={row.id}
                        className="bg-amber-50/60 font-bold border-b-2 border-amber-200 text-amber-950"
                      >
                        <td className="py-3 px-3 text-center text-amber-700 font-mono">0</td>
                        <td className="py-3 px-3 font-mono text-[11px] text-amber-800">{row.date}</td>
                        <td className="py-3 px-3 font-mono text-[11px] text-amber-700">{row.entryNumber}</td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-200/70 text-amber-900 border border-amber-300">
                            رصيد سابق منقول
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-amber-900">{row.description}</td>
                        <td className="py-3 px-3 text-[11px] text-amber-700">{row.contraAccountName}</td>
                        <td className="py-3 px-3 text-left font-mono bg-emerald-50/30">
                          {row.debit > 0
                            ? row.debit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-left font-mono bg-rose-50/30">
                          {row.credit > 0
                            ? row.credit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-left font-mono font-black bg-amber-100/50 text-amber-950">
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded ${
                                row.runningNature === 'debit'
                                  ? 'bg-sky-200 text-sky-900 font-bold'
                                  : 'bg-purple-200 text-purple-900 font-bold'
                              }`}
                            >
                              {row.runningNature === 'debit' ? 'مدين' : 'دائن'}
                            </span>
                            <span>
                              {row.runningBalance.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                        {idx + (statementResult.rows[0]?.isOpeningBalance ? 0 : 1)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {row.entryNumber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {getReferenceBadge(row.referenceType)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-800 leading-relaxed font-medium">
                        {row.description}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px] truncate max-w-[160px]" title={row.contraAccountName}>
                        {row.contraAccountName}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-semibold text-emerald-700 bg-emerald-50/20">
                        {row.debit > 0
                          ? row.debit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-semibold text-rose-700 bg-rose-50/20">
                        {row.credit > 0
                          ? row.credit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-bold text-slate-900 bg-slate-50">
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                              row.runningNature === 'debit'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}
                          >
                            {row.runningNature === 'debit' ? 'مدين' : 'دائن'}
                          </span>
                          <span>
                            {row.runningBalance.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <Info className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-bold text-sm text-slate-600">لا توجد حركات مالية مسجلة لهذا الحساب خلال الفترة المختارة.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      يمكنك توسيع نطاق الفترة الزمنية أو اختيار &quot;جميع الحركات&quot; لعرض الحركات القديمة.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>

            {/* Table Footer: Totals and final balance */}
            {statementResult && (
              <tfoot>
                {/* Period Movement Subtotal */}
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-800">
                  <td colSpan={6} className="py-3 px-4 text-left font-black text-xs">
                    مجموع حركة الفترة المختارة فقط:
                  </td>
                  <td className="py-3 px-3 text-left font-mono font-black text-emerald-800 bg-emerald-100/60">
                    {statementResult.totalPeriodDebit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-left font-mono font-black text-rose-800 bg-rose-100/60">
                    {statementResult.totalPeriodCredit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-3 px-3 text-left font-mono font-bold text-xs bg-slate-200">
                    صافي الحركة:{' '}
                    {statementResult.netPeriodMovement.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                  </td>
                </tr>

                {/* Final Closing Balance Row */}
                <tr className="bg-slate-900 text-white font-black text-sm border-t border-slate-800">
                  <td colSpan={6} className="py-4 px-4 text-left">
                    <div className="flex items-center justify-end gap-3">
                      <span className="text-emerald-400 text-xs font-normal">
                        (الرصيد السابق + حركة المدين - حركة الدائن)
                      </span>
                      <span>الرصـيد الخـتامي النهائي للحـساب:</span>
                    </div>
                  </td>
                  <td colSpan={3} className="py-4 px-4 text-left font-mono">
                    <div className="flex items-center justify-end gap-3">
                      <span
                        className={`text-xs px-3 py-1 rounded-full font-bold uppercase tracking-wider ${
                          statementResult.closingNature === 'debit'
                            ? 'bg-sky-500 text-white'
                            : 'bg-emerald-500 text-slate-950 font-black'
                        }`}
                      >
                        رصـيد {statementResult.closingNature === 'debit' ? 'مـديـن' : 'دائـن'}
                      </span>
                      <span className="text-xl text-white">
                        {statementResult.closingBalance.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
                      </span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Legal and accounting declaration */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4 print:mt-12 print:border-t-2 print:border-slate-800">
          <div>
            <p className="font-semibold text-slate-700">ملاحظة محاسبية هامة:</p>
            <p className="text-[11px] text-slate-500">
              يعتبر هذا الكشف مستخرجاً رسمياً من السجلات ودفاتر الأستاذ الآلية لصيدلية الشفاء، ويتضمن كافة القيود المتولدة عن فواتير البيع والشراء وسندات القبض والصرف.
            </p>
          </div>

          <div className="hidden print:flex items-center gap-16 text-xs text-slate-700 pt-4">
            <div className="text-center">
              <p className="font-bold">المحاسب المسؤول</p>
              <div className="w-32 border-b border-slate-400 mt-8"></div>
            </div>
            <div className="text-center">
              <p className="font-bold">المدير المالي</p>
              <div className="w-32 border-b border-slate-400 mt-8"></div>
            </div>
            <div className="text-center">
              <p className="font-bold">ختم الصيدلية</p>
              <div className="w-24 h-12 border border-dashed border-slate-400 mt-4 rounded-lg"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
