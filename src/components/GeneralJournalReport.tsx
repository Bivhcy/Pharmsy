import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Calendar,
  Search,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  Filter,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Tag,
} from 'lucide-react';
import { JournalEntry, Account } from '../types';
import { filterGeneralJournalEntries } from '../utils/accountingLedger';

interface GeneralJournalReportProps {
  journalEntries: JournalEntry[];
  accounts: Account[];
}

export const GeneralJournalReport: React.FC<GeneralJournalReportProps> = ({
  journalEntries,
  accounts,
}) => {
  // Period filter
  const [periodType, setPeriodType] = useState<
    'all' | 'today' | 'this_month' | 'specific_day' | 'specific_month' | 'custom'
  >('this_month');

  const todayStr = new Date().toISOString().slice(0, 10);
  const currentMonthStr = todayStr.slice(0, 7);

  const [startDate, setStartDate] = useState<string>(`${currentMonthStr}-01`);
  const [endDate, setEndDate] = useState<string>(todayStr);
  const [specificDay, setSpecificDay] = useState<string>(todayStr);
  const [specificMonth, setSpecificMonth] = useState<string>(currentMonthStr);

  // Type filter
  const [referenceType, setReferenceType] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // View mode: 'cards' or 'table'
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Quick preset buttons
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
      const first = curr.getDate() - curr.getDay();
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

  // Filter journal entries
  const {
    filteredEntries,
    totalDebit,
    totalCredit,
    isBalanced,
    effectiveStartDate,
    effectiveEndDate,
  } = useMemo(() => {
    return filterGeneralJournalEntries(journalEntries, {
      periodType,
      startDate:
        periodType === 'custom'
          ? startDate
          : periodType === 'specific_day'
          ? specificDay
          : periodType === 'specific_month'
          ? specificMonth
          : undefined,
      endDate: periodType === 'custom' ? endDate : undefined,
      referenceType,
      searchQuery,
    });
  }, [
    journalEntries,
    periodType,
    startDate,
    endDate,
    specificDay,
    specificMonth,
    referenceType,
    searchQuery,
  ]);

  const getSourceBadge = (type?: string) => {
    switch (type) {
      case 'sales':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
            فاتورة مبيعات
          </span>
        );
      case 'purchase':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-200">
            فاتورة مشتريات
          </span>
        );
      case 'receipt':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-100 text-teal-800 border border-teal-200">
            سند قبض
          </span>
        );
      case 'payment':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            سند صرف
          </span>
        );
      case 'manual':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-300">
            قيد يومية يدوي / افتتاحي
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
            قيد عام
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Print-Only Header */}
      <div className="hidden print:block mb-6 pb-4 border-b-2 border-slate-800 text-center">
        <div className="flex items-center justify-between">
          <div className="text-right">
            <h1 className="text-xl font-black text-slate-900">صيدلية الشفاء النموذجية</h1>
            <p className="text-xs text-slate-600">الإدارة المالية - دفتر اليومية العامة (General Journal)</p>
          </div>
          <div className="text-left text-xs text-slate-500 font-mono">
            <p>تاريخ الطباعة: {new Date().toLocaleDateString('ar-SA')}</p>
            <p>الوقت: {new Date().toLocaleTimeString('ar-SA')}</p>
          </div>
        </div>
        <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs">
          <div>
            <strong>الفترة المشمولة:</strong>{' '}
            {effectiveStartDate || 'بداية السجل'} إلى {effectiveEndDate || 'تاريخه'}
          </div>
          <div>
            <strong>عدد القيود:</strong> {filteredEntries.length} قيد
          </div>
          <div>
            <strong>إجمالي اليومية:</strong>{' '}
            {totalDebit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
          </div>
          <div>
            <strong>حالة الاتزان:</strong> {isBalanced ? 'متزن ومطابق ✓' : 'غير متزن!'}
          </div>
        </div>
      </div>

      {/* Header & Filter Controls (Screen Only) */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 print:hidden space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-black text-slate-900">
                تقرير دفتر اليومية العامة (دفتر القيود المحاسبية اليومية)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                سجل إلكتروني متكامل يعرض كافة القيود المحاسبية (من حـ/ مدين إلى حـ/ دائن) للفواتير النقدية والآجلة وسندات القبض والصرف.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
              <button
                onClick={() => setViewMode('cards')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                  viewMode === 'cards' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                عرض بطاقات القيود
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition cursor-pointer ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                }`}
              >
                عرض السجل كجدول
              </button>
            </div>

            <button
              onClick={handlePrint}
              className="flex items-center gap-2 bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة دفتر اليومية</span>
            </button>
          </div>
        </div>

        {/* Quick Period Presets */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-sky-600" />
            فترة اليومية العامة:
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'today', label: 'اليوم' },
              { id: 'yesterday', label: 'أمس' },
              { id: 'this_week', label: 'هذا الأسبوع' },
              { id: 'this_month', label: 'الشهر الحالي' },
              { id: 'last_month', label: 'الشهر السابق' },
              { id: 'year', label: 'السنة الحالية' },
              { id: 'all', label: 'كامل السجل' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => handleSetPreset(b.id as any)}
                className={`px-2.5 py-1 text-xs rounded-lg font-semibold transition cursor-pointer border ${
                  periodType === b.id
                    ? 'bg-sky-700 text-white border-sky-700 shadow-2xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Filter Inputs Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع التحديد الزمني:</label>
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as any)}
              className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-semibold text-slate-800"
            >
              <option value="this_month">الشهر الحالي</option>
              <option value="today">اليوم</option>
              <option value="specific_day">يوم محدد</option>
              <option value="specific_month">شهر محدد</option>
              <option value="custom">من تاريخ إلى تاريخ</option>
              <option value="all">كامل الحركات</option>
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

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">نوع مصدر القيد:</label>
            <select
              value={referenceType}
              onChange={(e) => setReferenceType(e.target.value)}
              className="w-full bg-white border border-slate-300 rounded-lg p-1.5 font-semibold text-slate-800"
            >
              <option value="all">جميع أنواع القيود (مبيعات، مشتريات، سندات)</option>
              <option value="sales">قيود فواتير المبيعات (Sales)</option>
              <option value="purchase">قيود فواتير المشتريات (Purchases)</option>
              <option value="receipt">قيود سندات القبض (Receipts)</option>
              <option value="payment">قيود سندات الصرف (Payments)</option>
              <option value="manual">القيود الافتتاحية واليدوية (Manual)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">بحث في القيود:</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5" />
              <input
                type="text"
                placeholder="رقم القيد، البيان، أو اسم الحساب..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg pr-8 pl-2 py-1.5 text-xs focus:outline-sky-600"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top Stat Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Entries Count */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-slate-500 mb-1">عدد القيود المحاسبية</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-slate-900">
              {filteredEntries.length}
            </span>
            <span className="text-xs text-slate-500">قيد مسجل</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            الفترة: {effectiveStartDate || 'البداية'} حتى {effectiveEndDate || 'اليوم'}
          </p>
        </div>

        {/* Card 2: Total Debit */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-emerald-800 mb-1">إجمالي حركة المدين (من حـ/)</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-emerald-700">
              {totalDebit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-slate-500">ريال</span>
          </div>
          <span className="inline-block text-[10px] text-emerald-600 font-semibold mt-2">
            مجموع كافة الأطراف المدينة
          </span>
        </div>

        {/* Card 3: Total Credit */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-xs">
          <div className="text-xs font-bold text-rose-800 mb-1">إجمالي حركة الدائن (إلى حـ/)</div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-rose-700">
              {totalCredit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
            </span>
            <span className="text-xs text-slate-500">ريال</span>
          </div>
          <span className="inline-block text-[10px] text-rose-600 font-semibold mt-2">
            مجموع كافة الأطراف الدائنة
          </span>
        </div>

        {/* Card 4: Balanced Status Indicator */}
        <div
          className={`rounded-2xl p-5 border shadow-xs ${
            isBalanced
              ? 'bg-gradient-to-br from-emerald-50 to-white border-emerald-300'
              : 'bg-gradient-to-br from-rose-50 to-white border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-bold text-slate-700">اتزان دفتر اليومية</span>
            {isBalanced ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black ${
                isBalanced ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
              }`}
            >
              {isBalanced ? 'اليومية متزنة تماماً (دائن = مدين) ✓' : 'تنبيه: فرق غير متزن!'}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 mt-2">
            {isBalanced
              ? 'كافة القيود مطبقة لقاعدة القيد المزدوج المحاسبي'
              : `فارق التوازن: ${(totalDebit - totalCredit).toFixed(2)} ريال`}
          </p>
        </div>
      </div>

      {/* Main Journal Entries Content */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-slate-200 shadow-xs">
          <BookOpen className="w-10 h-10 mx-auto text-slate-300 mb-3" />
          <h3 className="text-sm font-black text-slate-800">لا توجد قيود مسجلة خلال الفترة أو البحث المختار</h3>
          <p className="text-xs text-slate-500 mt-1">
            جرب اختيار &quot;كامل السجل&quot; أو التحقق من نوع مصدر القيد المطلوب.
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        /* View 1: Journal Cards (Traditional Ledger Slips) */
        <div className="space-y-4">
          {filteredEntries.map((je, entryIdx) => {
            const entryDebitTotal = je.lines.reduce((s, l) => s + l.debit, 0);
            const entryCreditTotal = je.lines.reduce((s, l) => s + l.credit, 0);
            const entryBalanced = Math.abs(entryDebitTotal - entryCreditTotal) < 0.01;

            return (
              <div
                key={je.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:break-inside-avoid"
              >
                {/* Journal Entry Header */}
                <div className="bg-slate-50/90 px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-slate-200 text-slate-800 font-mono font-bold flex items-center justify-center text-xs">
                      {entryIdx + 1}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-sm text-slate-900">
                          {je.entryNumber}
                        </span>
                        {getSourceBadge(je.referenceType)}
                        <span className="text-slate-400">|</span>
                        <span className="font-mono font-semibold text-slate-600">{je.date}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-[11px] text-slate-500">
                      المستخدم: <strong className="text-slate-700">{je.userId || 'النظام'}</strong>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        entryBalanced
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {entryBalanced ? 'قيد متزن ✓' : 'قيد غير متزن!'}
                    </span>
                  </div>
                </div>

                {/* General Description */}
                <div className="px-5 py-2.5 bg-slate-50/30 text-xs text-slate-800 font-medium border-b border-slate-100 flex items-center gap-2">
                  <span className="text-slate-400 font-bold text-[11px]">البيان العام:</span>
                  <span>{je.description}</span>
                </div>

                {/* Journal Lines Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100/60 text-slate-600 font-bold text-[11px] border-b border-slate-200">
                        <th className="py-2.5 px-4 w-24">طرف القيد</th>
                        <th className="py-2.5 px-3 w-28 font-mono">رقم الحساب</th>
                        <th className="py-2.5 px-4 min-w-[200px]">اسم الحساب</th>
                        <th className="py-2.5 px-3 min-w-[220px]">الشرح والبيان الفرعي</th>
                        <th className="py-2.5 px-4 w-32 text-left bg-emerald-50/40 text-emerald-900 font-bold">
                          مدين (+)
                        </th>
                        <th className="py-2.5 px-4 w-32 text-left bg-rose-50/40 text-rose-900 font-bold">
                          دائن (-)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {je.lines.map((line, lineIndex) => {
                        const isDebitLine = line.debit > 0;
                        return (
                          <tr
                            key={lineIndex}
                            className={`hover:bg-slate-50/60 transition-colors ${
                              isDebitLine ? 'bg-emerald-50/5' : 'bg-rose-50/5'
                            }`}
                          >
                            <td className="py-2.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                  isDebitLine
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800 mr-2'
                                }`}
                              >
                                {isDebitLine ? 'من حـ/' : 'إلى حـ/'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 text-xs">
                              {line.accountCode}
                            </td>
                            <td className="py-2.5 px-4 font-bold text-slate-900 text-xs">
                              <span className={isDebitLine ? 'mr-0' : 'mr-2'}>{line.accountName}</span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 text-[11px] leading-relaxed">
                              {line.note || je.description}
                            </td>
                            <td className="py-2.5 px-4 text-left font-mono font-bold text-emerald-800 bg-emerald-50/20 text-xs">
                              {line.debit > 0
                                ? line.debit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                                : '—'}
                            </td>
                            <td className="py-2.5 px-4 text-left font-mono font-bold text-rose-800 bg-rose-50/20 text-xs">
                              {line.credit > 0
                                ? line.credit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                                : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-100/80 font-bold border-t border-slate-200 text-xs text-slate-800">
                        <td colSpan={4} className="py-2.5 px-4 text-left font-black">
                          إجمالي طرفي القيد:
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono font-black text-emerald-800 bg-emerald-100/50">
                          {entryDebitTotal.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-4 text-left font-mono font-black text-rose-800 bg-rose-100/50">
                          {entryCreditTotal.toLocaleString('ar-SA', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* View 2: Unified Flat Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="py-3 px-3 w-24">التاريخ</th>
                  <th className="py-3 px-3 w-28">رقم القيد</th>
                  <th className="py-3 px-3 w-28">المصدر</th>
                  <th className="py-3 px-3 w-16 text-center">الطرف</th>
                  <th className="py-3 px-3 w-28 font-mono">رقم الحساب</th>
                  <th className="py-3 px-4 min-w-[180px]">اسم الحساب</th>
                  <th className="py-3 px-4 min-w-[220px]">البيان / الشرح</th>
                  <th className="py-3 px-3 w-28 text-left bg-emerald-50 text-emerald-900 font-bold">
                    مدين (+)
                  </th>
                  <th className="py-3 px-3 w-28 text-left bg-rose-50 text-rose-900 font-bold">
                    دائن (-)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.flatMap((je) =>
                  je.lines.map((line, lIdx) => {
                    const isDebit = line.debit > 0;
                    return (
                      <tr key={`${je.id}-${lIdx}`} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                          {je.date}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {je.entryNumber}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {getSourceBadge(je.referenceType)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isDebit ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isDebit ? 'مدين' : 'دائن'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                          {line.accountCode}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">
                          {line.accountName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 text-[11px] leading-relaxed">
                          {line.note || je.description}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-semibold text-emerald-700 bg-emerald-50/30">
                          {line.debit > 0
                            ? line.debit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-semibold text-rose-700 bg-rose-50/30">
                          {line.credit > 0
                            ? line.credit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })
                            : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Global Bottom Summary */}
      <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-black text-slate-100">إجمالي دفتر اليومية العامة للفترة</h4>
          <p className="text-xs text-slate-400 mt-0.5">
            إجمالي {filteredEntries.length} قيد محاسبي مسجل ضمن الفترة المحددة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <div className="text-left font-mono">
            <span className="block text-[10px] text-emerald-400 font-bold">إجمالي المدين:</span>
            <span className="text-lg font-black text-emerald-300">
              {totalDebit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
            </span>
          </div>

          <div className="text-left font-mono">
            <span className="block text-[10px] text-rose-400 font-bold">إجمالي الدائن:</span>
            <span className="text-lg font-black text-rose-300">
              {totalCredit.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
            </span>
          </div>

          <div className="border-r border-slate-700 pr-6">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black ${
                isBalanced
                  ? 'bg-emerald-500 text-slate-950 font-black'
                  : 'bg-rose-500 text-white'
              }`}
            >
              {isBalanced ? 'دفتر اليومية متزن 100% ✓' : 'اليومية غير متزنة!'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
