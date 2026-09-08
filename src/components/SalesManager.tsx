import React, { useState, useMemo } from 'react';
import {
  ShoppingCart,
  Search,
  Plus,
  Trash2,
  CheckCircle2,
  Printer,
  Users,
  Building2,
  Barcode,
  CreditCard,
  Banknote,
  FileText,
  Receipt,
  Calendar,
  AlertCircle,
  Clock,
  Archive,
  ArrowRight,
  Eye,
  RotateCcw,
  Info,
  Filter,
  Mic,
  Tag,
  Sparkles,
} from 'lucide-react';
import {
  Customer,
  Product,
  Batch,
  Warehouse,
  Shelf,
  SalesInvoice,
  SalesItem,
  Account,
  JournalEntry,
} from '../types';
import { db } from '../db/localDatabase';
import { searchProductsSmart } from '../utils/searchEngine';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { GeminiOrderAssistant } from './GeminiOrderAssistant';

interface SalesManagerProps {
  customers: Customer[];
  products: Product[];
  batches: Batch[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  salesInvoices: SalesInvoice[];
  accounts: Account[];
  onDataUpdated: () => void;
  canCreate: boolean;
}

export const SalesManager: React.FC<SalesManagerProps> = ({
  customers,
  products,
  batches,
  warehouses,
  shelves,
  salesInvoices,
  accounts,
  onDataUpdated,
  canCreate,
}) => {
  const [activeTab, setActiveTab] = useState<'pos' | 'new_standard_invoice' | 'invoices' | 'customers' | 'gemini_ai'>('pos');
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<'all' | 'pos' | 'credit' | 'cash'>('all');
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(null);

  // New Customer Modal
  const [showCustomerModal, setShowCustomerModal] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddress, setCAddress] = useState('');
  const [cCreditLimit, setCCreditLimit] = useState<number>(10000);

  // ---------------------------------------------------------------
  // 1. FAST POS STATE (فاتورة المبيعات السريعة اليومية - العميل النقدي)
  // ---------------------------------------------------------------
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>(warehouses[0]?.id || '');
  const [posPaymentType, setPosPaymentType] = useState<'cash' | 'card'>('cash');
  const [itemSearch, setItemSearch] = useState('');
  const [posDiscountTotal, setPosDiscountTotal] = useState<number>(0);
  const [posNotes, setPosNotes] = useState('');

  // Multimodal Voice Recognition for POS Search
  const { isListening: isPosListening, startListening: startPosListening, stopListening: stopPosListening } = useSpeechRecognition((voiceText) => {
    setItemSearch(voiceText);
  });

  const scoredPosProducts = useMemo(() => {
    return searchProductsSmart(products, itemSearch);
  }, [products, itemSearch]);

  // Cart Items for POS
  const [cart, setCart] = useState<
    {
      product: Product;
      batch: Batch;
      shelf: Shelf | undefined;
      quantity: number;
      unitPrice: number;
      total: number;
    }[]
  >([]);

  // Find best batch for product (FEFO - First Expired First Out)
  const getBestBatch = (productId: string, whId: string): Batch | null => {
    const available = batches
      .filter((b) => b.productId === productId && b.warehouseId === whId && b.quantity > 0)
      .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
    return available[0] || null;
  };

