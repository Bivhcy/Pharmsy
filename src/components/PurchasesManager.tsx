import React, { useState } from 'react';
import {
  Truck,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  Calendar,
  Building2,
  Receipt,
  Eye,
  Printer,
  RotateCcw,
  FileText,
  Sparkles,
} from 'lucide-react';
import {
  Supplier,
  Product,
  Warehouse,
  Shelf,
  PurchaseInvoice,
  PurchaseItem,
  Account,
  JournalEntry,
  Batch,
} from '../types';
import { db } from '../db/localDatabase';
import { GeminiOrderAssistant } from './GeminiOrderAssistant';

interface PurchasesManagerProps {
  suppliers: Supplier[];
  products: Product[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  purchaseInvoices: PurchaseInvoice[];
  accounts: Account[];
  onDataUpdated: () => void;
  canCreate: boolean;
}

export const PurchasesManager: React.FC<PurchasesManagerProps> = ({
  suppliers,
  products,
  warehouses,
  shelves,
  purchaseInvoices,
  accounts,
  onDataUpdated,
  canCreate,
}) => {
  const [activeTab, setActiveTab] = useState<'invoices' | 'new_invoice' | 'suppliers' | 'gemini_ai'>('invoices');
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<PurchaseInvoice | null>(null);

  // New Supplier Modal
  const [showSupplierModal, setShowSupplierModal] = useState(false);
  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supAddress, setSupAddress] = useState('');
  const [supTaxNumber, setSupTaxNumber] = useState('');

