import React, { useState, useMemo } from 'react';
import {
  FileText,
  BarChart3,
  Warehouse as WarehouseIcon,
  Users,
  Building2,
  Pill,
  Printer,
  Calendar,
  AlertTriangle,
  TrendingUp,
  Download,
  Filter,
  BookOpen,
  FileSpreadsheet,
} from 'lucide-react';
import {
  Account,
  Product,
  Batch,
  Warehouse,
  Shelf,
  Customer,
  Supplier,
  SalesInvoice,
  PurchaseInvoice,
  Voucher,
  JournalEntry,
} from '../types';
import { AccountStatementReport } from './AccountStatementReport';
import { GeneralJournalReport } from './GeneralJournalReport';
import { buildComprehensiveJournalEntries } from '../utils/accountingLedger';

interface ReportsManagerProps {
  accounts: Account[];
  products: Product[];
  batches: Batch[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  customers: Customer[];
  suppliers: Supplier[];
  salesInvoices: SalesInvoice[];
  purchaseInvoices: PurchaseInvoice[];
  vouchers: Voucher[];
  journalEntries: JournalEntry[];
  initialReport?: 'statement' | 'journal' | 'accounts' | 'inventory' | 'customers' | 'suppliers' | 'items';
  initialAccountId?: string;
}

export const ReportsManager: React.FC<ReportsManagerProps> = ({
  accounts,
  products,
  batches,
  warehouses,
  shelves,
  customers,
  suppliers,
  salesInvoices,
  purchaseInvoices,
  vouchers,
  journalEntries,
  initialReport,
  initialAccountId,
}) => {
  const [activeReport, setActiveReport] = useState<
    'statement' | 'journal' | 'accounts' | 'inventory' | 'customers' | 'suppliers' | 'items'
  >(initialReport || 'statement');
  const [expiryDaysFilter, setExpiryDaysFilter] = useState<number>(180);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(customers[0]?.id || '');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>(suppliers[0]?.id || '');
  const [selectedProductId, setSelectedProductId] = useState<string>(products[0]?.id || '');

  // Comprehensive journal entries ensuring all sales/purchases/vouchers are unified
  const allJournalEntries = useMemo(() => {
    return buildComprehensiveJournalEntries(
      journalEntries,
      salesInvoices,
      purchaseInvoices,
      vouchers,
      accounts,
      customers,
      suppliers
    );
  }, [journalEntries, salesInvoices, purchaseInvoices, vouchers, accounts, customers, suppliers]);

  // Accounts calculations (Trial Balance & Profit/Loss)
  const calculateAccountBalance = (account: Account) => {
    let debit = 0;
    let credit = 0;

    allJournalEntries.forEach((je) => {
      je.lines.forEach((line) => {
        if (line.accountId === account.id || line.accountCode === account.code) {
          debit += line.debit;
          credit += line.credit;
        }
      });
    });

    if (account.nature === 'debit') {
      return { debit, credit, net: debit - credit };
    } else {
      return { debit, credit, net: credit - debit };
    }
  };

  // Income statement
  const totalSalesRevenue = salesInvoices.reduce((acc, inv) => acc + inv.grandTotal, 0);
  const totalCostOfGoodsSold = salesInvoices.reduce(
    (acc, inv) => acc + inv.items.reduce((s, it) => s + (it.costPrice || 0) * it.quantity, 0),
    0
  );
  const totalGrossProfit = totalSalesRevenue - totalCostOfGoodsSold;
  const totalShippingExpenses = purchaseInvoices.reduce((acc, inv) => acc + (inv.shippingCost || 0), 0);
  const netProfit = totalGrossProfit - totalShippingExpenses;

  // Inventory Expiry Filter
  const now = new Date().getTime();
  const expiringBatches = batches.filter((b) => {
    const expTime = new Date(b.expiryDate).getTime();
    const diffDays = (expTime - now) / (1000 * 3600 * 24);
    return diffDays <= expiryDaysFilter && b.quantity > 0;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-emerald-600" />
              التقارير المالية والرقابية للصيدلية
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              تقارير الحسابات والأرباح، جرد المستودعات وأماكن الرفوف، مراقبة تواريخ الصلاحية، وتقارير العملاء والموردين والأصناف.
            </p>
          </div>

          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Printer className="w-4 h-4" />
            طباعة التقرير النشط
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <button
            onClick={() => setActiveReport('statement')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'statement'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4" />
            كشف حساب تفصيلي (المستوى 4)
          </button>
          <button
            onClick={() => setActiveReport('journal')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'journal'
                ? 'bg-sky-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            تقرير دفتر اليومية العامة
          </button>
          <button
            onClick={() => setActiveReport('accounts')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'accounts'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            ميزان المراجعة وقائمة الدخل
          </button>
          <button
            onClick={() => setActiveReport('inventory')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'inventory'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <WarehouseIcon className="w-4 h-4" />
            تقارير المخازن والصلاحية والرفوف
          </button>
          <button
            onClick={() => setActiveReport('customers')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'customers'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            تقارير العملاء والديون
          </button>
          <button
            onClick={() => setActiveReport('suppliers')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'suppliers'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            تقارير الموردين والمشتريات
          </button>
          <button
            onClick={() => setActiveReport('items')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeReport === 'items'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Pill className="w-4 h-4" />
            تقارير الأصناف وحركة الدواء
          </button>
        </div>
      </div>

      {/* VIEW: Detailed Account Statement (Level 4 Only) */}
      {activeReport === 'statement' && (
        <AccountStatementReport
          accounts={accounts}
          journalEntries={allJournalEntries}
          initialAccountId={initialAccountId}
        />
      )}

      {/* VIEW: General Journal Report */}
      {activeReport === 'journal' && (
        <GeneralJournalReport
          journalEntries={allJournalEntries}
          accounts={accounts}
        />
      )}

      {/* 1. ACCOUNTS REPORT */}
      {activeReport === 'accounts' && (
        <div className="space-y-6 text-right">
          {/* Quick Financial Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold block mb-1">إجمالي المبيعات المحققة</span>
              <span className="text-xl font-black font-mono text-slate-900">
                {totalSalesRevenue.toLocaleString('ar-SA')} ريال
              </span>
              <div className="text-[11px] text-slate-400 mt-1">فواتير مبيعات نقدية وآجلة</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold block mb-1">تكلفة البضاعة المباعة (COGS)</span>
              <span className="text-xl font-black font-mono text-slate-800">
                {totalCostOfGoodsSold.toLocaleString('ar-SA')} ريال
              </span>
              <div className="text-[11px] text-slate-400 mt-1">بسعر الشراء التاريخي</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold block mb-1">مجمل الربح (Gross Profit)</span>
              <span className="text-xl font-black font-mono text-emerald-700">
                {totalGrossProfit.toLocaleString('ar-SA')} ريال
              </span>
              <div className="text-[11px] text-emerald-600 mt-1">هامش ربح تجاري ممتاز</div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs text-slate-500 font-bold block mb-1">صافي الربح التقديري</span>
              <span className="text-xl font-black font-mono text-indigo-700">
                {netProfit.toLocaleString('ar-SA')} ريال
              </span>
              <div className="text-[11px] text-slate-400 mt-1">بعد خصم مصاريف الشحن</div>
            </div>
          </div>

          {/* Trial Balance Table (ميزان المراجعة) */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                ميزان المراجعة بالأرصدة والمجاميع (Trial Balance)
              </h3>
              <span className="text-xs text-slate-400 font-mono">جميع الحسابات التحليلية والرئيسية</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold">
                    <th className="p-3">رقم الحساب</th>
                    <th className="p-3">اسم الحساب</th>
                    <th className="p-3">التصنيف</th>
                    <th className="p-3 font-mono">مجموع المدين</th>
                    <th className="p-3 font-mono">مجموع الدائن</th>
                    <th className="p-3 font-mono">الرصيد الصافي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounts
                    .filter((a) => !a.isHeader)
                    .map((acc) => {
                      const bal = calculateAccountBalance(acc);
                      return (
                        <tr key={acc.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">{acc.code}</td>
                          <td className="p-3 font-bold text-slate-800">{acc.name}</td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                acc.type === 'asset'
                                  ? 'bg-blue-100 text-blue-900'
                                  : acc.type === 'liability'
                                  ? 'bg-rose-100 text-rose-900'
                                  : acc.type === 'revenue'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {acc.type === 'asset'
                                ? 'أصول'
                                : acc.type === 'liability'
                                ? 'خصوم'
                                : acc.type === 'revenue'
                                ? 'إيرادات'
                                : 'مصروفات'}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-emerald-700">
                            {bal.debit > 0 ? bal.debit.toLocaleString('ar-SA') : '0.00'} ريال
                          </td>
                          <td className="p-3 font-mono text-slate-600">
                            {bal.credit > 0 ? bal.credit.toLocaleString('ar-SA') : '0.00'} ريال
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-900 text-sm">
                            {bal.net.toLocaleString('ar-SA')} ريال
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. INVENTORY REPORT */}
      {activeReport === 'inventory' && (
        <div className="space-y-6 text-right">
          {/* Expiry Alert Filter Box */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-black text-slate-900">
                  مراقبة الأدوية القريبة من الانتهاء وتحديد الرفوف لسحبها
                </h3>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 font-bold">فترة الصلاحية:</span>
                {[30, 60, 90, 180, 365].map((days) => (
                  <button
                    key={days}
                    onClick={() => setExpiryDaysFilter(days)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                      expiryDaysFilter === days
                        ? 'bg-amber-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    خلال {days} يوم
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto mt-4">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-amber-50 text-amber-900 font-bold border-b border-amber-200">
                    <th className="p-3">اسم الدواء التجاري</th>
                    <th className="p-3 font-mono">رقم التشغيلة (Batch)</th>
                    <th className="p-3 font-mono">تاريخ الانتهاء</th>
                    <th className="p-3">المخزن المتواجد به</th>
                    <th className="p-3 font-bold text-indigo-900">مكان الرف المحدد</th>
                    <th className="p-3 font-mono">الكمية المتبقية</th>
                    <th className="p-3">الإجراء المقترح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {expiringBatches.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-emerald-700 font-bold">
                        ✓ لا توجد أدوية قريبة من الانتهاء ضمن الفترة المحددة ({expiryDaysFilter} يوم)
                      </td>
                    </tr>
                  ) : (
                    expiringBatches.map((b) => {
                      const prod = products.find((p) => p.id === b.productId);
                      const wh = warehouses.find((w) => w.id === b.warehouseId);
                      const sh = shelves.find((s) => s.id === b.shelfId);
                      const daysLeft = Math.round(
                        (new Date(b.expiryDate).getTime() - now) / (1000 * 3600 * 24)
                      );

                      return (
                        <tr key={b.id} className="hover:bg-amber-50/40">
                          <td className="p-3 font-bold text-slate-900">{prod?.tradeName}</td>
                          <td className="p-3 font-mono font-bold text-slate-700">{b.batchNumber}</td>
                          <td className="p-3 font-mono font-bold text-rose-600">{b.expiryDate}</td>
                          <td className="p-3">{wh?.name}</td>
                          <td className="p-3 font-mono font-bold">
                            <span className="bg-indigo-600 text-white px-2 py-0.5 rounded text-[11px]">
                              الرف: {sh?.code || '—'}
                            </span>
                          </td>
                          <td className="p-3 font-mono font-bold text-slate-800">{b.quantity} عبوة</td>
                          <td className="p-3">
                            <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-full">
                              متبقي {daysLeft} يوم (إرجاع للمورد أو بيع عاجل)
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Full Stock Inventory by Shelf Table */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <WarehouseIcon className="w-4 h-4 text-emerald-600" />
                كشف جرد المخزون التراكمي ومواقع الرفوف (Inventory by Shelf Location)
              </h3>
              <span className="text-xs text-slate-400">عدد الأدوية الإجمالي: {products.length}</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold">
                    <th className="p-3">الباركود</th>
                    <th className="p-3">الدواء التجاري</th>
                    <th className="p-3">الاسم العلمي</th>
                    <th className="p-3">الرف الافتراضي</th>
                    <th className="p-3 font-mono">الرصيد المتاح</th>
                    <th className="p-3 font-mono">سعر الشراء</th>
                    <th className="p-3 font-mono">سعر البيع</th>
                    <th className="p-3 font-mono">قيمة المخزون (بالتكلفة)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const prodBatches = batches.filter((b) => b.productId === p.id);
                    const totalQty = prodBatches.reduce((acc, b) => acc + b.quantity, 0);
                    const defaultShelf = shelves.find((s) => s.id === p.defaultShelfId);
                    const stockValue = totalQty * p.costPrice;

                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono text-slate-500">{p.barcode}</td>
                        <td className="p-3 font-bold text-slate-900">{p.tradeName}</td>
                        <td className="p-3 font-mono text-slate-500">{p.scientificName}</td>
                        <td className="p-3 font-mono font-bold text-indigo-700">
                          {defaultShelf ? `الرف ${defaultShelf.code}` : 'غير مخصص'}
                        </td>
                        <td className="p-3 font-mono font-bold text-emerald-800">
                          {totalQty} {p.unit}
                        </td>
                        <td className="p-3 font-mono text-slate-600">{p.costPrice} ريال</td>
                        <td className="p-3 font-mono text-emerald-700">{p.salePrice} ريال</td>
                        <td className="p-3 font-mono font-bold text-slate-900">
                          {stockValue.toLocaleString('ar-SA')} ريال
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. CUSTOMER REPORT */}
      {activeReport === 'customers' && (
        <div className="space-y-6 text-right">
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                كشف حساب عميل تحليلي مفصل
              </h3>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">اختر العميل:</label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (رصيده: {c.currentBalance} ريال)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(() => {
              const cust = customers.find((c) => c.id === selectedCustomerId);
              const custInvoices = salesInvoices.filter((inv) => inv.customerId === cust?.id);
              const custVouchers = vouchers.filter((v) => v.accountId === cust?.accountId && v.type === 'receipt');

              return (
                <div className="space-y-4 my-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 block">اسم العميل:</span>
                      <strong className="text-slate-900 text-sm">{cust?.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">رقم الهاتف:</span>
                      <strong className="font-mono text-slate-800">{cust?.phone || 'غير مسجل'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">الرصيد المستحق الحالي:</span>
                      <strong className="font-mono text-emerald-800 text-base">
                        {cust?.currentBalance.toLocaleString('ar-SA')} ريال
                      </strong>
                    </div>
                  </div>

                  <h4 className="font-bold text-xs text-slate-800">حركات فواتير البيع الآجل:</h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-100 font-bold border-b border-slate-200">
                          <th className="p-2 text-right">رقم الفاتورة</th>
                          <th className="p-2 text-right">التاريخ</th>
                          <th className="p-2 text-right">الأصناف</th>
                          <th className="p-2 text-right">المبلغ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {custInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-slate-400">
                              لا توجد فواتير بيع مسجلة لهذا العميل
                            </td>
                          </tr>
                        ) : (
                          custInvoices.map((inv) => (
                            <tr key={inv.id}>
                              <td className="p-2 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                              <td className="p-2 font-mono text-slate-500">{inv.invoiceDate}</td>
                              <td className="p-2">{inv.items.length} أصناف دوائية</td>
                              <td className="p-2 font-mono font-bold text-emerald-700">
                                {inv.grandTotal.toLocaleString('ar-SA')} ريال
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <h4 className="font-bold text-xs text-slate-800 pt-2">سندات القبض والتحصيلات:</h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-100 font-bold border-b border-slate-200">
                          <th className="p-2 text-right">رقم سند القبض</th>
                          <th className="p-2 text-right">التاريخ</th>
                          <th className="p-2 text-right">البيان</th>
                          <th className="p-2 text-right">المبلغ المقبوض</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {custVouchers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-slate-400">
                              لا توجد سندات قبض مسجلة
                            </td>
                          </tr>
                        ) : (
                          custVouchers.map((v) => (
                            <tr key={v.id}>
                              <td className="p-2 font-mono font-bold text-slate-900">{v.voucherNumber}</td>
                              <td className="p-2 font-mono text-slate-500">{v.date}</td>
                              <td className="p-2 text-slate-600">{v.description}</td>
                              <td className="p-2 font-mono font-bold text-emerald-700">
                                {v.amount.toLocaleString('ar-SA')} ريال
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 4. SUPPLIER REPORT */}
      {activeReport === 'suppliers' && (
        <div className="space-y-6 text-right">
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-emerald-600" />
                كشف حساب مورد / شركة أدوية
              </h3>

              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-600">اختر المورد:</label>
                <select
                  value={selectedSupplierId}
                  onChange={(e) => setSelectedSupplierId(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (رصيده الدائن: {s.currentBalance} ريال)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(() => {
              const sup = suppliers.find((s) => s.id === selectedSupplierId);
              const supInvoices = purchaseInvoices.filter((inv) => inv.supplierId === sup?.id);
              const supVouchers = vouchers.filter((v) => v.accountId === sup?.accountId && v.type === 'payment');

              return (
                <div className="space-y-4 my-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-slate-400 block">شركة التوريد:</span>
                      <strong className="text-slate-900 text-sm">{sup?.name}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">الرقم الضريبي:</span>
                      <strong className="font-mono text-slate-800">{sup?.taxNumber || 'غير مسجل'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">الرصيد المستحق للمورد:</span>
                      <strong className="font-mono text-rose-700 text-base">
                        {sup?.currentBalance.toLocaleString('ar-SA')} ريال
                      </strong>
                    </div>
                  </div>

                  <h4 className="font-bold text-xs text-slate-800">فواتير المشتريات الموردة:</h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-100 font-bold border-b border-slate-200">
                          <th className="p-2 text-right">رقم الفاتورة</th>
                          <th className="p-2 text-right">التاريخ</th>
                          <th className="p-2 text-right">مصاريف الشحن</th>
                          <th className="p-2 text-right">الإجمالي المستحق</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supInvoices.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-slate-400">
                              لا توجد فواتير مشتريات مسجلة لهذا المورد
                            </td>
                          </tr>
                        ) : (
                          supInvoices.map((inv) => (
                            <tr key={inv.id}>
                              <td className="p-2 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                              <td className="p-2 font-mono text-slate-500">{inv.invoiceDate}</td>
                              <td className="p-2 font-mono text-slate-600">{inv.shippingCost} ريال</td>
                              <td className="p-2 font-mono font-bold text-rose-800">
                                {inv.grandTotal.toLocaleString('ar-SA')} ريال
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  <h4 className="font-bold text-xs text-slate-800 pt-2">سندات الصرف والسدادات:</h4>
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-slate-100 font-bold border-b border-slate-200">
                          <th className="p-2 text-right">رقم سند الصرف</th>
                          <th className="p-2 text-right">التاريخ</th>
                          <th className="p-2 text-right">البيان</th>
                          <th className="p-2 text-right">المبلغ المسدد</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supVouchers.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-slate-400">
                              لا توجد سندات صرف مسجلة
                            </td>
                          </tr>
                        ) : (
                          supVouchers.map((v) => (
                            <tr key={v.id}>
                              <td className="p-2 font-mono font-bold text-slate-900">{v.voucherNumber}</td>
                              <td className="p-2 font-mono text-slate-500">{v.date}</td>
                              <td className="p-2 text-slate-600">{v.description}</td>
                              <td className="p-2 font-mono font-bold text-emerald-700">
                                {v.amount.toLocaleString('ar-SA')} ريال
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 5. ITEMS REPORT */}
      {activeReport === 'items' && (
        <div className="space-y-6 text-right">
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <h3 className="text-sm font-black text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
              <Pill className="w-4 h-4 text-emerald-600" />
              تحليل حركة الأصناف ومعدل دوران الأدوية الأكثر مبيعاً
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Most Sold */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                <h4 className="font-black text-xs text-slate-800 mb-3 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  الأدوية الأكثر مبيعاً (Top Sales)
                </h4>

                <div className="space-y-3">
                  {products.map((p) => {
                    // count total sold
                    let totalSoldQty = 0;
                    salesInvoices.forEach((inv) => {
                      inv.items.forEach((it) => {
                        if (it.productId === p.id) {
                          totalSoldQty += it.quantity;
                        }
                      });
                    });

                    return (
                      <div
                        key={p.id}
                        className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900 block">{p.tradeName}</span>
                          <span className="text-[11px] text-slate-500 font-mono">{p.scientificName}</span>
                        </div>
                        <div className="text-left font-mono">
                          <span className="font-bold text-emerald-700 text-sm block">
                            {totalSoldQty} {p.unit}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            مبيعات: {(totalSoldQty * p.salePrice).toLocaleString('ar-SA')} ريال
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Shelf Distribution */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50">
                <h4 className="font-black text-xs text-slate-800 mb-3 flex items-center gap-1.5">
                  <WarehouseIcon className="w-4 h-4 text-indigo-600" />
                  توزيع الأدوية على الرفوف وخزائن الحفظ
                </h4>

                <div className="space-y-3">
                  {shelves.map((sh) => {
                    const shelfProducts = products.filter((p) => p.defaultShelfId === sh.id);
                    const shelfBatches = batches.filter((b) => b.shelfId === sh.id);
                    const totalQty = shelfBatches.reduce((acc, b) => acc + b.quantity, 0);

                    return (
                      <div
                        key={sh.id}
                        className="bg-white p-3 rounded-lg border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="bg-indigo-600 text-white font-mono font-bold text-[10px] px-1.5 py-0.5 rounded">
                              {sh.code}
                            </span>
                            <strong className="text-slate-900">{sh.name}</strong>
                          </div>
                          <span className="text-[11px] text-slate-500 mt-0.5 block">
                            {shelfProducts.map((p) => p.tradeName).join('، ') || 'لا توجد أدوية رئيسية'}
                          </span>
                        </div>

                        <div className="text-left font-mono">
                          <span className="font-bold text-slate-800">{totalQty} عبوة</span>
                          <span className="text-[10px] text-slate-400 block">{shelfBatches.length} تشغيلات</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