  // Add product to POS Cart
  const handleAddToCart = (product: Product) => {
    const bestBatch = getBestBatch(product.id, selectedWarehouseId);
    if (!bestBatch) {
      alert(`عذراً، هذا الدواء (${product.tradeName}) نافد من المخزن المحدد حالياً!`);
      return;
    }

    const existingIndex = cart.findIndex((item) => item.product.id === product.id && item.batch.id === bestBatch.id);

    if (existingIndex !== -1) {
      const currentQty = cart[existingIndex].quantity;
      if (currentQty + 1 > bestBatch.quantity) {
        alert(`الكمية المطلوبة تتجاوز الرصيد المتاح في هذه الدفعة (${bestBatch.quantity})!`);
        return;
      }
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].total = updated[existingIndex].quantity * updated[existingIndex].unitPrice;
      setCart(updated);
    } else {
      const shelf = shelves.find((s) => s.id === bestBatch.shelfId || s.id === product.defaultShelfId);
      setCart([
        ...cart,
        {
          product,
          batch: bestBatch,
          shelf,
          quantity: 1,
          unitPrice: product.salePrice,
          total: product.salePrice,
        },
      ]);
    }
  };

  const updateCartQuantity = (idx: number, qty: number) => {
    if (qty <= 0) {
      removeFromCart(idx);
      return;
    }
    const item = cart[idx];
    if (qty > item.batch.quantity) {
      alert(`الكمية المتاحة في الدفعة (${item.batch.batchNumber}) هي ${item.batch.quantity} فقط!`);
      return;
    }
    const updated = [...cart];
    updated[idx].quantity = qty;
    updated[idx].total = qty * updated[idx].unitPrice;
    setCart(updated);
  };

  const removeFromCart = (idx: number) => {
    setCart(cart.filter((_, i) => i !== idx));
  };

  // POS Cart calculations
  const posSubtotal = cart.reduce((acc, it) => acc + it.total, 0);
  const posGrandTotal = Math.max(0, posSubtotal - Number(posDiscountTotal));

  // ---------------------------------------------------------------
  // 2. STANDARD SALES INVOICE STATE (فاتورة مبيعات عادية - آجل ونقد)
  // ---------------------------------------------------------------
  const [stdInvoiceType, setStdInvoiceType] = useState<'credit' | 'cash'>('credit');
  // Default to first credit customer if credit, or cust-cash if cash
  const initialCreditCust = customers.find((c) => c.id !== 'cust-cash') || customers[0];
  const [stdCustomerId, setStdCustomerId] = useState<string>(initialCreditCust?.id || 'cust-cash');
  const [stdWarehouseId, setStdWarehouseId] = useState<string>(warehouses[0]?.id || '');
  const [stdPaymentMethod, setStdPaymentMethod] = useState<'credit' | 'cash' | 'card'>('credit');
  const [stdInvoiceDate, setStdInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [stdReferenceNumber, setStdReferenceNumber] = useState('');
  const [stdDiscountTotal, setStdDiscountTotal] = useState<number>(0);
  const [stdNotes, setStdNotes] = useState('');

  // Quick smart search & voice recognition for standard sales invoice
  const [stdQuickSearch, setStdQuickSearch] = useState('');
  const { isListening: isStdListening, startListening: startStdListening, stopListening: stopStdListening } = useSpeechRecognition((voiceText) => {
    setStdQuickSearch(voiceText);
  });
  const stdQuickResults = useMemo(() => {
    return searchProductsSmart(products, stdQuickSearch);
  }, [products, stdQuickSearch]);

  // Standard Invoice Items Rows
  const [stdItems, setStdItems] = useState<
    {
      productId: string;
      batchId: string;
      batchNumber: string;
      expiryDate: string;
      shelfId: string;
      availableStock: number;
      quantity: number;
      unitPrice: number;
      costPrice: number;
      discount: number;
      total: number;
    }[]
  >([]);

  // Initialize a row for standard invoice if empty or from smart search
  const addStdItemRow = (specificProduct?: Product) => {
    const prod = specificProduct || products[0];
    if (!prod) return;
    const bestBatch = getBestBatch(prod.id, stdWarehouseId);
    const shelf = shelves.find((s) => s.id === bestBatch?.shelfId || s.id === prod.defaultShelfId);

    setStdItems([
      ...stdItems,
      {
        productId: prod.id,
        batchId: bestBatch?.id || '',
        batchNumber: bestBatch?.batchNumber || '—',
        expiryDate: bestBatch?.expiryDate || new Date().toISOString().slice(0, 10),
        shelfId: shelf?.id || '',
        availableStock: bestBatch?.quantity || 0,
        quantity: 1,
        unitPrice: prod.salePrice,
        costPrice: bestBatch?.costPrice || prod.costPrice,
        discount: 0,
        total: prod.salePrice,
      },
    ]);
  };

  const removeStdItemRow = (idx: number) => {
    setStdItems(stdItems.filter((_, i) => i !== idx));
  };

  const updateStdItem = (idx: number, field: string, value: any) => {
    const updated = [...stdItems];
    const item = { ...updated[idx], [field]: value };

    if (field === 'productId') {
      const prod = products.find((p) => p.id === value);
      if (prod) {
        const bestBatch = getBestBatch(prod.id, stdWarehouseId);
        const shelf = shelves.find((s) => s.id === bestBatch?.shelfId || s.id === prod.defaultShelfId);
        item.unitPrice = prod.salePrice;
        item.batchId = bestBatch?.id || '';
        item.batchNumber = bestBatch?.batchNumber || '—';
        item.expiryDate = bestBatch?.expiryDate || '';
        item.shelfId = shelf?.id || '';
        item.availableStock = bestBatch?.quantity || 0;
        item.costPrice = bestBatch?.costPrice || prod.costPrice;
        item.total = Math.max(0, Number(item.quantity) * Number(item.unitPrice) - Number(item.discount));
      }
    }

    if (field === 'batchId') {
      const b = batches.find((batch) => batch.id === value);
      if (b) {
        item.batchNumber = b.batchNumber;
        item.expiryDate = b.expiryDate;
        item.shelfId = b.shelfId;
        item.availableStock = b.quantity;
        item.costPrice = b.costPrice;
      }
    }

    if (field === 'quantity' || field === 'unitPrice' || field === 'discount') {
      const q = Number(field === 'quantity' ? value : item.quantity);
      const p = Number(field === 'unitPrice' ? value : item.unitPrice);
      const d = Number(field === 'discount' ? value : item.discount);
      item.total = Math.max(0, q * p - d);
    }

    updated[idx] = item;
    setStdItems(updated);
  };

  const stdSubtotal = stdItems.reduce((acc, it) => acc + it.total, 0);
  const stdGrandTotal = Math.max(0, stdSubtotal - Number(stdDiscountTotal));

  // ---------------------------------------------------------------
  // 3. COMMON ACTIONS & HANDLERS
  // ---------------------------------------------------------------

  // Save Customer & Create Account in Chart under 121 (العملاء والتجار)
  const handleSaveCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;

    const currentAccounts = db.getAccounts();
    const parentAccount = currentAccounts.find((a) => a.code === '121'); // العملاء والتجار
    const existingCustomers = db.getCustomers();

    // Generate account code under 121
    const nextNum = existingCustomers.length + 1;
    const newAccCode = `121${String(nextNum).padStart(4, '0')}`;
    const newAccountId = `acc-${Date.now()}`;

    // Add account to chart
    currentAccounts.push({
      id: newAccountId,
      code: newAccCode,
      name: cName.trim(),
      level: 4,
      type: 'asset',
      nature: 'debit',
      parentId: parentAccount?.id || 'acc-121',
      isHeader: false,
      balance: 0,
      description: `حساب تحليلي للعميل ${cName.trim()}`,
    });
    db.saveAccounts(currentAccounts);

    // Save customer
    const newCustomer: Customer = {
      id: `cust-${Date.now()}`,
      name: cName.trim(),
      phone: cPhone.trim(),
      address: cAddress.trim(),
      creditLimit: Number(cCreditLimit),
      accountId: newAccountId,
      currentBalance: 0,
    };

    const updatedCusts = [...customers, newCustomer];
    db.saveCustomers(updatedCusts);

    onDataUpdated();
    setShowCustomerModal(false);
    setCName('');
    setCPhone('');
    setCAddress('');

    // If in standard invoice tab, select the newly created customer
    if (activeTab === 'new_standard_invoice') {
      setStdCustomerId(newCustomer.id);
    }
  };

  // Transfer items directly from Gemini AI Order / Prescription into POS cart or Standard Invoice
  const handleTransferFromGemini = (orderData: {
    customerId?: string;
    items: { product: Product; quantity: number; unitPrice: number; discount: number }[];
    notes?: string;
  }) => {
    const newCartItems = [...cart];
    for (const it of orderData.items) {
      const bestBatch =
        getBestBatch(it.product.id, selectedWarehouseId) ||
        batches.find((b) => b.productId === it.product.id) || {
          id: `batch-auto-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: it.product.id,
          batchNumber: 'GEN-2026',
          expiryDate: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
          warehouseId: selectedWarehouseId || warehouses[0]?.id || 'wh-1',
          shelfId: undefined,
          quantity: 100,
          costPrice: it.product.costPrice || it.unitPrice * 0.75,
          salePrice: it.unitPrice,
          createdAt: new Date().toISOString(),
        };

      const shelf = shelves.find((s) => s.id === bestBatch.shelfId);
      newCartItems.push({
        product: it.product,
        batch: bestBatch,
        shelf,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        total: it.quantity * it.unitPrice - (it.discount || 0),
      });
    }

    setCart(newCartItems);
    if (orderData.notes) {
      setPosNotes((prev) => (prev ? `${prev} | ${orderData.notes}` : orderData.notes || ''));
    }
    setActiveTab('pos');
    setShowGeminiModal(false);
  };

  // Complete POS Checkout:
  // "عند اقفال الفاتورة السريعة يتم تسجيلها فاتورة نقدا باسم العميل النقد"
  const handlePosCheckout = () => {
    if (cart.length === 0) {
      alert('سلة المبيعات فارغة');
      return;
    }

    // Always fetch or ensure "العميل النقدي"
    const cashCustomer = customers.find((c) => c.id === 'cust-cash' || c.name === 'العميل النقدي') || {
      id: 'cust-cash',
      name: 'العميل النقدي',
      phone: '0500000000',
      address: 'الصيدلية - مبيعات نقدية مباشرة',
      creditLimit: 0,
      accountId: 'acc-1220001',
      currentBalance: 0,
    };

    const invoiceNum = `POS-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
    const invoiceId = `sinv-${Date.now()}`;
    const journalId = `je-${Date.now()}`;

    // 1. Calculate Cost Total for COGS entry
    let totalCostOfGoodsSold = 0;

    // 2. Prepare Sales Items
    const salesItems: SalesItem[] = cart.map((it) => {
      totalCostOfGoodsSold += it.quantity * it.batch.costPrice;
      return {
        productId: it.product.id,
        batchId: it.batch.id,
        batchNumber: it.batch.batchNumber,
        expiryDate: it.batch.expiryDate,
        warehouseId: selectedWarehouseId,
        shelfId: it.batch.shelfId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        costPrice: it.batch.costPrice,
        discount: 0,
        taxAmount: 0,
        total: it.total,
      };
    });

    // 3. Deduct stock from Batches
    const currentBatches = db.getBatches();
    cart.forEach((it) => {
      const b = currentBatches.find((batch) => batch.id === it.batch.id);
      if (b) {
        b.quantity = Math.max(0, b.quantity - it.quantity);
      }
    });
    db.saveBatches(currentBatches);

    // 4. Create Double-Entry Accounting Journal for Cash Sales
    const journalLines = [];

    if (posPaymentType === 'card') {
      journalLines.push({
        accountId: 'acc-1220002',
        accountCode: '1220002',
        accountName: 'الحساب البنكي الجاري (شبكة / نقاط بيع)',
        debit: posGrandTotal,
        credit: 0,
        note: `تحصيل شبكة مبيعات سريعة POS - ${cashCustomer.name} - فاتورة ${invoiceNum}`,
      });
    } else {
      journalLines.push({
        accountId: 'acc-1220001',
        accountCode: '1220001',
        accountName: 'صندوق الكاشير الرئيسي',
        debit: posGrandTotal,
        credit: 0,
        note: `تحصيل نقدي مبيعات سريعة POS - ${cashCustomer.name} - فاتورة ${invoiceNum}`,
      });
    }

    journalLines.push({
      accountId: 'acc-4110001',
      accountCode: '4110001',
      accountName: 'إيراد مبيعات الأدوية النقدية',
      debit: 0,
      credit: posGrandTotal,
      note: `إثبات إيراد مبيعات نقدية سريعة POS - ${cashCustomer.name} - فاتورة ${invoiceNum}`,
    });

    // COGS
    if (totalCostOfGoodsSold > 0) {
      journalLines.push({
        accountId: 'acc-5110001',
        accountCode: '5110001',
        accountName: 'تكلفة مبيعات الأدوية المصروفة',
        debit: totalCostOfGoodsSold,
        credit: 0,
        note: `تكلفة البضاعة المباعة لفاتورة POS رقم ${invoiceNum}`,
      });
      journalLines.push({
        accountId: 'acc-1230001',
        accountCode: '1230001',
        accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
        debit: 0,
        credit: totalCostOfGoodsSold,
        note: `خصم مخزون مبيعات فاتورة POS رقم ${invoiceNum}`,
      });
    }

    const journalEntry: JournalEntry = {
      id: journalId,
      entryNumber: `JE-POS-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      description: `قيد مبيعات نقدية سريعة (POS) - ${cashCustomer.name} - فاتورة رقم ${invoiceNum}`,
      referenceType: 'sales',
      referenceId: invoiceId,
      lines: journalLines,
      totalDebit: posGrandTotal + totalCostOfGoodsSold,
      totalCredit: posGrandTotal + totalCostOfGoodsSold,
      userId: 'user-pharmacist',
      createdAt: new Date().toISOString(),
    };

    db.addJournalEntry(journalEntry);

    // 5. Save Sales Invoice: Explicitly Cash Invoice under "العميل النقدي"
    const newInvoice: SalesInvoice = {
      id: invoiceId,
      invoiceNumber: invoiceNum,
      customerId: cashCustomer.id, // Always registered under العميل النقدي
      warehouseId: selectedWarehouseId,
      invoiceType: 'cash', // Always cash
      paymentMethod: posPaymentType === 'card' ? 'card' : 'cash',
      invoiceDate: new Date().toISOString().slice(0, 10),
      subtotal: posSubtotal,
      taxTotal: 0,
      discountTotal: Number(posDiscountTotal),
      grandTotal: posGrandTotal,
      notes: posNotes.trim() ? `فاتورة سريعة POS - ${posNotes.trim()}` : 'فاتورة مبيعات سريعة (POS) - العميل النقدي',
      userId: 'user-pharmacist',
      journalEntryId: journalId,
      createdAt: new Date().toISOString(),
      items: salesItems,
    };

    const currentInvoices = db.getSalesInvoices();
    currentInvoices.unshift(newInvoice);
    db.saveSalesInvoices(currentInvoices);

    onDataUpdated();
    setSelectedInvoice(newInvoice);
    setCart([]);
    setPosDiscountTotal(0);
    setPosNotes('');
  };

  // Save Standard Sales Invoice (نقد وآجل مثل فواتير المشتروات)
  const handleSaveStandardInvoice = (e: React.FormEvent) => {
    e.preventDefault();

    if (stdItems.length === 0) {
      alert('يرجى إضافة صنف واحد على الأقل في الفاتورة');
      return;
    }

    // Selected customer
    const selectedCust = customers.find((c) => c.id === stdCustomerId);

    if (stdInvoiceType === 'credit') {
      if (!selectedCust || selectedCust.id === 'cust-cash') {
        alert('يرجى اختيار عميل مسجل له حساب في شجرة الحسابات للفواتير الآجلة');
        return;
      }
    }

    // Stock validation
    const currentBatches = db.getBatches();
    for (const it of stdItems) {
      if (!it.batchId) {
        const prod = products.find((p) => p.id === it.productId);
        alert(`الصنف (${prod?.tradeName || it.productId}) ليس له تشغيلة صالحة بالمخزن المحدد.`);
        return;
      }
      const b = currentBatches.find((batch) => batch.id === it.batchId);
      if (!b || it.quantity > b.quantity) {
        const prod = products.find((p) => p.id === it.productId);
        alert(`الكمية المطلوبة من (${prod?.tradeName}) تتجاوز الرصيد المتاح في الدفعة (${b?.quantity || 0})`);
        return;
      }
    }

    const invoiceNum = `INV-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
    const invoiceId = `sinv-${Date.now()}`;
    const journalId = `je-${Date.now()}`;

    let totalCostOfGoodsSold = 0;
    const salesItems: SalesItem[] = stdItems.map((it) => {
      totalCostOfGoodsSold += it.quantity * it.costPrice;
      return {
        productId: it.productId,
        batchId: it.batchId,
        batchNumber: it.batchNumber,
        expiryDate: it.expiryDate,
        warehouseId: stdWarehouseId,
        shelfId: it.shelfId,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
        costPrice: Number(it.costPrice),
        discount: Number(it.discount),
        taxAmount: 0,
        total: Number(it.total),
      };
    });

    // Deduct batches
    stdItems.forEach((it) => {
      const b = currentBatches.find((batch) => batch.id === it.batchId);
      if (b) {
        b.quantity = Math.max(0, b.quantity - it.quantity);
      }
    });
    db.saveBatches(currentBatches);

    // Update customer balance if credit
    if (stdInvoiceType === 'credit' && selectedCust) {
      const currentCustomers = db.getCustomers();
      const cIdx = currentCustomers.findIndex((c) => c.id === selectedCust.id);
      if (cIdx !== -1) {
        currentCustomers[cIdx].currentBalance += stdGrandTotal;
        db.saveCustomers(currentCustomers);
      }
    }

    // Double-Entry Accounting Entry
    const journalLines = [];

    if (stdInvoiceType === 'cash') {
      if (stdPaymentMethod === 'card') {
        journalLines.push({
          accountId: 'acc-1220002',
          accountCode: '1220002',
          accountName: 'الحساب البنكي الجاري (شبكة / نقاط بيع)',
          debit: stdGrandTotal,
          credit: 0,
          note: `تحصيل شبكة فاتورة مبيعات نقدية عادية ${invoiceNum}`,
        });
      } else {
        journalLines.push({
          accountId: 'acc-1220001',
          accountCode: '1220001',
          accountName: 'صندوق الكاشير الرئيسي',
          debit: stdGrandTotal,
          credit: 0,
          note: `تحصيل نقدي فاتورة مبيعات نقدية عادية ${invoiceNum}`,
        });
      }

      journalLines.push({
        accountId: 'acc-4110001',
        accountCode: '4110001',
        accountName: 'إيراد مبيعات الأدوية النقدية',
        debit: 0,
        credit: stdGrandTotal,
        note: `إثبات إيراد مبيعات نقدية عادية فاتورة ${invoiceNum}`,
      });
    } else {
      // Credit
      journalLines.push({
        accountId: selectedCust!.accountId,
        accountCode: selectedCust!.accountId,
        accountName: `العميل: ${selectedCust!.name}`,
        debit: stdGrandTotal,
        credit: 0,
        note: `استحقاق مبيعات آجلة فاتورة ${invoiceNum}`,
      });

      journalLines.push({
        accountId: 'acc-4110002',
        accountCode: '4110002',
        accountName: 'إيراد مبيعات الأدوية الآجلة',
        debit: 0,
        credit: stdGrandTotal,
        note: `إثبات إيراد مبيعات آجلة فاتورة ${invoiceNum}`,
      });
    }

    // COGS
    if (totalCostOfGoodsSold > 0) {
      journalLines.push({
        accountId: 'acc-5110001',
        accountCode: '5110001',
        accountName: 'تكلفة مبيعات الأدوية المصروفة',
        debit: totalCostOfGoodsSold,
        credit: 0,
        note: `تكلفة البضاعة المباعة لفاتورة ${invoiceNum}`,
      });
      journalLines.push({
        accountId: 'acc-1230001',
        accountCode: '1230001',
        accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
        debit: 0,
        credit: totalCostOfGoodsSold,
        note: `خصم مخزون مبيعات فاتورة ${invoiceNum}`,
      });
    }

    const journalEntry: JournalEntry = {
      id: journalId,
      entryNumber: `JE-SAL-${Date.now().toString().slice(-4)}`,
      date: stdInvoiceDate,
      description: `قيد فاتورة مبيعات عادية رقم ${invoiceNum} - ${stdInvoiceType === 'credit' ? selectedCust?.name : 'نقداً'}`,
      referenceType: 'sales',
      referenceId: invoiceId,
      lines: journalLines,
      totalDebit: stdGrandTotal + totalCostOfGoodsSold,
      totalCredit: stdGrandTotal + totalCostOfGoodsSold,
      userId: 'user-pharmacist',
      createdAt: new Date().toISOString(),
    };

    db.addJournalEntry(journalEntry);

    // Save Sales Invoice
    const newInvoice: SalesInvoice = {
      id: invoiceId,
      invoiceNumber: invoiceNum,
      customerId: stdInvoiceType === 'credit' ? selectedCust!.id : (selectedCust?.id || 'cust-cash'),
      warehouseId: stdWarehouseId,
      invoiceType: stdInvoiceType,
      paymentMethod: stdInvoiceType === 'credit' ? 'credit' : stdPaymentMethod,
      invoiceDate: stdInvoiceDate,
      subtotal: stdSubtotal,
      taxTotal: 0,
      discountTotal: Number(stdDiscountTotal),
      grandTotal: stdGrandTotal,
      notes: stdNotes.trim() || (stdInvoiceType === 'credit' ? 'فاتورة مبيعات عادية آجلة' : 'فاتورة مبيعات عادية نقدية'),
      userId: 'user-pharmacist',
      journalEntryId: journalId,
      createdAt: new Date().toISOString(),
      items: salesItems,
    };

    const currentInvoices = db.getSalesInvoices();
    currentInvoices.unshift(newInvoice);
    db.saveSalesInvoices(currentInvoices);

    onDataUpdated();
    setSelectedInvoice(newInvoice);
    setStdItems([]);
    setStdDiscountTotal(0);
    setStdNotes('');
    setStdReferenceNumber('');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <ShoppingCart className="w-6 h-6 text-emerald-600" />
              قسم المبيعات ونقاط البيع والفواتير
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              إدارة الفواتير السريعة اليومية (POS)، إنشاء فواتير مبيعات عادية (نقد وآجل)، وصرف الأدوية برقم الرف وتوليد القيود المزدوجة آلياً.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Primary Action Button: Create Standard Sales Invoice (Like Purchases) */}
            <button
              onClick={() => {
                setActiveTab('new_standard_invoice');
                if (stdItems.length === 0) addStdItemRow();
              }}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              إنشاء فاتورة عادية (آجل / نقد)
            </button>

            <button
              onClick={() => setShowCustomerModal(true)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              <Users className="w-4 h-4 text-slate-600" />
              + عميل جديد
            </button>
          </div>
        </div>

        {/* Tab switcher: POS, Standard Invoice, Invoices Log, Customers Directory */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <button
            onClick={() => setActiveTab('pos')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'pos'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShoppingCart className="w-4 h-4" />
            فاتورة المبيعات السريعة (POS اليومية)
            <span className="text-[10px] font-normal bg-emerald-800/60 px-1.5 py-0.2 rounded-md">
              العميل النقدي
            </span>
          </button>

          <button
            onClick={() => {
              setActiveTab('new_standard_invoice');
              if (stdItems.length === 0) addStdItemRow();
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'new_standard_invoice'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            إنشاء فاتورة عادية (آجل / نقد)
          </button>

          <button
            onClick={() => setActiveTab('invoices')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            سجل فواتير المبيعات ({salesInvoices.length})
          </button>

          <button
            onClick={() => setActiveTab('customers')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer ${
              activeTab === 'customers'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            دليل العملاء والحسابات ({customers.length})
          </button>

          <button
            onClick={() => setActiveTab('gemini_ai')}
            className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 border border-emerald-300 ${
              activeTab === 'gemini_ai'
                ? 'bg-gradient-to-r from-emerald-800 to-teal-700 text-white shadow-xs'
                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
            مساعد جيميني الذكي للفواتير ✨
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 0: GEMINI AI ORDER & PRESCRIPTION ASSISTANT                           */}
      {/* ========================================================================= */}
      {activeTab === 'gemini_ai' && (
        <div className="space-y-4">
          <GeminiOrderAssistant
            products={products}
            batches={batches}
            customers={customers}
            suppliers={[]}
            warehouses={warehouses}
            shelves={shelves}
            currentUser={{ id: 'u1', name: 'الكاشير', role: 'admin' }}
            onDataUpdated={onDataUpdated}
            onTransferToSales={handleTransferFromGemini}
          />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: FAST DAILY POS INVOICE (تسجيل نقداً باسم العميل النقدي تلقائياً)   */}
      {/* ========================================================================= */}
      {activeTab === 'pos' && (
        <div className="space-y-4">
          {/* POS Subheader Banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-right">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs font-bold text-emerald-900">
                وضع نقطة البيع السريعة اليومية: تُقفل الفاتورة فوراً كنقدية وتُسجل مباشرة باسم{' '}
                <strong className="underline decoration-emerald-500">«العميل النقدي»</strong> في قيود اليومية.
              </span>
            </div>
            <button
              onClick={() => {
                setActiveTab('new_standard_invoice');
                if (stdItems.length === 0) addStdItemRow();
              }}
              className="text-xs text-emerald-800 hover:text-emerald-950 font-bold underline cursor-pointer flex items-center gap-1"
            >
              هل تريد بيعاً آجلاً على حساب عميل؟ افتح فاتورة عادية (آجل / نقد) ←
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Product Selector (7 cols) */}
            <div className="lg:col-span-7 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-emerald-600" />
                  صرف الأدوية السريع (باركود أو بالاسم)
                </h3>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-500 font-bold">المخزن:</label>
                  <select
                    value={selectedWarehouseId}
                    onChange={(e) => setSelectedWarehouseId(e.target.value)}
                    className="px-2 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 font-bold text-slate-800"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Quick search input with Voice Recognition & Hybrid Scoring */}
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                <input
                  type="text"
                  autoFocus
                  placeholder="امسح الباركود، اكتب، أو انطق اسم الدواء (مثال: ابوقرن، بنادول الاحمر، اوجمنتين...)"
                  value={itemSearch}
                  onChange={(e) => setItemSearch(e.target.value)}
                  className="w-full pr-9 pl-11 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (isPosListening) {
                      stopPosListening();
                    } else {
                      startPosListening('ar-SA');
                    }
                  }}
                  className={`absolute left-2.5 p-1.5 rounded-lg transition-all cursor-pointer ${
                    isPosListening
                      ? 'bg-rose-500 text-white animate-pulse shadow-xs'
                      : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-200/60'
                  }`}
                  title={isPosListening ? 'جارٍ الاستماع بالصوت... انقر للإيقاف' : 'البحث والتنبؤ الصوتي المباشر'}
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              {/* Listening notification if active */}
              {isPosListening && (
                <div className="bg-rose-50 border border-rose-200 text-rose-800 text-[11px] p-2 rounded-xl flex items-center justify-between animate-pulse">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                    <span>الميكروفون نشط: تفضل بنطق اسم الدواء أو اسمه الدارج (مثال: "ابوقرن" أو "بنادول")...</span>
                  </div>
                  <button
                    type="button"
                    onClick={stopPosListening}
                    className="text-xs font-bold text-rose-700 hover:text-rose-900 underline cursor-pointer"
                  >
                    إيقاف
                  </button>
                </div>
              )}

              {/* Products Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[480px] overflow-y-auto p-1">
                {scoredPosProducts.length === 0 ? (
                  <div className="col-span-2 text-center py-10 text-slate-400 text-xs">
                    لم يتم العثور على أدوية تطابق «{itemSearch}»
                  </div>
                ) : (
                  scoredPosProducts.map((scoredItem) => {
                    const prod = scoredItem.product;
                    const bestBatch = getBestBatch(prod.id, selectedWarehouseId);
                    const shelf = shelves.find((s) => s.id === bestBatch?.shelfId || s.id === prod.defaultShelfId);
                    const isAvailable = bestBatch && bestBatch.quantity > 0;

                    return (
                      <div
                        key={prod.id}
                        onClick={() => isAvailable && handleAddToCart(prod)}
                        className={`p-3.5 rounded-xl border transition text-right cursor-pointer flex flex-col justify-between ${
                          isAvailable
                            ? 'border-slate-200 bg-white hover:border-emerald-500 hover:shadow-xs hover:bg-emerald-50/20'
                            : 'border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-1 mb-1">
                            <span className="font-bold text-xs text-slate-900 leading-tight">
                              {prod.tradeName}
                            </span>
                            <span className="font-mono font-bold text-xs text-emerald-700 shrink-0">
                              {prod.salePrice} ريال
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono mb-1">{prod.scientificName}</div>

                          {/* Common names or match reason indicator */}
                          {scoredItem.matchReason && (
                            <div className="flex items-center gap-1 mb-1 text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.5 rounded font-medium w-fit">
                              <Tag className="w-2.5 h-2.5 text-amber-600" />
                              <span>{scoredItem.matchReason}</span>
                            </div>
                          )}
                          {!scoredItem.matchReason && prod.commonNames && (
                            <div className="text-[10px] text-slate-400 truncate mb-1">
                              شائع: {prod.commonNames}
                            </div>
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                          {/* Prominent Shelf Indicator */}
                          <div className="flex items-center gap-1.5">
                            <span className="bg-indigo-600 text-white font-mono font-black text-[11px] px-2 py-0.5 rounded shadow-2xs">
                              الرف: {shelf?.code || '—'}
                            </span>
                            {bestBatch && (
                              <span className="text-[10px] text-slate-400 font-mono">
                                انتهاء: {bestBatch.expiryDate.slice(2, 7)}
                              </span>
                            )}
                          </div>

                          {/* Stock badge */}
                          <span
                            className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${
                              isAvailable ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {isAvailable ? `متاح: ${bestBatch.quantity}` : 'نافد'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right: Cart & Quick Cash Checkout (5 cols) */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-emerald-600" />
                  سلة الفاتورة السريعة
                </h3>
                <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full font-mono">
                  {cart.length} أصناف
                </span>
              </div>

              {/* Fixed Customer Banner for POS & Payment Type */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">العميل المسجل عليه</label>
                  <div className="px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 text-emerald-950 font-bold flex items-center justify-between">
                    <span>العميل النقدي</span>
                    <span className="text-[9px] bg-emerald-200/80 text-emerald-900 px-1 py-0.2 rounded">تلقائي</span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">طريقة الدفع النقدي</label>
                  <select
                    value={posPaymentType}
                    onChange={(e) => setPosPaymentType(e.target.value as 'cash' | 'card')}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-900"
                  >
                    <option value="cash">نقداً (صندوق الكاشير)</option>
                    <option value="card">شبكة / مدى / بطاقة بنكية</option>
                  </select>
                </div>
              </div>

              {/* Cart items list */}
              <div className="space-y-2 max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-xl p-2 bg-slate-50/50">
                {cart.length === 0 ? (
                  <div className="p-8 text-center text-slate-400 text-xs">
                    السلة فارغة. اضغط على الأدوية بالجهة المقابلة لصرفها فوراً.
                  </div>
                ) : (
                  cart.map((item, idx) => (
                    <div key={idx} className="pt-2 first:pt-0">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-900">{item.product.tradeName}</span>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mt-0.5">
                            <span className="bg-indigo-100 text-indigo-800 px-1.5 py-0.2 rounded font-mono font-bold">
                              {item.shelf?.code || 'رف غير محدد'}
                            </span>
                            <span>تشغيلة: {item.batch.batchNumber}</span>
                            <span className="text-amber-700">انتهاء: {item.batch.expiryDate}</span>
                          </div>
                        </div>

                        <button
                          onClick={() => removeFromCart(idx)}
                          className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between mt-2 pt-1 border-t border-slate-200/40">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateCartQuantity(idx, item.quantity - 1)}
                            className="w-6 h-6 bg-white border border-slate-200 rounded text-slate-700 font-bold hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold text-xs px-2">{item.quantity}</span>
                          <button
                            onClick={() => updateCartQuantity(idx, item.quantity + 1)}
                            className="w-6 h-6 bg-white border border-slate-200 rounded text-slate-700 font-bold hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>

                        <div className="font-mono text-xs">
                          <span className="text-slate-400 text-[10px] ml-1">
                            ({item.unitPrice} × {item.quantity})
                          </span>
                          <strong className="text-slate-900">{item.total.toFixed(2)} ريال</strong>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Discount and Summary */}
              <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">مجموع الأصناف:</span>
                  <span className="font-mono font-bold text-slate-900">{posSubtotal.toFixed(2)} ريال</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">خصم نقدي إضافي:</span>
                  <input
                    type="number"
                    min={0}
                    value={posDiscountTotal}
                    onChange={(e) => setPosDiscountTotal(Number(e.target.value))}
                    className="w-24 px-2 py-1 text-xs rounded border border-slate-200 font-mono text-left"
                  />
                </div>

                <div className="flex items-center justify-between text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>المبلغ المستحق نقداً:</span>
                  <span className="font-mono text-emerald-700 text-lg">{posGrandTotal.toFixed(2)} ريال</span>
                </div>
              </div>

              {/* Quick Checkout Button */}
              <button
                onClick={handlePosCheckout}
                disabled={cart.length === 0}
                className={`w-full py-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                  cart.length > 0
                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                إقفال الفاتورة نقدياً باسم العميل النقدي (F10)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: STANDARD SALES INVOICE (إنشاء فاتورة عادية آجل ونقد مثل المشتروات)  */}
      {/* ========================================================================= */}
      {activeTab === 'new_standard_invoice' && (
        <form onSubmit={handleSaveStandardInvoice} className="space-y-6 text-right">
          {/* Header Card (رأس الفاتورة العادية مطابق لنظام المشتروات) */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                رأس فاتورة المبيعات العادية (تحديد نوع الفاتورة: آجل / نقد، العميل، المخزن، وطريقة السداد)
              </h3>
              <span className="text-xs bg-slate-100 text-slate-700 font-mono font-bold px-2.5 py-1 rounded-lg">
                فاتورة رقم: INV-{new Date().getFullYear()}-XXXXX
              </span>
            </div>

            {/* Type selector: Credit vs Cash */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-700">نوع الفاتورة:</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setStdInvoiceType('credit');
                      setStdPaymentMethod('credit');
                      // If was on cash-cust, set to first registered customer
                      if (stdCustomerId === 'cust-cash') {
                        const firstAccCust = customers.find((c) => c.id !== 'cust-cash');
                        if (firstAccCust) setStdCustomerId(firstAccCust.id);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      stdInvoiceType === 'credit'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    فاتورة آجلة (على الحساب)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStdInvoiceType('cash');
                      setStdPaymentMethod('cash');
                      setStdCustomerId('cust-cash');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                      stdInvoiceType === 'cash'
                        ? 'bg-emerald-700 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    فاتورة نقدية (تحصيل فوري)
                  </button>
                </div>
              </div>

              {stdInvoiceType === 'credit' ? (
                <span className="text-xs font-bold text-amber-800 bg-amber-100/80 px-2.5 py-1 rounded-lg">
                  سيتم ترحيل المبلغ مديونية على حساب العميل التحليلي في شجرة الحسابات (121)
                </span>
              ) : (
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100/80 px-2.5 py-1 rounded-lg">
                  سيتم ترحيل المبلغ إيراداً نقدياً فورياً لحساب الصندوق الرئيسي أو البنك
                </span>
              )}
            </div>

            {/* Inputs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {/* Customer Selector */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    العميل {stdInvoiceType === 'credit' && <span className="text-rose-500">*</span>}
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowCustomerModal(true)}
                    className="text-[11px] text-emerald-700 font-bold hover:underline"
                  >
                    + عميل جديد
                  </button>
                </div>
                <select
                  required
                  value={stdCustomerId}
                  onChange={(e) => setStdCustomerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold"
                >
                  {stdInvoiceType === 'cash' && (
                    <option value="cust-cash">العميل النقدي (مبيعات مباشرة)</option>
                  )}
                  {customers
                    .filter((c) => (stdInvoiceType === 'credit' ? c.id !== 'cust-cash' : true))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.id !== 'cust-cash' && `(رصيده: ${c.currentBalance} ريال)`}
                      </option>
                    ))}
                </select>
              </div>

              {/* Warehouse Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المستودع المصروف منه</label>
                <select
                  value={stdWarehouseId}
                  onChange={(e) => setStdWarehouseId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-medium"
                >
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">طريقة الدفع</label>
                {stdInvoiceType === 'credit' ? (
                  <div className="px-3 py-2 text-xs rounded-xl border border-amber-200 bg-amber-50 text-amber-900 font-bold">
                    آجل (على ذمة حساب العميل)
                  </div>
                ) : (
                  <select
                    value={stdPaymentMethod}
                    onChange={(e) => setStdPaymentMethod(e.target.value as 'cash' | 'card')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-bold text-slate-900"
                  >
                    <option value="cash">نقداً (صندوق الكاشير 1220001)</option>
                    <option value="card">شبكة / بطاقة بنكية (1220002)</option>
                  </select>
                )}
              </div>

              {/* Invoice Date */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الفاتورة</label>
                <input
                  type="date"
                  value={stdInvoiceDate}
                  onChange={(e) => setStdInvoiceDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-mono"
                />
              </div>

              {/* Reference Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم مرجع الفاتورة / أمر الصرف</label>
                <input
                  type="text"
                  placeholder="مثال: REF-SO-892"
                  value={stdReferenceNumber}
                  onChange={(e) => setStdReferenceNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono"
                />
              </div>

              {/* Additional Discount */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الخصم الممنوح الإجمالي (ريال)</label>
                <input
                  type="number"
                  min={0}
                  value={stdDiscountTotal}
                  onChange={(e) => setStdDiscountTotal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 font-mono font-bold text-slate-800"
                />
              </div>

              {/* Notes */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات الفاتورة</label>
                <input
                  type="text"
                  placeholder="رقم الوصفة الطبية، شروط السداد، أو اسم المستلم..."
                  value={stdNotes}
                  onChange={(e) => setStdNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200"
                />
              </div>
            </div>

            {/* Credit Limit Alert Banner */}
            {stdInvoiceType === 'credit' && (
              (() => {
                const c = customers.find((cust) => cust.id === stdCustomerId);
                if (c && c.creditLimit > 0 && c.currentBalance + stdGrandTotal > c.creditLimit) {
                  return (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        <strong>تنبيه ائتماني:</strong> إجمالي مديونية العميل الحالية ({c.currentBalance} ريال) بالإضافة لهذه الفاتورة ({stdGrandTotal} ريال) ستتجاوز السقف الائتماني المحدد له ({c.creditLimit} ريال).
                      </span>
                    </div>
                  );
                }
                return null;
              })()
            )}
          </div>

          {/* Items Table Card (مطابق لجدول بنود المشتروات مع تكييفه للمبيعات والرفوف) */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  جدول بنود فاتورة المبيعات (اختيار الصنف، الدفعة، الرف، والكميات)
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  يتم جلب سعر البيع وموقع الرف والتشغيلة تلقائياً مع إمكانية تعديل السعر والكمية.
                </p>
              </div>

              <button
                type="button"
                onClick={() => addStdItemRow()}
                className="px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-4 h-4" />
                + إضافة سطر صنف
              </button>
            </div>

            {/* Quick Smart Voice & Text Item Insertion */}
            <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex flex-wrap items-center gap-3">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                <span>إدراج صنف سريع بالبحث الذكي أو الصوت:</span>
              </div>
              <div className="flex-1 min-w-[240px] relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5" />
                <input
                  type="text"
                  placeholder="ابحث بالاسم التجاري، الشائع (مثال: ابوقرن، بنادول)، أو انطق..."
                  value={stdQuickSearch}
                  onChange={(e) => setStdQuickSearch(e.target.value)}
                  className="w-full pr-8 pl-10 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-emerald-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (isStdListening) {
                      stopStdListening();
                    } else {
                      startStdListening('ar-SA');
                    }
                  }}
                  className={`absolute left-1.5 p-1 rounded transition ${
                    isStdListening ? 'bg-rose-500 text-white animate-pulse' : 'text-slate-400 hover:text-slate-700'
                  }`}
                  title={isStdListening ? 'إيقاف الاستماع' : 'البحث والتنبؤ الصوتي'}
                >
                  <Mic className="w-3.5 h-3.5" />
                </button>
              </div>
              {stdQuickResults.length > 0 && stdQuickSearch && (
                <div className="w-full flex items-center gap-1.5 flex-wrap pt-1.5 border-t border-slate-200">
                  <span className="text-[11px] text-slate-500 font-bold">النتائج المتوقعة (اضغط للإضافة للفاتورة فوراً):</span>
                  {stdQuickResults.slice(0, 4).map((r) => (
                    <button
                      key={r.product.id}
                      type="button"
                      onClick={() => {
                        addStdItemRow(r.product);
                        setStdQuickSearch('');
                      }}
                      className="px-2.5 py-1 bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 border border-slate-200 hover:border-emerald-300 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer shadow-2xs transition"
                    >
                      <Plus className="w-3 h-3 text-emerald-600" />
                      <span className="font-bold">{r.product.tradeName}</span>
                      {r.matchReason && (
                        <span className="text-[9px] bg-amber-100 text-amber-900 px-1 rounded font-bold">
                          {r.matchReason}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200">
                    <th className="p-2.5 text-center">#</th>
                    <th className="p-2.5 min-w-[220px]">الدواء / الصنف</th>
                    <th className="p-2.5 min-w-[150px]">التشغيلة (Batch) والصلاحية</th>
                    <th className="p-2.5 min-w-[120px]">مكان الرف</th>
                    <th className="p-2.5 min-w-[80px]">المتاح</th>
                    <th className="p-2.5 min-w-[90px]">الكمية المطلوبة</th>
                    <th className="p-2.5 min-w-[100px]">سعر البيع</th>
                    <th className="p-2.5 min-w-[90px]">خصم البند</th>
                    <th className="p-2.5 min-w-[110px]">الإجمالي</th>
                    <th className="p-2.5 text-center">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stdItems.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400">
                        لا توجد بنود مضافة بعد. اضغط على زر "+ إضافة صنف للفاتورة" أعلاه.
                      </td>
                    </tr>
                  ) : (
                    stdItems.map((item, idx) => {
                      const availBatches = batches.filter(
                        (b) => b.productId === item.productId && b.warehouseId === stdWarehouseId && b.quantity > 0
                      );
                      const currentShelf = shelves.find((s) => s.id === item.shelfId);

                      return (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2 text-center font-mono text-slate-400">{idx + 1}</td>

                          {/* Product select */}
                          <td className="p-2">
                            <select
                              value={item.productId}
                              onChange={(e) => updateStdItem(idx, 'productId', e.target.value)}
                              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold text-slate-900"
                            >
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.tradeName} ({p.unit})
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* Batch selector */}
                          <td className="p-2">
                            <select
                              value={item.batchId}
                              onChange={(e) => updateStdItem(idx, 'batchId', e.target.value)}
                              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                            >
                              {availBatches.length === 0 ? (
                                <option value="">نافد من المخزن</option>
                              ) : (
                                availBatches.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.batchNumber} (تنتهي: {b.expiryDate})
                                  </option>
                                ))
                              )}
                            </select>
                          </td>

                          {/* Shelf Code Badge */}
                          <td className="p-2">
                            <span className="bg-indigo-600 text-white font-mono font-bold text-[11px] px-2 py-0.5 rounded shadow-2xs block text-center">
                              {currentShelf?.code || 'غير محدد'}
                            </span>
                          </td>

                          {/* Available Stock */}
                          <td className="p-2 font-mono text-center font-bold text-slate-600">
                            {item.availableStock}
                          </td>

                          {/* Quantity */}
                          <td className="p-2">
                            <input
                              type="number"
                              min={1}
                              max={item.availableStock || 9999}
                              value={item.quantity}
                              onChange={(e) => updateStdItem(idx, 'quantity', Math.max(1, Number(e.target.value)))}
                              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono font-bold text-center"
                            />
                          </td>

                          {/* Unit Sale Price */}
                          <td className="p-2">
                            <input
                              type="number"
                              step="0.1"
                              min={0}
                              value={item.unitPrice}
                              onChange={(e) => updateStdItem(idx, 'unitPrice', Number(e.target.value))}
                              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono text-left font-bold"
                            />
                          </td>

                          {/* Item Discount */}
                          <td className="p-2">
                            <input
                              type="number"
                              min={0}
                              value={item.discount}
                              onChange={(e) => updateStdItem(idx, 'discount', Number(e.target.value))}
                              className="w-full px-2 py-1.5 text-xs rounded-lg border border-slate-200 font-mono text-left"
                            />
                          </td>

                          {/* Total */}
                          <td className="p-2 font-mono font-bold text-emerald-800 text-left">
                            {item.total.toFixed(2)} ريال
                          </td>

                          {/* Delete Action */}
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeStdItemRow(idx)}
                              className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition cursor-pointer"
                              title="حذف البند"
                            >
                              <Trash2 className="w-4 h-4" />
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

          {/* Bottom Card: Totals & Double-Entry Accounting Impact */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Accounting Entry Preview (7 cols) */}
            <div className="lg:col-span-7 bg-slate-900 text-white rounded-2xl p-5 shadow-xs text-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="font-bold flex items-center gap-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  معاينة القيد المحاسبي المزدوج التلقائي (Double-Entry Posting)
                </span>
                <span className="text-[10px] text-slate-400 font-mono">الترحيل الفوري لشجرة الحسابات</span>
              </div>

              <div className="space-y-1.5 font-mono text-[11px]">
                {stdInvoiceType === 'credit' ? (
                  <>
                    <div className="flex justify-between text-emerald-400">
                      <span>من حـ/ العميل: {customers.find((c) => c.id === stdCustomerId)?.name || 'العميل'}</span>
                      <span>{stdGrandTotal.toFixed(2)} ريال (مدين)</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>إلى حـ/ إيراد مبيعات الأدوية الآجلة (4110002)</span>
                      <span>{stdGrandTotal.toFixed(2)} ريال (دائن)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-emerald-400">
                      <span>من حـ/ {stdPaymentMethod === 'card' ? 'البنك / نقاط بيع شبكة (1220002)' : 'صندوق الكاشير الرئيسي (1220001)'}</span>
                      <span>{stdGrandTotal.toFixed(2)} ريال (مدين)</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>إلى حـ/ إيراد مبيعات الأدوية النقدية (4110001)</span>
                      <span>{stdGrandTotal.toFixed(2)} ريال (دائن)</span>
                    </div>
                  </>
                )}
                <div className="pt-1 border-t border-slate-800 text-slate-400 flex justify-between text-[10px]">
                  <span>بالإضافة لقيد إثبات تكلفة البضاعة المباعة (COGS) وخصم المخزون (1230001) تلقائياً</span>
                </div>
              </div>
            </div>

            {/* Invoice Totals & Submit (5 cols) */}
            <div className="lg:col-span-5 bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right space-y-3">
              <div className="flex justify-between text-xs text-slate-600">
                <span>مجموع البنود قبل الخصم:</span>
                <span className="font-mono font-bold text-slate-900">{stdSubtotal.toFixed(2)} ريال</span>
              </div>

              {Number(stdDiscountTotal) > 0 && (
                <div className="flex justify-between text-xs text-rose-600">
                  <span>الخصم الإجمالي:</span>
                  <span className="font-mono font-bold">-{Number(stdDiscountTotal).toFixed(2)} ريال</span>
                </div>
              )}

              <div className="flex justify-between items-center text-base font-black text-slate-900 pt-2 border-t border-slate-200">
                <span>الصافي المطلوب:</span>
                <span className="font-mono text-emerald-700 text-xl">{stdGrandTotal.toFixed(2)} ريال</span>
              </div>

              <div className="pt-3 flex gap-2">
                <button
                  type="submit"
                  disabled={stdItems.length === 0}
                  className={`flex-1 py-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                    stdItems.length > 0
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  حفظ واعتماد فاتورة المبيعات
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStdItems([]);
                    setActiveTab('pos');
                  }}
                  className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: SALES INVOICES LOG (سجل فواتير المبيعات الشامل)                     */}
      {/* ========================================================================= */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden text-right">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              <input
                type="text"
                placeholder="ابحث برقم الفاتورة أو اسم العميل..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50"
              />
            </div>

            {/* Invoice Filter pills */}
            <div className="flex items-center gap-1.5 text-xs">
              <button
                onClick={() => setInvoiceTypeFilter('all')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  invoiceTypeFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                جميع الفواتير ({salesInvoices.length})
              </button>
              <button
                onClick={() => setInvoiceTypeFilter('pos')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  invoiceTypeFilter === 'pos'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                سريعة POS ({salesInvoices.filter((i) => i.invoiceNumber.startsWith('POS-') || i.customerId === 'cust-cash').length})
              </button>
              <button
                onClick={() => setInvoiceTypeFilter('credit')}
                className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
                  invoiceTypeFilter === 'credit'
                    ? 'bg-amber-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                فواتير آجلة ({salesInvoices.filter((i) => i.invoiceType === 'credit').length})
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-900 text-white font-bold">
                  <th className="p-3">رقم الفاتورة</th>
                  <th className="p-3">نوع الفاتورة</th>
                  <th className="p-3">العميل</th>
                  <th className="p-3">التاريخ</th>
                  <th className="p-3">طريقة الدفع</th>
                  <th className="p-3">عدد الأصناف</th>
                  <th className="p-3 font-mono">الإجمالي</th>
                  <th className="p-3 text-center">معاينة / طباعة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-400">
                      لا توجد فواتير مبيعات مسجلة حتى الآن
                    </td>
                  </tr>
                ) : (
                  salesInvoices
                    .filter((inv) => {
                      if (invoiceTypeFilter === 'pos') {
                        return inv.invoiceNumber.startsWith('POS-') || inv.customerId === 'cust-cash';
                      }
                      if (invoiceTypeFilter === 'credit') {
                        return inv.invoiceType === 'credit';
                      }
                      if (invoiceTypeFilter === 'cash') {
                        return inv.invoiceType === 'cash';
                      }
                      return true;
                    })
                    .filter(
                      (inv) =>
                        inv.invoiceNumber.includes(searchFilter) ||
                        customers.find((c) => c.id === inv.customerId)?.name.includes(searchFilter)
                    )
                    .map((inv) => {
                      const cust = customers.find((c) => c.id === inv.customerId);
                      const isPos = inv.invoiceNumber.startsWith('POS-') || inv.notes?.includes('POS') || inv.customerId === 'cust-cash';

                      return (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isPos
                                  ? 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                                  : inv.invoiceType === 'credit'
                                  ? 'bg-amber-100 text-amber-900 border border-amber-200'
                                  : 'bg-blue-100 text-blue-900 border border-blue-200'
                              }`}
                            >
                              {isPos ? 'سريعة (POS)' : inv.invoiceType === 'credit' ? 'عادية (آجل)' : 'عادية (نقد)'}
                            </span>
                          </td>
                          <td className="p-3 font-bold text-slate-800">
                            {cust?.name || (inv.customerId === 'cust-cash' ? 'العميل النقدي' : 'عميل عام')}
                          </td>
                          <td className="p-3 font-mono text-slate-500">{inv.invoiceDate}</td>
                          <td className="p-3">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                inv.paymentMethod === 'credit'
                                  ? 'bg-amber-100 text-amber-900'
                                  : inv.paymentMethod === 'card'
                                  ? 'bg-sky-100 text-sky-900'
                                  : 'bg-emerald-100 text-emerald-900'
                              }`}
                            >
                              {inv.paymentMethod === 'credit' ? 'آجل' : inv.paymentMethod === 'card' ? 'شبكة' : 'نقداً'}
                            </span>
                          </td>
                          <td className="p-3 font-mono">{inv.items.length} أصناف</td>
                          <td className="p-3 font-mono font-bold text-emerald-800 text-sm">
                            {inv.grandTotal.toLocaleString('ar-SA')} ريال
                          </td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => setSelectedInvoice(inv)}
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-lg transition cursor-pointer"
                              title="عرض وطباعة الفاتورة"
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

      {/* ========================================================================= */}
      {/* TAB 4: CUSTOMERS DIRECTORY (دليل العملاء والحسابات)                        */}
      {/* ========================================================================= */}
      {activeTab === 'customers' && (
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" />
                دليل العملاء والحسابات التحليلية
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                كل عميل مرتبط بحساب تحليلي (مستوى 4) في شجرة الحسابات ضمن الأصول المتداولة (121 - العملاء والتجار).
              </p>
            </div>
            <button
              onClick={() => setShowCustomerModal(true)}
              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              إضافة عميل جديد
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-4">
            {customers.map((c) => {
              const acc = accounts.find((a) => a.id === c.accountId || a.code === c.accountId);
              const isCashCust = c.id === 'cust-cash';

              return (
                <div
                  key={c.id}
                  className={`p-4 rounded-xl border transition space-y-2 ${
                    isCashCust
                      ? 'border-emerald-300 bg-emerald-50/50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      {c.name}
                      {isCashCust && (
                        <span className="text-[10px] bg-emerald-200 text-emerald-900 px-1.5 py-0.2 rounded font-bold">
                          نقدي عام
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[10px] bg-blue-100 text-blue-800 px-2 py-0.5 rounded font-bold">
                      {acc?.code || '121xxxx'}
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 space-y-1">
                    <div>
                      الهاتف: <span className="font-mono">{c.phone}</span>
                    </div>
                    {c.address && <div className="text-[11px] text-slate-400">{c.address}</div>}
                    {!isCashCust && (
                      <div>
                        الحد الائتماني: <span className="font-mono">{c.creditLimit} ريال</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between font-mono">
                    <span className="text-xs text-slate-500">
                      {isCashCust ? 'حالة الحساب:' : 'الرصيد المدين (مستحق):'}
                    </span>
                    <span className="font-bold text-emerald-800 text-sm">
                      {isCashCust ? 'تسوية فورية' : `${c.currentBalance.toLocaleString('ar-SA')} ريال`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* New Customer Modal */}
      {showCustomerModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600" />
                إضافة عميل وربطه بشجرة الحسابات
              </h3>
              <button
                onClick={() => setShowCustomerModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-3 my-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم العميل / الصيدلية / المستشفى <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شركة التجار المتحدين"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
                  <input
                    type="text"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الحد الائتماني (ريال)</label>
                  <input
                    type="number"
                    min={0}
                    value={cCreditLimit}
                    onChange={(e) => setCCreditLimit(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">العنوان</label>
                <input
                  type="text"
                  placeholder="المدينة، الحي..."
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                />
              </div>

              <div className="p-3 bg-blue-50 rounded-xl text-[11px] text-blue-900 border border-blue-200">
                💡 سيتم إنشاء حساب تحليلي تلقائي لهذا العميل في شجرة الحسابات برمز (121xxxx) ضمن العملاء والتجار في الأصول المتداولة.
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCustomerModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  حفظ العميل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Receipt Print Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 text-right max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                فاتورة مبيعات ضريبية
              </h3>
              <button
                onClick={() => setSelectedInvoice(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* Printable Area */}
            <div id="printable-area" className="space-y-4 my-4 border border-slate-200 p-4 rounded-xl">
              <div className="text-center pb-3 border-b border-slate-200">
                <h2 className="font-black text-base text-slate-900">صيدلية الشفاء التخصصية</h2>
                <div className="text-xs text-slate-500">نظام PharmAccount المحاسبي المحلي</div>
                <div className="text-xs font-mono mt-1">الرقم الضريبي: 300123456700003</div>
              </div>

              <div className="flex justify-between text-xs font-mono text-slate-600">
                <span>رقم الفاتورة: {selectedInvoice.invoiceNumber}</span>
                <span>التاريخ: {selectedInvoice.invoiceDate}</span>
              </div>

              <div className="text-xs flex justify-between bg-slate-50 p-2 rounded-lg border border-slate-100">
                <div>
                  <span>العميل: </span>
                  <strong className="text-slate-900">
                    {customers.find((c) => c.id === selectedInvoice.customerId)?.name ||
                      (selectedInvoice.customerId === 'cust-cash' ? 'العميل النقدي' : 'عميل عام')}
                  </strong>
                </div>
                <div>
                  <span>نوع الفاتورة: </span>
                  <strong className="font-bold text-slate-900">
                    {selectedInvoice.invoiceType === 'credit'
                      ? 'آجل (على الحساب)'
                      : selectedInvoice.paymentMethod === 'card'
                      ? 'نقداً (شبكة / بطاقة)'
                      : 'نقداً (صندوق الكاشير)'}
                  </strong>
                </div>
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-200 font-bold">
                    <th className="p-1.5 text-right">الدواء</th>
                    <th className="p-1.5 text-center">الرف</th>
                    <th className="p-1.5 text-center">الكمية</th>
                    <th className="p-1.5 text-left">السعر</th>
                    <th className="p-1.5 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoice.items.map((it, idx) => {
                    const prod = products.find((p) => p.id === it.productId);
                    const sh = shelves.find((s) => s.id === it.shelfId);
                    return (
                      <tr key={idx}>
                        <td className="p-1.5 font-bold">{prod?.tradeName}</td>
                        <td className="p-1.5 text-center font-mono text-indigo-700">{sh?.code || '—'}</td>
                        <td className="p-1.5 text-center font-mono">{it.quantity}</td>
                        <td className="p-1.5 text-left font-mono">{it.unitPrice}</td>
                        <td className="p-1.5 text-left font-mono font-bold">{it.total.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="pt-2 border-t border-slate-200 text-xs space-y-1">
                <div className="flex justify-between">
                  <span>المجموع:</span>
                  <span className="font-mono">{selectedInvoice.subtotal.toFixed(2)} ريال</span>
                </div>
                {selectedInvoice.discountTotal > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>الخصم:</span>
                    <span className="font-mono">-{selectedInvoice.discountTotal.toFixed(2)} ريال</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black pt-1 border-t border-slate-200">
                  <span>الصافي:</span>
                  <span className="font-mono text-emerald-700">{selectedInvoice.grandTotal.toFixed(2)} ريال</span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-400 pt-2 border-t border-dashed">
                شكراً لتعاملكم معنا • صيدلية الشفاء التخصصية
              </div>
            </div>

            <div className="mt-4 flex justify-between">
              <button
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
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