  // New Purchase Invoice State
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id || '');
  const [warehouseId, setWarehouseId] = useState(warehouses[0]?.id || '');
  const [invoiceType, setInvoiceType] = useState<'cash' | 'credit'>('credit');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'bank' | 'credit'>('credit');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [shippingCost, setShippingCost] = useState<number>(0);
  const [discountTotal, setDiscountTotal] = useState<number>(0);
  const [invoiceNotes, setInvoiceNotes] = useState('');

  // Handle transfer from Gemini AI Order / Purchase suggestions
  const handleTransferFromGemini = (orderData: {
    supplierId?: string;
    items: { product: Product; quantity: number; costPrice: number }[];
    notes?: string;
  }) => {
    if (orderData.supplierId) {
      setSupplierId(orderData.supplierId);
    }
    const newItems: PurchaseItem[] = orderData.items.map((it, idx) => {
      const defaultShelf = shelves.find((s) => s.warehouseId === warehouseId) || shelves[0];
      return {
        productId: it.product.id,
        batchNumber: `BAT-${new Date().getFullYear()}-${String(idx + 1).padStart(2, '0')}`,
        expiryDate: new Date(Date.now() + 500 * 24 * 3600 * 1000).toISOString().slice(0, 10),
        warehouseId: warehouseId || warehouses[0]?.id || '',
        shelfId: defaultShelf?.id || '',
        quantity: it.quantity,
        costPrice: it.costPrice,
        taxAmount: 0,
        total: it.quantity * it.costPrice,
      };
    });

    if (newItems.length > 0) {
      setItems(newItems);
    }
    if (orderData.notes) {
      setInvoiceNotes((prev) => (prev ? `${prev} | ${orderData.notes}` : orderData.notes || ''));
    }
    setActiveTab('new_invoice');
  };

  // Invoice Items rows
  const [items, setItems] = useState<PurchaseItem[]>([
    {
      productId: products[0]?.id || '',
      batchNumber: `BAT-${new Date().getFullYear()}-01`,
      expiryDate: new Date(Date.now() + 500 * 24 * 3600 * 1000).toISOString().slice(0, 10),
      warehouseId: warehouses[0]?.id || '',
      shelfId: shelves[0]?.id || '',
      quantity: 10,
      costPrice: products[0]?.costPrice || 20,
      taxAmount: 0,
      total: 10 * (products[0]?.costPrice || 20),
    },
  ]);

  const addItemRow = () => {
    const defaultProd = products[0];
    const defaultShelf = shelves.find((s) => s.warehouseId === warehouseId) || shelves[0];
    setItems([
      ...items,
      {
        productId: defaultProd?.id || '',
        batchNumber: `BAT-${Date.now().toString().slice(-4)}`,
        expiryDate: new Date(Date.now() + 600 * 24 * 3600 * 1000).toISOString().slice(0, 10),
        warehouseId: warehouseId,
        shelfId: defaultShelf?.id || '',
        quantity: 10,
        costPrice: defaultProd?.costPrice || 10,
        taxAmount: 0,
        total: 10 * (defaultProd?.costPrice || 10),
      },
    ]);
  };

  const removeItemRow = (idx: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  };

  const updateItem = (index: number, field: keyof PurchaseItem, value: any) => {
    const updated = [...items];
    const item = { ...updated[index], [field]: value };

    if (field === 'productId') {
      const prod = products.find((p) => p.id === value);
      if (prod) {
        item.costPrice = prod.costPrice;
        item.shelfId = prod.defaultShelfId || item.shelfId;
      }
    }

    if (field === 'quantity' || field === 'costPrice' || field === 'productId') {
      item.total = Number(item.quantity) * Number(item.costPrice);
    }

    updated[index] = item;
    setItems(updated);
  };

  // Calculations
  const subtotal = items.reduce((acc, it) => acc + it.total, 0);
  const grandTotal = subtotal + Number(shippingCost) - Number(discountTotal);

  // Save Supplier & automatically create account in Chart of Accounts
  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;

    const currentAccounts = db.getAccounts();
    const parentAccount = currentAccounts.find((a) => a.code === '211'); // الموردون
    const existingSuppliers = db.getSuppliers();

    // Generate account code under 211
    const nextNum = existingSuppliers.length + 1;
    const newAccCode = `211${String(nextNum).padStart(4, '0')}`;
    const newAccountId = `acc-${Date.now()}`;

    // Add account to chart
    currentAccounts.push({
      id: newAccountId,
      code: newAccCode,
      name: supName.trim(),
      level: 4,
      type: 'liability',
      nature: 'credit',
      parentId: parentAccount?.id || 'acc-211',
      isHeader: false,
      balance: 0,
      description: `حساب تحليلي للمورد ${supName.trim()}`,
    });
    db.saveAccounts(currentAccounts);

    // Save supplier
    const newSupplier: Supplier = {
      id: `sup-${Date.now()}`,
      name: supName.trim(),
      phone: supPhone.trim(),
      address: supAddress.trim(),
      taxNumber: supTaxNumber.trim(),
      accountId: newAccountId,
      currentBalance: 0,
    };

    const currentSuppliers = [...suppliers, newSupplier];
    db.saveSuppliers(currentSuppliers);

    onDataUpdated();
    setShowSupplierModal(false);
    setSupName('');
    setSupPhone('');
    setSupAddress('');
    setSupTaxNumber('');
  };

  // Save Purchase Invoice & Post double-entry journal & update Batches
  const handleSavePurchaseInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      alert('يرجى إضافة صنف واحد على الأقل في الفاتورة');
      return;
    }

    const supplier = suppliers.find((s) => s.id === supplierId);
    if (!supplier) {
      alert('يرجى اختيار المورد');
      return;
    }

    const invoiceNum = `PUR-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const invoiceId = `pinv-${Date.now()}`;
    const journalId = `je-${Date.now()}`;

    // 1. Create Purchase Invoice
    const newInvoice: PurchaseInvoice = {
      id: invoiceId,
      invoiceNumber: invoiceNum,
      supplierInvoiceNumber: supplierInvoiceNumber.trim(),
      supplierId: supplier.id,
      warehouseId: warehouseId,
      invoiceType: invoiceType,
      paymentMethod: invoiceType === 'cash' ? 'cash' : 'credit',
      invoiceDate: invoiceDate,
      shippingCost: Number(shippingCost),
      subtotal: subtotal,
      taxTotal: 0,
      discountTotal: Number(discountTotal),
      grandTotal: grandTotal,
      notes: invoiceNotes.trim(),
      userId: 'user-admin',
      journalEntryId: journalId,
      createdAt: new Date().toISOString(),
      items: items.map((it) => ({
        ...it,
        warehouseId: warehouseId,
      })),
    };

    // 2. Update / Add Batches in inventory
    const currentBatches = db.getBatches();
    items.forEach((it) => {
      // Check if same batch and shelf exists
      const existingBatch = currentBatches.find(
        (b) =>
          b.productId === it.productId &&
          b.batchNumber === it.batchNumber &&
          b.warehouseId === warehouseId &&
          b.shelfId === it.shelfId
      );

      if (existingBatch) {
        existingBatch.quantity += Number(it.quantity);
        existingBatch.costPrice = Number(it.costPrice);
        existingBatch.expiryDate = it.expiryDate;
      } else {
        currentBatches.push({
          id: `batch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: it.productId,
          batchNumber: it.batchNumber,
          expiryDate: it.expiryDate,
          warehouseId: warehouseId,
          shelfId: it.shelfId,
          quantity: Number(it.quantity),
          costPrice: Number(it.costPrice),
          receivedDate: invoiceDate,
        });
      }
    });
    db.saveBatches(currentBatches);

    // 3. Update Supplier Balance if credit
    if (invoiceType === 'credit') {
      const currentSuppliers = db.getSuppliers();
      const sIndex = currentSuppliers.findIndex((s) => s.id === supplier.id);
      if (sIndex !== -1) {
        currentSuppliers[sIndex].currentBalance += grandTotal;
        db.saveSuppliers(currentSuppliers);
      }
    }

    // 4. Generate Double-Entry Accounting Journal
    // من حـ/ المخزون السلعي (1230001)
    // ومن حـ/ مصاريف النقل (5210003) إذا وجدت
    // إلى حـ/ المورد (211xxxx) أو حـ/ الصندوق النقدي (1220001)
    const journalLines = [
      {
        accountId: 'acc-1230001',
        accountCode: '1230001',
        accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
        debit: subtotal,
        credit: 0,
        note: `إثبات بضاعة مشتريات فاتورة رقم ${invoiceNum}`,
      },
    ];

    if (shippingCost > 0) {
      journalLines.push({
        accountId: 'acc-5210003',
        accountCode: '5210003',
        accountName: 'مصاريف نقل وشحن الأدوية',
        debit: Number(shippingCost),
        credit: 0,
        note: `مصاريف نقل وشحن فاتورة مشتريات ${invoiceNum}`,
      });
    }

    if (invoiceType === 'credit') {
      journalLines.push({
        accountId: supplier.accountId,
        accountCode: supplier.accountId,
        accountName: `المورد: ${supplier.name}`,
        debit: 0,
        credit: grandTotal,
        note: `استحقاق فاتورة مشتريات آجلة ${invoiceNum}`,
      });
    } else {
      journalLines.push({
        accountId: 'acc-1220001',
        accountCode: '1220001',
        accountName: 'صندوق الكاشير الرئيسي',
        debit: 0,
        credit: grandTotal,
        note: `سداد نقدي مباشر لفاتورة مشتريات ${invoiceNum}`,
      });
    }

    const journalEntry: JournalEntry = {
      id: journalId,
      entryNumber: `JE-PUR-${Date.now().toString().slice(-4)}`,
      date: invoiceDate,
      description: `قيد فاتورة مشتريات أدوية رقم ${invoiceNum} - المورد: ${supplier.name}`,
      referenceType: 'purchase',
      referenceId: invoiceId,
      lines: journalLines,
      totalDebit: grandTotal,
      totalCredit: grandTotal,
      userId: 'user-admin',
      createdAt: new Date().toISOString(),
    };

    db.addJournalEntry(journalEntry);

    // Save invoice
    const currentInvoices = db.getPurchaseInvoices();
    currentInvoices.unshift(newInvoice);
    db.savePurchaseInvoices(currentInvoices);

    onDataUpdated();
    alert(`تم حفظ فاتورة المشتريات رقم (${invoiceNum}) وتحديث المخزون والرفوف والقيود المحاسبية بنجاح!`);
    setActiveTab('invoices');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Truck className="w-6 h-6 text-emerald-600" />
              قسم المشتريات والموردين
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              ربط الموردين بشجرة الحسابات، فواتير المشتريات مع تحديد الرفوف وتواريخ الانتهاء ومصاريف النقل والقيود الآلية.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSupplierModal(true)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-slate-600" />
              + مورد جديد
            </button>

            {canCreate && (
              <button
                onClick={() => setActiveTab('new_invoice')}
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-4 h-4" />
                فاتورة مشتريات جديدة
              </button>
            )}
          </div>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'invoices' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            سجل فواتير المشتريات ({purchaseInvoices.length})
          </button>
          <button
            onClick={() => setActiveTab('new_invoice')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'new_invoice' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            + إنشاء فاتورة مشتريات
          </button>
          <button
            onClick={() => setActiveTab('suppliers')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'suppliers' ? 'bg-slate-900 text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            دليل الموردين وشركات الأدوية ({suppliers.length})
          </button>
          <button
            onClick={() => setActiveTab('gemini_ai')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 border border-sky-300 ${
              activeTab === 'gemini_ai'
                ? 'bg-gradient-to-r from-sky-800 to-teal-700 text-white shadow-xs'
                : 'bg-sky-50 text-sky-800 hover:bg-sky-100'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-400 animate-pulse" />
            أمر شراء ذكي عبر جيميني ✨
          </button>
        </div>
      </div>

      {/* Tab 0: Gemini AI Order Assistant */}
      {activeTab === 'gemini_ai' && (
        <div className="space-y-4">
          <GeminiOrderAssistant
            products={products}
            batches={[]}
            customers={[]}
            suppliers={suppliers}
            warehouses={warehouses}
            shelves={shelves}
            currentUser={{ id: 'u1', name: 'أمين المستودع', role: 'admin' }}
            onDataUpdated={onDataUpdated}
            onTransferToPurchases={handleTransferFromGemini}
          />
        </div>
      )}

      {/* Tab 1: Invoices List */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden text-right">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              <input
                type="text"
                placeholder="ابحث برقم الفاتورة أو المورد..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50"
              />
            </div>
            <span className="text-xs text-slate-400">إجمالي الفواتير: {purchaseInvoices.length}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-3">رقم الفاتورة</th>
                  <th className="p-3">المورد (الشركة)</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">المخزن المستلم</th>
                  <th className="p-3">نوع الفاتورة</th>
                  <th className="p-3">مصاريف النقل</th>
                  <th className="p-3">عدد الأصناف</th>
                  <th className="p-3 font-mono">الإجمالي النهائي</th>
                  <th className="p-3 text-center">معاينة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      لا توجد فواتير مشتريات مسجلة حالياً
                    </td>
                  </tr>
                ) : (
                  purchaseInvoices
                    .filter(
                      (inv) =>
                        inv.invoiceNumber.includes(search) ||
                        suppliers.find((s) => s.id === inv.supplierId)?.name.includes(search)
                    )
                    .map((inv) => {
                      const sup = suppliers.find((s) => s.id === inv.supplierId);
                      const wh = warehouses.find((w) => w.id === inv.warehouseId);
                      return (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                          <td className="p-3 font-bold text-slate-800">{sup?.name || 'مورد عام'}</td>
                          <td className="p-3 font-mono text-slate-500">{inv.invoiceDate}</td>
                          <td className="p-3">{wh?.name}</td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                inv.invoiceType === 'credit'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {inv.invoiceType === 'credit' ? 'آجل' : 'نقدي'}
                            </span>
                          </td>
                          <td className="p-3 font-mono text-slate-600">{inv.shippingCost} ريال</td>
                          <td className="p-3 font-mono">{inv.items.length} أصناف</td>
                          <td className="p-3 font-mono font-bold text-emerald-800 text-sm">
                            {inv.grandTotal.toLocaleString('ar-SA')} ريال
                          </td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => setSelectedInvoice(inv)}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                              title="عرض تفاصيل الفاتورة"
                            >
                              <Eye className="w-4 h-4" />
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

      {/* Tab 2: New Purchase Invoice Form */}
      {activeTab === 'new_invoice' && (
        <form onSubmit={handleSavePurchaseInvoice} className="space-y-6 text-right">
          {/* Header Card (رأس الفاتورة كما طلب المستخدم حرفياً) */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <h3 className="text-sm font-black text-slate-900 mb-4 pb-2 border-b border-slate-100 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-600" />
              رأس فاتورة المشتريات (بيانات المورد والمخزن ونوع الدفع ومصاريف النقل)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المورد (شركة الأدوية) <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (رصيده: {s.currentBalance} ريال)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المخزن المستلم للدفعة</label>
                <select
                  value={warehouseId}
                  onChange={(e) => setWarehouseId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">نوع الفاتورة</label>
                <select
                  value={invoiceType}
                  onChange={(e) => setInvoiceType(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                >
                  <option value="credit">آجل (على حساب المورد في شجرة الحسابات)</option>
                  <option value="cash">نقدي (صرف فوري من صندوق الصيدلية)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الفاتورة</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم فاتورة المورد (المرجع)</label>
                <input
                  type="text"
                  placeholder="مثال: INV-PH-8891"
                  value={supplierInvoiceNumber}
                  onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  مصاريف النقل والتحميل (ريال)
                </label>
                <input
                  type="number"
                  min={0}
                  value={shippingCost}
                  onChange={(e) => setShippingCost(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono font-bold text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الخصم المكتسب (ريال)</label>
                <input
                  type="number"
                  min={0}
                  value={discountTotal}
                  onChange={(e) => setDiscountTotal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono text-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات الفاتورة</label>
                <input
                  type="text"
                  placeholder="أي تعليمات خاصة بالدفعة..."
                  value={invoiceNotes}
                  onChange={(e) => setInvoiceNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
            </div>
          </div>

          {/* Items Table (بالاسفل جدول ادراج الاصناف سعر الشراء الرف الذي يوضع فيه تاريخ الانتها) */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                جدول إدراج أصناف الأدوية المشحونة (سعر الشراء، الرف، وتاريخ الصلاحية والتشغيلة)
              </h3>
              <button
                type="button"
                onClick={addItemRow}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة سطر صنف جديد
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                    <th className="p-2.5">#</th>
                    <th className="p-2.5 min-w-[200px]">الصنف الدوائي</th>
                    <th className="p-2.5 min-w-[130px]">رقم التشغيلة (Batch)</th>
                    <th className="p-2.5 min-w-[130px]">تاريخ الانتهاء</th>
                    <th className="p-2.5 min-w-[140px]">الرف داخل المخزن</th>
                    <th className="p-2.5 min-w-[90px]">الكمية</th>
                    <th className="p-2.5 min-w-[100px]">سعر الشراء</th>
                    <th className="p-2.5 min-w-[110px]">الإجمالي</th>
                    <th className="p-2.5 text-center">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-2 font-mono text-slate-400">{idx + 1}</td>

                      <td className="p-2">
                        <select
                          value={item.productId}
                          onChange={(e) => updateItem(idx, 'productId', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-medium"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.tradeName} ({p.unit})
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="p-2">
                        <input
                          type="text"
                          required
                          value={item.batchNumber}
                          onChange={(e) => updateItem(idx, 'batchNumber', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold"
                        />
                      </td>

                      <td className="p-2">
                        <input
                          type="date"
                          required
                          value={item.expiryDate}
                          onChange={(e) => updateItem(idx, 'expiryDate', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono"
                        />
                      </td>

                      <td className="p-2">
                        <select
                          value={item.shelfId}
                          onChange={(e) => updateItem(idx, 'shelfId', e.target.value)}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-indigo-700"
                        >
                          {shelves
                            .filter((s) => s.warehouseId === warehouseId)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.code} - {s.name}
                              </option>
                            ))}
                        </select>
                      </td>

                      <td className="p-2">
                        <input
                          type="number"
                          min={1}
                          required
                          value={item.quantity}
                          onChange={(e) => updateItem(idx, 'quantity', Number(e.target.value))}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold text-center"
                        />
                      </td>

                      <td className="p-2">
                        <input
                          type="number"
                          step="0.1"
                          min={0.1}
                          required
                          value={item.costPrice}
                          onChange={(e) => updateItem(idx, 'costPrice', Number(e.target.value))}
                          className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold text-center"
                        />
                      </td>

                      <td className="p-2 font-mono font-bold text-slate-900 text-sm">
                        {item.total.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
                      </td>

                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Invoice Total Summary */}
            <div className="mt-6 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-slate-500 space-y-1">
                <div>* سيتم توليد قيد اليومية المزدوج آلياً وربطه بحساب المورد والمخزون ومصاريف النقل.</div>
                <div>* سيتم تحديث رصيد التشغيلات والرفوف وصلاحيات الأدوية فور الحفظ.</div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 min-w-[280px] space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>مجموع الأصناف:</span>
                  <span className="font-mono font-bold">{subtotal.toFixed(2)} ريال</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>مصاريف النقل:</span>
                  <span className="font-mono font-bold">+{Number(shippingCost).toFixed(2)} ريال</span>
                </div>
                {discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-600">
                    <span>الخصم المكتسب:</span>
                    <span className="font-mono font-bold">-{Number(discountTotal).toFixed(2)} ريال</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>الصافي الإجمالي:</span>
                  <span className="font-mono text-emerald-700">{grandTotal.toFixed(2)} ريال</span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('invoices')}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                اعتماد وحفظ فاتورة المشتريات
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Tab 3: Suppliers */}
      {activeTab === 'suppliers' && (
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                دليل الموردين وشركات التوزيع الطبي
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                كل مورد مرتبط بحساب فرعي تحليلي (مستوى 4) في شجرة الحسابات ضمن الخصوم (211 - الموردون).
              </p>
            </div>
            <button
              onClick={() => setShowSupplierModal(true)}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة مورد جديد
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
            {suppliers.map((s) => {
              const acc = accounts.find((a) => a.id === s.accountId || a.code === s.accountId);
              return (
                <div key={s.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">{s.name}</span>
                    <span className="font-mono text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-bold">
                      {acc?.code || '211xxxx'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>الهاتف: <span className="font-mono">{s.phone}</span></div>
                    {s.taxNumber && <div>الرقم الضريبي: <span className="font-mono">{s.taxNumber}</span></div>}
                    {s.address && <div className="text-[11px] text-slate-400">{s.address}</div>}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-mono">
                    <span className="text-xs text-slate-500">الرصيد المستحق:</span>
                    <span className="font-bold text-rose-700 text-sm">
                      {s.currentBalance.toLocaleString('ar-SA')} ريال
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* New Supplier Modal */}
      {showSupplierModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                إضافة مورد وربطه بشجرة الحسابات
              </h3>
              <button
                onClick={() => setShowSupplierModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveSupplier} className="space-y-3 my-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم الشركة الموردة <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شركة الدواء الحديث للتوزيع"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الرقم الضريبي</label>
                  <input
                    type="text"
                    value={supTaxNumber}
                    onChange={(e) => setSupTaxNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">العنوان / المقر</label>
                <input
                  type="text"
                  placeholder="المدينة، الحي، الشارع..."
                  value={supAddress}
                  onChange={(e) => setSupAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl text-[11px] text-emerald-900 border border-emerald-200">
                💡 سيتم إنشاء حساب تحليلي تلقائي لهذا المورد في شجرة الحسابات برمز (211xxxx) ضمن الخصوم المتداولة.
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSupplierModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  حفظ المورد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice View Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 text-right max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-600" />
                فاتورة مشتريات رقم: <span className="font-mono">{selectedInvoice.invoiceNumber}</span>
              </h3>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div id="printable-area" className="space-y-4 my-4">
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block">المورد:</span>
                  <strong className="text-slate-900">
                    {suppliers.find((s) => s.id === selectedInvoice.supplierId)?.name}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">التاريخ:</span>
                  <strong className="font-mono text-slate-900">{selectedInvoice.invoiceDate}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">نوع الدفع:</span>
                  <strong className="text-slate-900">
                    {selectedInvoice.invoiceType === 'credit' ? 'آجل' : 'نقدي'}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">مصاريف الشحن:</span>
                  <strong className="font-mono text-slate-900">{selectedInvoice.shippingCost} ريال</strong>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                      <th className="p-2.5 text-right">الصنف</th>
                      <th className="p-2.5 text-right">التشغيلة (Batch)</th>
                      <th className="p-2.5 text-right">تاريخ الانتهاء</th>
                      <th className="p-2.5 text-right">الرف</th>
                      <th className="p-2.5 text-right">الكمية</th>
                      <th className="p-2.5 text-right">سعر الشراء</th>
                      <th className="p-2.5 text-right">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoice.items.map((it, idx) => {
                      const p = products.find((prod) => prod.id === it.productId);
                      const sh = shelves.find((s) => s.id === it.shelfId);
                      return (
                        <tr key={idx}>
                          <td className="p-2 font-bold text-slate-900">{p?.tradeName}</td>
                          <td className="p-2 font-mono">{it.batchNumber}</td>
                          <td className="p-2 font-mono">{it.expiryDate}</td>
                          <td className="p-2 font-mono font-bold text-indigo-700">{sh?.code || '—'}</td>
                          <td className="p-2 font-mono font-bold">{it.quantity}</td>
                          <td className="p-2 font-mono">{it.costPrice} ريال</td>
                          <td className="p-2 font-mono font-bold text-emerald-800">{it.total} ريال</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end pt-2 text-right">
                <div className="font-bold text-sm text-slate-900">
                  الإجمالي النهائي: <span className="font-mono text-emerald-700">{selectedInvoice.grandTotal} ريال</span>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 flex justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                طباعة الفاتورة
              </button>
              <button
                onClick={() => setSelectedInvoice(null)}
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
