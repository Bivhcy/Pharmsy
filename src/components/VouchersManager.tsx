import React, { useState } from 'react';
import {
  FileCheck2,
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  Plus,
  Search,
  CheckCircle2,
  Printer,
  Trash2,
  Scale,
  Eye,
  DollarSign,
} from 'lucide-react';
import {
  Voucher,
  JournalEntry,
  JournalLine,
  Account,
  Customer,
  Supplier,
} from '../types';
import { db } from '../db/localDatabase';

interface VouchersManagerProps {
  vouchers: Voucher[];
  journalEntries: JournalEntry[];
  accounts: Account[];
  customers: Customer[];
  suppliers: Supplier[];
  onDataUpdated: () => void;
  canCreate: boolean;
}

export const VouchersManager: React.FC<VouchersManagerProps> = ({
  vouchers,
  journalEntries,
  accounts,
  customers,
  suppliers,
  onDataUpdated,
  canCreate,
}) => {
  const [activeTab, setActiveTab] = useState<'receipt' | 'payment' | 'journal_entries' | 'new_journal'>('receipt');
  const [search, setSearch] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState<Voucher | null>(null);
  const [selectedJournal, setSelectedJournal] = useState<JournalEntry | null>(null);

  // New Voucher Form State
  const [showVoucherModal, setShowVoucherModal] = useState(false);
  const [voucherType, setVoucherType] = useState<'receipt' | 'payment'>('receipt');
  const [treasuryAccountId, setTreasuryAccountId] = useState('acc-1220001'); // الصندوق أو البنك
  const [partyAccountId, setPartyAccountId] = useState(''); // حساب الطرف الآخر (عميل/مورد/مصروف)
  const [voucherAmount, setVoucherAmount] = useState<number>(100);
  const [voucherDate, setVoucherDate] = useState(new Date().toISOString().slice(0, 10));
  const [receivedFromOrPaidTo, setReceivedFromOrPaidTo] = useState('');
  const [voucherDescription, setVoucherDescription] = useState('');

  // Manual Journal Entry Form State
  const [jeDate, setJeDate] = useState(new Date().toISOString().slice(0, 10));
  const [jeDescription, setJeDescription] = useState('');
  const [jeLines, setJeLines] = useState<
    {
      accountId: string;
      debit: number;
      credit: number;
      note: string;
    }[]
  >([
    { accountId: accounts[0]?.id || '', debit: 100, credit: 0, note: '' },
    { accountId: accounts[1]?.id || '', debit: 0, credit: 100, note: '' },
  ]);

  // Analytical (Level 4) Accounts for direct selection
  const analyticalAccounts = accounts.filter((a) => a.level === 4 || !a.isHeader);
  const treasuryAccounts = accounts.filter(
    (a) => a.code.startsWith('122') && !a.isHeader
  );

  // Handle Save Voucher
  const handleSaveVoucher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyAccountId || voucherAmount <= 0) {
      alert('يرجى اختيار الحساب وتحديد مبلغ صحيح للسند.');
      return;
    }

    const treasuryAcc = accounts.find((a) => a.id === treasuryAccountId);
    const partyAcc = accounts.find((a) => a.id === partyAccountId);
    if (!treasuryAcc || !partyAcc) return;

    const voucherNum =
      voucherType === 'receipt'
        ? `RCV-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`
        : `PAY-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const voucherId = `vouch-${Date.now()}`;
    const journalId = `je-${Date.now()}`;

    // 1. Double-Entry Accounting Lines
    // في سند القبض:
    // من حـ/ الصندوق أو البنك (مدين)
    // إلى حـ/ العميل أو الإيراد (دائن)
    // في سند الصرف:
    // من حـ/ المورد أو المصروف (مدين)
    // إلى حـ/ الصندوق أو البنك (دائن)
    const journalLines: JournalLine[] =
      voucherType === 'receipt'
        ? [
            {
              accountId: treasuryAcc.id,
              accountCode: treasuryAcc.code,
              accountName: treasuryAcc.name,
              debit: voucherAmount,
              credit: 0,
              note: `قبض بموجب ${voucherNum}: ${voucherDescription}`,
            },
            {
              accountId: partyAcc.id,
              accountCode: partyAcc.code,
              accountName: partyAcc.name,
              debit: 0,
              credit: voucherAmount,
              note: `سداد من ${receivedFromOrPaidTo || partyAcc.name}`,
            },
          ]
        : [
            {
              accountId: partyAcc.id,
              accountCode: partyAcc.code,
              accountName: partyAcc.name,
              debit: voucherAmount,
              credit: 0,
              note: `صرف لصالح ${receivedFromOrPaidTo || partyAcc.name}`,
            },
            {
              accountId: treasuryAcc.id,
              accountCode: treasuryAcc.code,
              accountName: treasuryAcc.name,
              debit: 0,
              credit: voucherAmount,
              note: `صرف بموجب ${voucherNum}: ${voucherDescription}`,
            },
          ];

    const journalEntry: JournalEntry = {
      id: journalId,
      entryNumber: `JE-${voucherType === 'receipt' ? 'RCV' : 'PAY'}-${Date.now().toString().slice(-4)}`,
      date: voucherDate,
      description: `${voucherType === 'receipt' ? 'سند قبض' : 'سند صرف'} رقم ${voucherNum} - ${receivedFromOrPaidTo || partyAcc.name}`,
      referenceType: voucherType === 'receipt' ? 'receipt' : 'payment',
      referenceId: voucherId,
      lines: journalLines,
      totalDebit: voucherAmount,
      totalCredit: voucherAmount,
      userId: 'user-admin',
      createdAt: new Date().toISOString(),
    };

    db.addJournalEntry(journalEntry);

    // 2. Update Customer / Supplier Balances if applicable
    if (voucherType === 'receipt') {
      const cust = customers.find((c) => c.accountId === partyAcc.id || c.accountId === partyAcc.code);
      if (cust) {
        const curCusts = db.getCustomers();
        const cIdx = curCusts.findIndex((c) => c.id === cust.id);
        if (cIdx !== -1) {
          curCusts[cIdx].currentBalance = Math.max(0, curCusts[cIdx].currentBalance - voucherAmount);
          db.saveCustomers(curCusts);
        }
      }
    } else {
      const sup = suppliers.find((s) => s.accountId === partyAcc.id || s.accountId === partyAcc.code);
      if (sup) {
        const curSups = db.getSuppliers();
        const sIdx = curSups.findIndex((s) => s.id === sup.id);
        if (sIdx !== -1) {
          curSups[sIdx].currentBalance = Math.max(0, curSups[sIdx].currentBalance - voucherAmount);
          db.saveSuppliers(curSups);
        }
      }
    }

    // 3. Save Voucher
    const newVoucher: Voucher = {
      id: voucherId,
      voucherNumber: voucherNum,
      type: voucherType,
      date: voucherDate,
      amount: voucherAmount,
      accountId: partyAcc.id,
      paymentMethod: treasuryAcc.code.includes('1220002') ? 'bank' : 'cash',
      receivedFromOrPaidTo: receivedFromOrPaidTo.trim() || partyAcc.name,
      description: voucherDescription.trim(),
      journalEntryId: journalId,
      createdAt: new Date().toISOString(),
    };

    const currentVouchers = db.getVouchers();
    currentVouchers.unshift(newVoucher);
    db.saveVouchers(currentVouchers);

    onDataUpdated();
    setShowVoucherModal(false);
    setVoucherAmount(100);
    setVoucherDescription('');
    setReceivedFromOrPaidTo('');
    alert(`تم حفظ السند رقم ${voucherNum} وترحيل القيد المحاسبي وتحديث الأرصدة بنجاح!`);
  };

  // Add line to manual journal entry
  const addJeLine = () => {
    setJeLines([
      ...jeLines,
      { accountId: analyticalAccounts[0]?.id || '', debit: 0, credit: 0, note: '' },
    ]);
  };

  const removeJeLine = (idx: number) => {
    if (jeLines.length <= 2) return;
    setJeLines(jeLines.filter((_, i) => i !== idx));
  };

  const updateJeLine = (idx: number, field: string, val: any) => {
    const updated = [...jeLines];
    updated[idx] = { ...updated[idx], [field]: val };
    setJeLines(updated);
  };

  const totalDebit = jeLines.reduce((acc, l) => acc + Number(l.debit || 0), 0);
  const totalCredit = jeLines.reduce((acc, l) => acc + Number(l.credit || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.001 && totalDebit > 0;

  // Handle Save Manual Journal Entry
  const handleSaveJournalEntry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) {
      alert(`القيد غير متوازن! إجمالي المدين (${totalDebit}) يجب أن يساوي إجمالي الدائن (${totalCredit}) تماماً.`);
      return;
    }

    const journalId = `je-${Date.now()}`;
    const entryNum = `JE-MAN-${Date.now().toString().slice(-4)}`;

    const lines: JournalLine[] = jeLines.map((l) => {
      const acc = accounts.find((a) => a.id === l.accountId);
      return {
        accountId: l.accountId,
        accountCode: acc?.code || '',
        accountName: acc?.name || '',
        debit: Number(l.debit || 0),
        credit: Number(l.credit || 0),
        note: l.note || jeDescription,
      };
    });

    const newEntry: JournalEntry = {
      id: journalId,
      entryNumber: entryNum,
      date: jeDate,
      description: jeDescription.trim() || 'قيد تسوية يدوي',
      referenceType: 'manual',
      referenceId: journalId,
      lines: lines,
      totalDebit: totalDebit,
      totalCredit: totalCredit,
      userId: 'user-admin',
      createdAt: new Date().toISOString(),
    };

    db.addJournalEntry(newEntry);
    onDataUpdated();
    alert(`تم حفظ وترحيل القيد المحاسبي رقم ${entryNum} بنجاح!`);
    setActiveTab('journal_entries');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-6 h-6 text-emerald-600" />
              سندات القبض والصرف والقيود المحاسبية
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              إدارة حركة السيولة النقدية والبنكية، تحصيل مستحقات العملاء، سداد التزامات الموردين، وإدخال القيود البسيطة والمركبة.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {canCreate && (
              <>
                <button
                  onClick={() => {
                    setVoucherType('receipt');
                    setPartyAccountId(customers[0]?.accountId || analyticalAccounts[0]?.id || '');
                    setShowVoucherModal(true);
                  }}
                  className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                  + سند قبض جديد
                </button>

                <button
                  onClick={() => {
                    setVoucherType('payment');
                    setPartyAccountId(suppliers[0]?.accountId || analyticalAccounts[0]?.id || '');
                    setShowVoucherModal(true);
                  }}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowUpRight className="w-4 h-4 text-rose-600" />
                  + سند صرف جديد
                </button>

                <button
                  onClick={() => setActiveTab('new_journal')}
                  className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  + إنشاء قيد يومية يدوي
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={() => setActiveTab('receipt')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'receipt' ? 'bg-emerald-700 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ArrowDownLeft className="w-4 h-4" />
            سندات القبض ({vouchers.filter((v) => v.type === 'receipt').length})
          </button>
          <button
            onClick={() => setActiveTab('payment')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'payment' ? 'bg-rose-700 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ArrowUpRight className="w-4 h-4" />
            سندات الصرف ({vouchers.filter((v) => v.type === 'payment').length})
          </button>
          <button
            onClick={() => setActiveTab('journal_entries')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'journal_entries' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            دفتر اليومية العامة والقيود ({journalEntries.length})
          </button>
          <button
            onClick={() => setActiveTab('new_journal')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'new_journal' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Scale className="w-4 h-4" />
            تسجيل قيد يومية يدوي
          </button>
        </div>
      </div>

      {/* Tab 1 & 2: Vouchers List (Receipt or Payment) */}
      {(activeTab === 'receipt' || activeTab === 'payment') && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden text-right">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              <input
                type="text"
                placeholder="ابحث برقم السند أو اسم الطرف أو البيان..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50"
              />
            </div>
            <span className="text-xs text-slate-400">
              عدد السندات:{' '}
              {vouchers.filter((v) => v.type === activeTab).length}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-3">رقم السند</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">{activeTab === 'receipt' ? 'استلمنا من' : 'صرفنا إلى'}</th>
                  <th className="p-3">الحساب المقابل</th>
                  <th className="p-3">طريقة الدفع</th>
                  <th className="p-3">البيان</th>
                  <th className="p-3 font-mono">المبلغ</th>
                  <th className="p-3 text-center">معاينة / طباعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vouchers.filter((v) => v.type === activeTab).length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      لا توجد سندات مسجلة في هذا القسم حالياً
                    </td>
                  </tr>
                ) : (
                  vouchers
                    .filter(
                      (v) =>
                        v.type === activeTab &&
                        (v.voucherNumber.includes(search) ||
                          v.receivedFromOrPaidTo.includes(search) ||
                          v.description.includes(search))
                    )
                    .map((v) => {
                      const acc = accounts.find((a) => a.id === v.accountId || a.code === v.accountId);
                      return (
                        <tr key={v.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">{v.voucherNumber}</td>
                          <td className="p-3 font-mono text-slate-500">{v.date}</td>
                          <td className="p-3 font-bold text-slate-800">{v.receivedFromOrPaidTo}</td>
                          <td className="p-3">
                            <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px] font-medium">
                              {acc ? `${acc.code} - ${acc.name}` : v.accountId}
                            </span>
                          </td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                v.paymentMethod === 'bank'
                                  ? 'bg-blue-100 text-blue-900'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {v.paymentMethod === 'bank' ? 'بنكي' : 'نقدي'}
                            </span>
                          </td>
                          <td className="p-3 text-slate-600 max-w-xs truncate">{v.description || '—'}</td>
                          <td className="p-3 font-mono font-bold text-sm">
                            <span
                              className={
                                v.type === 'receipt' ? 'text-emerald-700' : 'text-rose-700'
                              }
                            >
                              {v.amount.toLocaleString('ar-SA')} ريال
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => setSelectedVoucher(v)}
                              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                              title="معاينة وطباعة السند"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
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

      {/* Tab 3: General Journal Entries Book */}
      {activeTab === 'journal_entries' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden text-right">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              <input
                type="text"
                placeholder="ابحث برقم القيد أو البيان..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50"
              />
            </div>
            <span className="text-xs text-slate-400">إجمالي القيود المرحّلة: {journalEntries.length}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-3">رقم القيد</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">نوع الحركة</th>
                  <th className="p-3">شرح القيد المحاسبي</th>
                  <th className="p-3 font-mono">المدين</th>
                  <th className="p-3 font-mono">الدائن</th>
                  <th className="p-3 text-center">استعراض الأطراف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {journalEntries.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-slate-400">
                      لا توجد قيود يومية مسجلة
                    </td>
                  </tr>
                ) : (
                  journalEntries
                    .filter(
                      (je) =>
                        je.entryNumber.includes(search) ||
                        je.description.includes(search)
                    )
                    .map((je) => (
                      <tr key={je.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-slate-900">{je.entryNumber}</td>
                        <td className="p-3 font-mono text-slate-500">{je.date}</td>
                        <td className="p-3">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              je.referenceType === 'sales'
                                ? 'bg-emerald-100 text-emerald-900'
                                : je.referenceType === 'purchase'
                                ? 'bg-blue-100 text-blue-900'
                                : je.referenceType === 'receipt_voucher'
                                ? 'bg-teal-100 text-teal-900'
                                : je.referenceType === 'payment_voucher'
                                ? 'bg-rose-100 text-rose-900'
                                : 'bg-purple-100 text-purple-900'
                            }`}
                          >
                            {je.referenceType === 'sales'
                              ? 'فاتورة مبيعات'
                              : je.referenceType === 'purchase'
                              ? 'فاتورة مشتريات'
                              : je.referenceType === 'receipt_voucher'
                              ? 'سند قبض'
                              : je.referenceType === 'payment_voucher'
                              ? 'سند صرف'
                              : 'قيد يدوي'}
                          </span>
                        </td>
                        <td className="p-3 font-medium text-slate-800">{je.description}</td>
                        <td className="p-3 font-mono font-bold text-emerald-700">
                          {je.totalDebit.toLocaleString('ar-SA')} ريال
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-700">
                          {je.totalCredit.toLocaleString('ar-SA')} ريال
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => setSelectedJournal(je)}
                            className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                            title="عرض أطراف القيد المزدوج"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: New Manual Journal Entry Form */}
      {activeTab === 'new_journal' && (
        <form onSubmit={handleSaveJournalEntry} className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <Scale className="w-5 h-5 text-emerald-600" />
                تسجيل قيد محاسبي مزدوج (بسيط أو مركب)
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                يشترط توازن إجمالي الطرف المدين مع إجمالي الطرف الدائن وفقاً للمعايير المحاسبية.
              </p>
            </div>
            <button
              type="button"
              onClick={addJeLine}
              className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              إضافة طرف قيد جديد
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ القيد</label>
              <input
                type="date"
                required
                value={jeDate}
                onChange={(e) => setJeDate(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                البيان العام للقيد المحاسبي <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="مثال: إثبات مصاريف كهرباء الصيدلية أو إثبات قيد افتتاحي..."
                value={jeDescription}
                onChange={(e) => setJeDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-medium"
              />
            </div>
          </div>

          {/* Journal Lines Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                  <th className="p-2.5">#</th>
                  <th className="p-2.5 min-w-[240px]">الحساب (شجرة الحسابات)</th>
                  <th className="p-2.5 min-w-[120px]">مدين (ريال)</th>
                  <th className="p-2.5 min-w-[120px]">دائن (ريال)</th>
                  <th className="p-2.5 min-w-[200px]">شرح الطرف</th>
                  <th className="p-2.5 text-center">حذف</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jeLines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="p-2 font-mono text-slate-400">{idx + 1}</td>
                    <td className="p-2">
                      <select
                        value={line.accountId}
                        onChange={(e) => updateJeLine(idx, 'accountId', e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-medium"
                      >
                        {analyticalAccounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.code} - {a.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.debit}
                        onChange={(e) => updateJeLine(idx, 'debit', Number(e.target.value))}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold text-center text-emerald-800"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={line.credit}
                        onChange={(e) => updateJeLine(idx, 'credit', Number(e.target.value))}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold text-center text-slate-800"
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="text"
                        placeholder="ملاحظة خاصة بهذا السطر..."
                        value={line.note}
                        onChange={(e) => updateJeLine(idx, 'note', e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200"
                      />
                    </td>
                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => removeJeLine(idx)}
                        disabled={jeLines.length <= 2}
                        className="p-1 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Balance Checker */}
          <div className="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-4 text-xs font-mono font-bold">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-slate-500">إجمالي المدين: </span>
                <span className="text-emerald-700 text-sm">{totalDebit.toFixed(2)} ريال</span>
              </div>
              <div>
                <span className="text-slate-500">إجمالي الدائن: </span>
                <span className="text-slate-800 text-sm">{totalCredit.toFixed(2)} ريال</span>
              </div>
              <div>
                <span className="text-slate-500">الفرق: </span>
                <span className={Math.abs(totalDebit - totalCredit) < 0.001 ? 'text-emerald-700' : 'text-rose-700'}>
                  {Math.abs(totalDebit - totalCredit).toFixed(2)} ريال
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                  isBalanced ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}
              >
                {isBalanced ? '✓ القيد متوازن ومطابق' : '✕ القيد غير متوازن'}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('journal_entries')}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={!isBalanced}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-md ${
                isBalanced
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              حفظ وترحيل القيد المحاسبي
            </button>
          </div>
        </form>
      )}

      {/* New Voucher Modal (Receipt or Payment) */}
      {showVoucherModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                {voucherType === 'receipt' ? (
                  <>
                    <ArrowDownLeft className="w-5 h-5 text-emerald-600" />
                    تحرير سند قبض نقدية / بنك
                  </>
                ) : (
                  <>
                    <ArrowUpRight className="w-5 h-5 text-rose-600" />
                    تحرير سند صرف نقدية / بنك
                  </>
                )}
              </h3>
              <button
                onClick={() => setShowVoucherModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveVoucher} className="space-y-3 my-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">حساب الصندوق / البنك</label>
                <select
                  value={treasuryAccountId}
                  onChange={(e) => setTreasuryAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-900"
                >
                  {treasuryAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} - {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {voucherType === 'receipt' ? 'الحساب الدائن (المُسدد)' : 'الحساب المدين (المستفيد)'}{' '}
                  <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={partyAccountId}
                  onChange={(e) => setPartyAccountId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-medium"
                >
                  <option value="">-- اختر الحساب المقابل من شجرة الحسابات --</option>
                  {analyticalAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} - {a.name} ({a.type === 'asset' ? 'أصول' : a.type === 'liability' ? 'خصوم' : 'مصروف/إيراد'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ (ريال)</label>
                  <input
                    type="number"
                    min={1}
                    step="0.1"
                    required
                    value={voucherAmount}
                    onChange={(e) => setVoucherAmount(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono font-bold text-emerald-800 text-center"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ السند</label>
                  <input
                    type="date"
                    required
                    value={voucherDate}
                    onChange={(e) => setVoucherDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {voucherType === 'receipt' ? 'استلمنا من السيد / الجهة' : 'يُصرف إلى السيد / الجهة'}
                </label>
                <input
                  type="text"
                  placeholder="اسم الشخص أو المندوب المستلم..."
                  value={receivedFromOrPaidTo}
                  onChange={(e) => setReceivedFromOrPaidTo(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">البيان / سبب المعاملة</label>
                <textarea
                  rows={2}
                  placeholder="سداد دفعة من الحساب / مصاريف تشغيلية..."
                  value={voucherDescription}
                  onChange={(e) => setVoucherDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl text-[11px] text-slate-600 border border-slate-200">
                💡 سيتم إنشاء قيد يومية متوازن آلياً وتحديث رصيد الصندوق/البنك ورصيد العميل أو المورد فور الاعتماد.
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowVoucherModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  اعتماد السند وترحيله
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Voucher Print Modal */}
      {selectedVoucher && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                {selectedVoucher.type === 'receipt' ? 'سند قبض رسمي' : 'سند صرف رسمي'}
              </h3>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div id="printable-area" className="p-6 my-4 border-2 border-slate-300 rounded-2xl space-y-4">
              <div className="text-center pb-3 border-b border-slate-200">
                <h2 className="font-black text-lg text-slate-900">صيدلية الشفاء التخصصية</h2>
                <div className="text-xs text-slate-500 font-mono">الرقم الضريبي: 300123456700003</div>
                <div className="text-sm font-bold mt-1 text-emerald-800">
                  {selectedVoucher.type === 'receipt' ? 'سند قـبـض نـقـديـة' : 'سند صـرف نـقـديـة'}
                </div>
              </div>

              <div className="flex justify-between text-xs font-mono">
                <span>رقم السند: <strong>{selectedVoucher.voucherNumber}</strong></span>
                <span>التاريخ: {selectedVoucher.date}</span>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-center font-mono text-base font-black text-slate-900">
                المبلغ: {selectedVoucher.amount.toLocaleString('ar-SA')} ر.س
              </div>

              <div className="text-xs space-y-2 text-slate-700">
                <div>
                  <span className="text-slate-400">
                    {selectedVoucher.type === 'receipt' ? 'استلمنا من:' : 'يُصرف إلى:'}{' '}
                  </span>
                  <strong>{selectedVoucher.receivedFromOrPaidTo}</strong>
                </div>
                <div>
                  <span className="text-slate-400">البيان: </span>
                  <span>{selectedVoucher.description || 'سداد من الحساب'}</span>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 flex justify-between text-xs text-slate-500 text-center">
                <div>
                  <div>أمين الصندوق</div>
                  <div className="font-mono text-slate-800 mt-2 font-bold">معتمد آلياً</div>
                </div>
                <div>
                  <div>المحاسب المالي</div>
                  <div className="font-mono text-slate-800 mt-2 font-bold">معتمد آلياً</div>
                </div>
                <div>
                  <div>توقيع المستلم</div>
                  <div className="mt-2 text-slate-300">...................</div>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                طباعة السند
              </button>
              <button
                onClick={() => setSelectedVoucher(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Journal Entry Details View Modal */}
      {selectedJournal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 text-right max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-600" />
                قيد يومية رقم: <span className="font-mono">{selectedJournal.entryNumber}</span>
              </h3>
              <button
                onClick={() => setSelectedJournal(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 my-4">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between">
                <div>
                  <span className="text-slate-400 block">شرح القيد:</span>
                  <strong className="text-slate-900">{selectedJournal.description}</strong>
                </div>
                <div className="font-mono">
                  <span className="text-slate-400 block">التاريخ:</span>
                  <strong>{selectedJournal.date}</strong>
                </div>
              </div>

              <table className="w-full text-xs border border-slate-200 rounded-xl overflow-hidden">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold">
                    <th className="p-2 text-right">رقم الحساب</th>
                    <th className="p-2 text-right">اسم الحساب</th>
                    <th className="p-2 text-center font-mono">مدين (ريال)</th>
                    <th className="p-2 text-center font-mono">دائن (ريال)</th>
                    <th className="p-2 text-right">ملاحظات السطر</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedJournal.lines.map((l, idx) => (
                    <tr key={idx}>
                      <td className="p-2 font-mono font-bold text-slate-700">{l.accountCode}</td>
                      <td className="p-2 font-bold text-slate-900">{l.accountName}</td>
                      <td className="p-2 text-center font-mono font-bold text-emerald-700">
                        {l.debit > 0 ? l.debit.toLocaleString('ar-SA') : '—'}
                      </td>
                      <td className="p-2 text-center font-mono font-bold text-slate-700">
                        {l.credit > 0 ? l.credit.toLocaleString('ar-SA') : '—'}
                      </td>
                      <td className="p-2 text-slate-500">{l.note}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-bold font-mono border-t border-slate-200">
                    <td colSpan={2} className="p-2 text-right">
                      الإجمالي
                    </td>
                    <td className="p-2 text-center text-emerald-800">
                      {selectedJournal.totalDebit.toLocaleString('ar-SA')} ريال
                    </td>
                    <td className="p-2 text-center text-slate-800">
                      {selectedJournal.totalCredit.toLocaleString('ar-SA')} ريال
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={() => setSelectedJournal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
