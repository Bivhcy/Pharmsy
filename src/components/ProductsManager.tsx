import React, { useState, useMemo } from 'react';
import {
  Pill,
  Search,
  Plus,
  Edit2,
  Trash2,
  Layers,
  Archive,
  ArrowLeftRight,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Building,
  Barcode,
  Package,
  Sparkles,
  ExternalLink,
  Mic,
  Tag,
  Wand2,
  RefreshCw,
} from 'lucide-react';
import { Product, Batch, Category, Warehouse, Shelf } from '../types';
import { db } from '../db/localDatabase';
import { searchProductsSmart } from '../utils/searchEngine';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { extractProductFromPromptWithGemini } from '../utils/geminiClient';

interface ProductsManagerProps {
  products: Product[];
  batches: Batch[];
  categories: Category[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  onDataUpdated: () => void;
  canManage: boolean;
  onNavigateToMedicalGuide?: (productId: string) => void;
}

export const ProductsManager: React.FC<ProductsManagerProps> = ({
  products,
  batches,
  categories,
  warehouses,
  shelves,
  onDataUpdated,
  canManage,
  onNavigateToMedicalGuide,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'products' | 'batches' | 'warehouses' | 'categories' | 'transfer'>('products');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'expired' | 'expiring' | 'low_stock'>('all');

  // التعرف الصوتي المباشر للبحث في الأصناف
  const { isListening, startListening, stopListening } = useSpeechRecognition((voiceText) => {
    setSearch(voiceText);
  });

  // Add / Edit Product Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // AI Autofill for product modal
  const [aiProductPrompt, setAiProductPrompt] = useState('');
  const [isExtractingWithAi, setIsExtractingWithAi] = useState(false);
  const [aiExtractSuccess, setAiExtractSuccess] = useState<string | null>(null);

  // Voice listener for the AI Autofill input in Product Modal
  const {
    isListening: isModalAiListening,
    startListening: startModalAiListening,
    stopListening: stopModalAiListening,
  } = useSpeechRecognition((voiceText) => {
    setAiProductPrompt((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
  });

  const handleRunAiProductAutofill = async () => {
    if (!aiProductPrompt.trim()) return;
    setIsExtractingWithAi(true);
    setAiExtractSuccess(null);
    try {
      const extracted = await extractProductFromPromptWithGemini(aiProductPrompt, categories);
      if (extracted.tradeName) setPTradeName(extracted.tradeName);
      if (extracted.scientificName) setPScientificName(extracted.scientificName);
      if (extracted.commonNames) setPCommonNames(extracted.commonNames);
      if (extracted.manufacturer) setPManufacturer(extracted.manufacturer);
      if (extracted.barcode) setPBarcode(extracted.barcode);
      if (extracted.unit) setPUnit(extracted.unit);
      if (extracted.subUnit) setPSubUnit(extracted.subUnit);
      if (extracted.subUnitConversion) setPConversion(extracted.subUnitConversion);
      if (extracted.costPrice) setPCostPrice(extracted.costPrice);
      if (extracted.salePrice) setPSalePrice(extracted.salePrice);
      if (extracted.reorderLevel) setPReorderLevel(extracted.reorderLevel);
      if (extracted.categoryName) {
        const matchCat = categories.find((c) => c.name.includes(extracted.categoryName!) || extracted.categoryName!.includes(c.name));
        if (matchCat) setPCategoryId(matchCat.id);
      }
      if (extracted.initialQuantity) setPInitBatchQty(extracted.initialQuantity);

      setAiExtractSuccess(`تم استخراج وتعبئة بيانات (${extracted.tradeName}) بنجاح!`);
    } catch (err: any) {
      alert(err.message || 'فشل استخراج بيانات الدواء');
    } finally {
      setIsExtractingWithAi(false);
    }
  };

  // Form states for Product
  const [pTradeName, setPTradeName] = useState('');
  const [pScientificName, setPScientificName] = useState('');
  const [pCommonNames, setPCommonNames] = useState('');
  const [pManufacturer, setPManufacturer] = useState('');
  const [pBarcode, setPBarcode] = useState('');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pUnit, setPUnit] = useState('علبة (Box)');
  const [pSubUnit, setPSubUnit] = useState('شريط (Strip)');
  const [pConversion, setPConversion] = useState(2);
  const [pCostPrice, setPCostPrice] = useState<number>(10);
  const [pSalePrice, setPSalePrice] = useState<number>(15);
  const [pReorderLevel, setPReorderLevel] = useState<number>(10);
  const [pWarehouseId, setPWarehouseId] = useState('');
  const [pShelfId, setPShelfId] = useState('');

  // Initial Batch input for new product
  const [pInitBatchNum, setPInitBatchNum] = useState('');
  const [pInitBatchExpiry, setPInitBatchExpiry] = useState('');
  const [pInitBatchQty, setPInitBatchQty] = useState<number>(20);

  // Add Batch Modal
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [selectedProductForBatch, setSelectedProductForBatch] = useState<Product | null>(null);
  const [bNumber, setBNumber] = useState('');
  const [bExpiry, setBExpiry] = useState('');
  const [bQty, setBQty] = useState<number>(10);
  const [bCost, setBCost] = useState<number>(10);
  const [bWarehouse, setBWarehouse] = useState('');
  const [bShelf, setBShelf] = useState('');

  // Stock Transfer State
  const [tProduct, setTProduct] = useState('');
  const [tBatch, setTBatch] = useState('');
  const [tFromWarehouse, setTFromWarehouse] = useState('');
  const [tFromShelf, setTFromShelf] = useState('');
  const [tToWarehouse, setTToWarehouse] = useState('');
  const [tToShelf, setTToShelf] = useState('');
  const [tQuantity, setTQuantity] = useState<number>(1);
  const [tSuccessMsg, setTSuccessMsg] = useState<string | null>(null);

  // New Category & Warehouse states
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newWhName, setNewWhName] = useState('');
  const [newWhLoc, setNewWhLoc] = useState('');
  const [newShelfCode, setNewShelfCode] = useState('');
  const [newShelfName, setNewShelfName] = useState('');
  const [newShelfWh, setNewShelfWh] = useState('');

  const now = new Date();

  // Helper calculations
  const getProductStock = (productId: string) => {
    return batches.filter((b) => b.productId === productId).reduce((acc, b) => acc + b.quantity, 0);
  };

  const getDaysUntilExpiry = (expiryDate: string) => {
    const exp = new Date(expiryDate);
    const diff = exp.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const getExpiryBadge = (expiryDate: string) => {
    const days = getDaysUntilExpiry(expiryDate);
    if (days <= 0) {
      return (
        <span className="bg-rose-100 text-rose-800 border border-rose-300 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 text-rose-600" />
          منتهي الصلاحية ({Math.abs(days)} يوم مضت)
        </span>
      );
    }
    if (days <= 60) {
      return (
        <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[10px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
          <Clock className="w-3 h-3 text-amber-600" />
          ينتهي قريباً ({days} يوم)
        </span>
      );
    }
    return (
      <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] px-2 py-0.5 rounded-full font-medium">
        ساري الصلاحية ({expiryDate})
      </span>
    );
  };

  const openAddProductModal = () => {
    setEditingProduct(null);
    setPTradeName('');
    setPScientificName('');
    setPCommonNames('');
    setPManufacturer('');
    setPBarcode(String(Math.floor(1000000000000 + Math.random() * 9000000000000)));
    setPCategoryId(categories[0]?.id || '');
    setPUnit('علبة (Box)');
    setPSubUnit('شريط (Strip)');
    setPConversion(2);
    setPCostPrice(10);
    setPSalePrice(15);
    setPReorderLevel(10);
    setPWarehouseId(warehouses[0]?.id || '');
    const firstShelf = shelves.find((s) => s.warehouseId === (warehouses[0]?.id || ''));
    setPShelfId(firstShelf?.id || '');
    setPInitBatchNum(`BATCH-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`);
    // default 1.5 year ahead
    const exp = new Date();
    exp.setMonth(exp.getMonth() + 18);
    setPInitBatchExpiry(exp.toISOString().slice(0, 10));
    setPInitBatchQty(20);
    setShowProductModal(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProduct(prod);
    setPTradeName(prod.tradeName);
    setPScientificName(prod.scientificName);
    setPCommonNames(prod.commonNames || '');
    setPManufacturer(prod.manufacturer);
    setPBarcode(prod.barcode);
    setPCategoryId(prod.categoryId);
    setPUnit(prod.unit);
    setPSubUnit(prod.subUnit || 'شريط (Strip)');
    setPConversion(prod.subUnitConversion || 1);
    setPCostPrice(prod.costPrice);
    setPSalePrice(prod.salePrice);
    setPReorderLevel(prod.reorderLevel);
    setPWarehouseId(prod.defaultWarehouseId);
    setPShelfId(prod.defaultShelfId || '');
    setShowProductModal(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pTradeName.trim()) {
      alert('يرجى إدخال اسم الصنف التجاري');
      return;
    }

    const currentProducts = [...products];

    if (editingProduct) {
      const idx = currentProducts.findIndex((p) => p.id === editingProduct.id);
      if (idx !== -1) {
        currentProducts[idx] = {
          ...currentProducts[idx],
          tradeName: pTradeName.trim(),
          scientificName: pScientificName.trim(),
          commonNames: pCommonNames.trim() || undefined,
          manufacturer: pManufacturer.trim(),
          barcode: pBarcode.trim(),
          categoryId: pCategoryId,
          unit: pUnit,
          subUnit: pSubUnit,
          subUnitConversion: pConversion,
          costPrice: Number(pCostPrice),
          salePrice: Number(pSalePrice),
          reorderLevel: Number(pReorderLevel),
          defaultWarehouseId: pWarehouseId,
          defaultShelfId: pShelfId,
        };
        db.saveProducts(currentProducts);
      }
    } else {
      const newId = `prod-${Date.now()}`;
      const newProduct: Product = {
        id: newId,
        tradeName: pTradeName.trim(),
        scientificName: pScientificName.trim(),
        commonNames: pCommonNames.trim() || undefined,
        manufacturer: pManufacturer.trim(),
        barcode: pBarcode.trim(),
        categoryId: pCategoryId,
        unit: pUnit,
        subUnit: pSubUnit,
        subUnitConversion: pConversion,
        costPrice: Number(pCostPrice),
        salePrice: Number(pSalePrice),
        reorderLevel: Number(pReorderLevel),
        taxRate: 0,
        defaultWarehouseId: pWarehouseId,
        defaultShelfId: pShelfId,
        createdAt: new Date().toISOString(),
      };
      currentProducts.push(newProduct);
      db.saveProducts(currentProducts);

      // Create initial batch if quantity > 0
      if (pInitBatchQty > 0 && pInitBatchNum && pInitBatchExpiry) {
        const currentBatches = db.getBatches();
        currentBatches.push({
          id: `batch-${Date.now()}`,
          productId: newId,
          batchNumber: pInitBatchNum.trim(),
          expiryDate: pInitBatchExpiry,
          warehouseId: pWarehouseId || warehouses[0]?.id || '',
          shelfId: pShelfId || shelves[0]?.id || '',
          quantity: Number(pInitBatchQty),
          costPrice: Number(pCostPrice),
          receivedDate: new Date().toISOString().slice(0, 10),
        });
        db.saveBatches(currentBatches);
      }
    }

    onDataUpdated();
    setShowProductModal(false);
  };

  const openAddBatchModal = (product: Product) => {
    setSelectedProductForBatch(product);
    setBNumber(`BAT-${Math.floor(1000 + Math.random() * 9000)}`);
    const d = new Date();
    d.setFullYear(d.getFullYear() + 2);
    setBExpiry(d.toISOString().slice(0, 10));
    setBQty(10);
    setBCost(product.costPrice);
    setBWarehouse(product.defaultWarehouseId);
    setBShelf(product.defaultShelfId || '');
    setShowBatchModal(true);
  };

  const handleSaveBatch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductForBatch || !bNumber || !bExpiry) {
      alert('يرجى تعبئة كافة الحقول المطلوبة');
      return;
    }

    const currentBatches = db.getBatches();
    currentBatches.push({
      id: `batch-${Date.now()}`,
      productId: selectedProductForBatch.id,
      batchNumber: bNumber.trim(),
      expiryDate: bExpiry,
      warehouseId: bWarehouse,
      shelfId: bShelf,
      quantity: Number(bQty),
      costPrice: Number(bCost),
      receivedDate: new Date().toISOString().slice(0, 10),
    });
    db.saveBatches(currentBatches);
    onDataUpdated();
    setShowBatchModal(false);
  };

  const handleExecuteTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tProduct || !tBatch || !tToWarehouse || !tToShelf || tQuantity <= 0) {
      alert('يرجى اختيار الدواء والتشغيلة والمخزن والرف المستهدف وتحديد الكمية بشكل صحيح');
      return;
    }

    const currentBatches = db.getBatches();
    const sourceBatch = currentBatches.find((b) => b.id === tBatch);
    if (!sourceBatch) {
      alert('الدفعة المحددة غير موجودة');
      return;
    }

    if (sourceBatch.quantity < tQuantity) {
      alert(`الكمية المتوفرة في هذه الدفعة (${sourceBatch.quantity}) أقل من الكمية المطلوبة للتحويل!`);
      return;
    }

    // Deduct from source batch
    sourceBatch.quantity -= Number(tQuantity);

    // Check if matching batch exists in target
    const targetBatch = currentBatches.find(
      (b) =>
        b.productId === tProduct &&
        b.batchNumber === sourceBatch.batchNumber &&
        b.warehouseId === tToWarehouse &&
        b.shelfId === tToShelf
    );

    if (targetBatch) {
      targetBatch.quantity += Number(tQuantity);
    } else {
      currentBatches.push({
        id: `batch-${Date.now()}`,
        productId: tProduct,
        batchNumber: sourceBatch.batchNumber,
        expiryDate: sourceBatch.expiryDate,
        warehouseId: tToWarehouse,
        shelfId: tToShelf,
        quantity: Number(tQuantity),
        costPrice: sourceBatch.costPrice,
        receivedDate: new Date().toISOString().slice(0, 10),
      });
    }

    // Save stock transfer audit record
    const transfers = db.getStockTransfers();
    transfers.push({
      id: `tr-${Date.now()}`,
      transferNumber: `TRF-${Date.now().toString().slice(-5)}`,
      fromWarehouseId: sourceBatch.warehouseId,
      toWarehouseId: tToWarehouse,
      date: new Date().toISOString(),
      items: [
        {
          productId: tProduct,
          batchNumber: sourceBatch.batchNumber,
          expiryDate: sourceBatch.expiryDate,
          fromShelfId: sourceBatch.shelfId,
          toShelfId: tToShelf,
          quantity: Number(tQuantity),
        },
      ],
      userId: 'user-admin',
      createdAt: new Date().toISOString(),
    });

    db.saveBatches(currentBatches);
    db.saveStockTransfers(transfers);
    onDataUpdated();
    setTSuccessMsg(`تم تحويل ${tQuantity} بنجاح إلى الرف والمخزن المستهدف!`);
    setTimeout(() => setTSuccessMsg(null), 4000);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const current = db.getCategories();
    current.push({
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      description: newCatDesc.trim(),
      color: '#10b981',
    });
    db.saveCategories(current);
    onDataUpdated();
    setNewCatName('');
    setNewCatDesc('');
  };

  const handleAddWarehouse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWhName.trim()) return;
    const current = db.getWarehouses();
    current.push({
      id: `wh-${Date.now()}`,
      name: newWhName.trim(),
      location: newWhLoc.trim() || 'الصيدلية',
      isMain: false,
    });
    db.saveWarehouses(current);
    onDataUpdated();
    setNewWhName('');
    setNewWhLoc('');
  };

  const handleAddShelf = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShelfCode.trim() || !newShelfWh) return;
    const current = db.getShelves();
    current.push({
      id: `sh-${Date.now()}`,
      warehouseId: newShelfWh,
      code: newShelfCode.trim().toUpperCase(),
      name: newShelfName.trim() || `الرف ${newShelfCode.trim().toUpperCase()}`,
    });
    db.saveShelves(current);
    onDataUpdated();
    setNewShelfCode('');
    setNewShelfName('');
  };

  // Smart hybrid search & predictive scoring
  const scoredProducts = useMemo(() => {
    return searchProductsSmart(products, search);
  }, [products, search]);

  const filteredProducts = useMemo(() => {
    return scoredProducts
      .filter((item) => {
        const p = item.product;
        const matchCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;

        const totalStock = getProductStock(p.id);
        const productBatches = batches.filter((b) => b.productId === p.id && b.quantity > 0);

        let matchStatus = true;
        if (filterStatus === 'low_stock') {
          matchStatus = totalStock <= p.reorderLevel;
        } else if (filterStatus === 'expired') {
          matchStatus = productBatches.some((b) => getDaysUntilExpiry(b.expiryDate) <= 0);
        } else if (filterStatus === 'expiring') {
          matchStatus = productBatches.some((b) => {
            const d = getDaysUntilExpiry(b.expiryDate);
            return d > 0 && d <= 60;
          });
        }

        return matchCategory && matchStatus;
      })
      .map((item) => item.product);
  }, [scoredProducts, selectedCategory, filterStatus, batches]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Pill className="w-6 h-6 text-emerald-600" />
              إدارة الأصناف، المخزون، الرفوف، وتتبع الصلاحيات
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              متابعة دقيقة للأدوية بالاسم العلمي والتجاري والباركود، تتبع تواريخ الصلاحية حسب التشغيلات، والرفوف المخصصة لسرعة الصرف.
            </p>
          </div>

          {canManage && (
            <button
              onClick={openAddProductModal}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              إضافة دواء / صنف جديد
            </button>
          )}
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-4">
          {[
            { id: 'products', label: 'دليل الأصناف والأدوية', count: products.length },
            { id: 'batches', label: 'تتبع التشغيلات والصلاحيات (Batches)', count: batches.length },
            { id: 'warehouses', label: 'المخازن والرفوف', count: shelves.length },
            { id: 'categories', label: 'المجموعات العلاجية', count: categories.length },
            { id: 'transfer', label: 'التحويل بين المخازن والرفوف' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveSubTab(tab.id as any)}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                activeSubTab === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono font-bold ${
                    activeSubTab === tab.id ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Subtab 1: Products */}
      {activeSubTab === 'products' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3 text-right">
            <div className="relative flex-1 min-w-[240px] flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
              <input
                type="text"
                placeholder="ابحث بالاسم التجاري، الشائع (مثال: ابوقرن)، العلمي، أو الباركود..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pr-9 pl-11 py-2 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 bg-slate-50/50"
              />
              <button
                type="button"
                onClick={() => {
                  if (isListening) {
                    stopListening();
                  } else {
                    startListening('ar-SA');
                  }
                }}
                className={`absolute left-2 p-1.5 rounded-lg transition-all ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse shadow-xs'
                    : 'text-slate-400 hover:text-emerald-700 hover:bg-slate-200/60'
                }`}
                title={isListening ? 'جارٍ الاستماع بالصوت... انقر للإيقاف' : 'البحث بالصوت المباشر (تحدث باسم الدواء)'}
              >
                <Mic className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="all">كل المجموعات الطبية</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as any)}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white font-semibold"
              >
                <option value="all">كل الحالات</option>
                <option value="low_stock">⚠️ تحت حد الطلب (نواقص)</option>
                <option value="expiring">⏳ ينتهي قريباً (خلال 60 يوماً)</option>
                <option value="expired">🚫 منتهي الصلاحية</option>
              </select>
            </div>
          </div>

          {/* Products Table */}
          <div className="bg-white rounded-2xl shadow-xs border border-slate-200 overflow-hidden text-right">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold border-b border-slate-800">
                    <th className="p-3">الصنف الدوائي</th>
                    <th className="p-3">الاسم العلمي والمصنّع</th>
                    <th className="p-3">المجموعة</th>
                    <th className="p-3">مكان الرف والمخزن</th>
                    <th className="p-3">الباركود والوحدات</th>
                    <th className="p-3">سعر الشراء / البيع</th>
                    <th className="p-3">الرصيد الكلي</th>
                    <th className="p-3">حالة المخزون</th>
                    <th className="p-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        لا توجد أصناف تطابق معايير البحث
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((p) => {
                      const totalStock = getProductStock(p.id);
                      const cat = categories.find((c) => c.id === p.categoryId);
                      const shelf = shelves.find((s) => s.id === p.defaultShelfId);
                      const wh = warehouses.find((w) => w.id === p.defaultWarehouseId);
                      const isLow = totalStock <= p.reorderLevel;
                      const margin = (((p.salePrice - p.costPrice) / p.salePrice) * 100).toFixed(0);

                      return (
                        <tr key={p.id} className="hover:bg-slate-50 transition">
                          <td className="p-3 font-bold text-slate-900">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                              <div>
                                <span>{p.tradeName}</span>
                                {p.commonNames && (
                                  <div className="flex items-center gap-1 text-[10px] text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded mt-0.5 max-w-xs truncate font-medium">
                                    <Tag className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                                    <span className="truncate">شائع: {p.commonNames}</span>
                                  </div>
                                )}
                                {p.medicalInfo && (
                                  <button
                                    onClick={() => onNavigateToMedicalGuide && onNavigateToMedicalGuide(p.id)}
                                    className="block text-[10px] text-teal-700 hover:text-teal-900 flex items-center gap-1 mt-0.5 cursor-pointer font-normal"
                                    title="عرض الدليل الطبي والمعلومات الدوائية للصيدلي"
                                  >
                                    <Sparkles className="w-3 h-3 text-amber-500" />
                                    دليل التأثير الدوائي والبدائل
                                  </button>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="p-3">
                            <div className="text-slate-700 font-medium font-mono text-[11px]">{p.scientificName}</div>
                            <div className="text-[10px] text-slate-400">{p.manufacturer}</div>
                          </td>

                          <td className="p-3">
                            <span className="bg-slate-100 text-slate-700 text-[10px] px-2 py-0.5 rounded-full font-medium">
                              {cat?.name || 'عام'}
                            </span>
                          </td>

                          <td className="p-3">
                            <div className="flex items-center gap-1.5">
                              <span className="bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded border border-indigo-200 text-[11px]">
                                {shelf?.code || 'بدون رف'}
                              </span>
                              <span className="text-[10px] text-slate-500">{wh?.name.slice(0, 16)}</span>
                            </div>
                          </td>

                          <td className="p-3 font-mono text-[11px]">
                            <div className="flex items-center gap-1 text-slate-700">
                              <Barcode className="w-3.5 h-3.5 text-slate-400" />
                              {p.barcode}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {p.unit} {p.subUnit ? `(${p.subUnitConversion} ${p.subUnit})` : ''}
                            </div>
                          </td>

                          <td className="p-3 font-mono text-left">
                            <div className="font-bold text-slate-900">{p.salePrice} ريال (بيع)</div>
                            <div className="text-[10px] text-slate-400">
                              شراء: {p.costPrice} ريال | ربح: {margin}%
                            </div>
                          </td>

                          <td className="p-3 font-mono">
                            <span
                              className={`text-sm font-black px-2 py-0.5 rounded ${
                                totalStock === 0
                                  ? 'bg-rose-100 text-rose-800'
                                  : isLow
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {totalStock} {p.unit.split(' ')[0]}
                            </span>
                          </td>

                          <td className="p-3">
                            {totalStock === 0 ? (
                              <span className="text-rose-600 font-bold text-[11px] block">نافد تماماً</span>
                            ) : isLow ? (
                              <span className="text-amber-600 font-bold text-[11px] block">
                                حد الطلب ({p.reorderLevel})
                              </span>
                            ) : (
                              <span className="text-emerald-600 font-semibold text-[11px] block">متوفر ومستقر</span>
                            )}
                          </td>

                          <td className="p-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => openAddBatchModal(p)}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded font-bold text-[10px] transition cursor-pointer border border-emerald-200"
                                title="إضافة دفعة تشغيلة جديدة لهذا الصنف"
                              >
                                + تشغيلة
                              </button>

                              {canManage && (
                                <button
                                  onClick={() => openEditProductModal(p)}
                                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition cursor-pointer"
                                  title="تعديل الصنف"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Subtab 2: Batches & Expiry Tracker */}
      {activeSubTab === 'batches' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
            <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              جدول تتبع التشغيلات وتواريخ الصلاحية التفصيلي (Batch Tracking)
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              كل صنف يمكن أن يحتوي على عدة تشغيلات بأرقام وتواريخ صلاحية وأماكن رفوف مختلفة. يتم الصرف تلقائياً حسب الأقرب انتهاءً (FEFO).
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold">
                    <th className="p-3 text-right">الدواء والصنف</th>
                    <th className="p-3 text-right">رقم التشغيلة (Batch)</th>
                    <th className="p-3 text-right">تاريخ الانتهاء</th>
                    <th className="p-3 text-right">حالة الصلاحية</th>
                    <th className="p-3 text-right">المخزن والرف</th>
                    <th className="p-3 text-right">الكمية الحالية</th>
                    <th className="p-3 text-right">تكلفة الوحدة</th>
                    <th className="p-3 text-right">تاريخ الاستلام</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => {
                    const prod = products.find((p) => p.id === b.productId);
                    const shelf = shelves.find((s) => s.id === b.shelfId);
                    const wh = warehouses.find((w) => w.id === b.warehouseId);

                    return (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">
                          {prod?.tradeName || 'دواء غير معرف'}
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-800">{b.batchNumber}</td>
                        <td className="p-3 font-mono">{b.expiryDate}</td>
                        <td className="p-3">{getExpiryBadge(b.expiryDate)}</td>
                        <td className="p-3">
                          <span className="bg-indigo-50 text-indigo-700 font-bold px-2 py-0.5 rounded text-[11px] border border-indigo-200 ml-1">
                            {shelf?.code || '—'}
                          </span>
                          <span className="text-[10px] text-slate-500">{wh?.name}</span>
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-900 text-sm">
                          {b.quantity} {prod?.unit.split(' ')[0]}
                        </td>
                        <td className="p-3 font-mono text-slate-600">{b.costPrice} ريال</td>
                        <td className="p-3 text-slate-400 font-mono text-[10px]">{b.receivedDate}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Subtab 3: Warehouses & Shelves */}
      {activeSubTab === 'warehouses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-right">
          {/* Warehouses list */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
              <Building className="w-5 h-5 text-emerald-600" />
              المخازن والفروع
            </h3>
            <div className="space-y-3 my-4">
              {warehouses.map((wh) => (
                <div key={wh.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm text-slate-900">{wh.name}</div>
                    <div className="text-xs text-slate-500">{wh.location}</div>
                  </div>
                  {wh.isMain && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      المقر الرئيسي
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Add Warehouse Form */}
            {canManage && (
              <form onSubmit={handleAddWarehouse} className="pt-4 border-t border-slate-100 space-y-2">
                <div className="font-bold text-xs text-slate-700">إضافة مخزن جديد</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="اسم المخزن..."
                    value={newWhName}
                    onChange={(e) => setNewWhName(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                  />
                  <input
                    type="text"
                    placeholder="الموقع / الطابق..."
                    value={newWhLoc}
                    onChange={(e) => setNewWhLoc(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  + إضافة المخزن
                </button>
              </form>
            )}
          </div>

          {/* Shelves list */}
          <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
              <Archive className="w-5 h-5 text-indigo-600" />
              الرفوف داخل المخزن (لتسريع صرف الأدوية)
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto my-4">
              {shelves.map((s) => {
                const wh = warehouses.find((w) => w.id === s.warehouseId);
                return (
                  <div key={s.id} className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="bg-indigo-600 text-white text-xs font-black px-2 py-1 rounded-md font-mono shadow-2xs">
                        {s.code}
                      </span>
                      <div>
                        <div className="font-bold text-xs text-slate-900">{s.name}</div>
                        <div className="text-[10px] text-slate-400">{wh?.name}</div>
                      </div>
                    </div>
                    {s.notes && <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{s.notes}</span>}
                  </div>
                );
              })}
            </div>

            {/* Add Shelf Form */}
            {canManage && (
              <form onSubmit={handleAddShelf} className="pt-4 border-t border-slate-100 space-y-2">
                <div className="font-bold text-xs text-slate-700">إضافة رف جديد</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="رمز الرف (مثل A-3)"
                    value={newShelfCode}
                    onChange={(e) => setNewShelfCode(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 font-mono uppercase"
                  />
                  <input
                    type="text"
                    placeholder="وصف الرف (مسكنات...)"
                    value={newShelfName}
                    onChange={(e) => setNewShelfName(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-slate-200"
                  />
                  <select
                    value={newShelfWh}
                    onChange={(e) => setNewShelfWh(e.target.value)}
                    className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">اختر المخزن</option>
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  + إضافة الرف
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Subtab 4: Categories */}
      {activeSubTab === 'categories' && (
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
          <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
            <Layers className="w-5 h-5 text-emerald-600" />
            المجموعات الرئيسية للأصناف (العائلات الدوائية)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            مثل: مضادات حيوية، مسكنات، أدوية الضغط والقلب، أدوية السكري، أدوية الجهاز الهضمي، فيتامينات.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 my-4">
            {categories.map((c) => {
              const count = products.filter((p) => p.categoryId === c.id).length;
              return (
                <div key={c.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-50 transition">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm text-slate-900">{c.name}</span>
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-mono font-bold px-2 py-0.5 rounded-full">
                      {count} أصناف
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{c.description || 'تصنيف دوائي رئيسي'}</p>
                </div>
              );
            })}
          </div>

          {canManage && (
            <form onSubmit={handleAddCategory} className="p-4 bg-slate-50 rounded-xl border border-slate-200 mt-6 space-y-3">
              <div className="font-bold text-xs text-slate-800">إضافة مجموعة دوائية جديدة</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="اسم المجموعة (مثل: أدوية العيون، قطرات، مراهم...)"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                />
                <input
                  type="text"
                  placeholder="الوصف الطبي للمجموعة..."
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
              >
                + حفظ المجموعة
              </button>
            </form>
          )}
        </div>
      )}

      {/* Subtab 5: Stock Transfer */}
      {activeSubTab === 'transfer' && (
        <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right max-w-2xl mx-auto">
          <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-sky-600" />
            تحويل كميات الأدوية بين المخازن والرفوف
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            نقل دفعات معينة من المستودع الخلفي إلى رفوف الصيدلية للعرض، أو بين الفروع مع تتبع أرقام التشغيلات والتواريخ.
          </p>

          {tSuccessMsg && (
            <div className="mb-4 p-3 bg-emerald-50 text-emerald-800 rounded-lg text-xs font-bold border border-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              {tSuccessMsg}
            </div>
          )}

          <form onSubmit={handleExecuteTransfer} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اختر الدواء / الصنف</label>
              <select
                value={tProduct}
                onChange={(e) => {
                  setTProduct(e.target.value);
                  const firstBatch = batches.find((b) => b.productId === e.target.value && b.quantity > 0);
                  if (firstBatch) {
                    setTBatch(firstBatch.id);
                    setTFromWarehouse(firstBatch.warehouseId);
                    setTFromShelf(firstBatch.shelfId);
                  }
                }}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-medium"
              >
                <option value="">-- اختر الدواء المراد نقله --</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.tradeName} ({p.scientificName})
                  </option>
                ))}
              </select>
            </div>

            {tProduct && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اختر التشغيلة والمصدر الحالي (المخزن والرف)
                </label>
                <select
                  value={tBatch}
                  onChange={(e) => {
                    setTBatch(e.target.value);
                    const b = batches.find((item) => item.id === e.target.value);
                    if (b) {
                      setTFromWarehouse(b.warehouseId);
                      setTFromShelf(b.shelfId);
                    }
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                >
                  <option value="">-- اختر الدفعة المصدر --</option>
                  {batches
                    .filter((b) => b.productId === tProduct && b.quantity > 0)
                    .map((b) => {
                      const sh = shelves.find((s) => s.id === b.shelfId);
                      const wh = warehouses.find((w) => w.id === b.warehouseId);
                      return (
                        <option key={b.id} value={b.id}>
                          تشغيلة: {b.batchNumber} | انتهاء: {b.expiryDate} | الكمية: {b.quantity} | الرف: {sh?.code} (
                          {wh?.name})
                        </option>
                      );
                    })}
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">المخزن المستهدف</label>
                <select
                  value={tToWarehouse}
                  onChange={(e) => setTToWarehouse(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                >
                  <option value="">اختر المخزن</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الرف المستهدف</label>
                <select
                  value={tToShelf}
                  onChange={(e) => setTToShelf(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-bold"
                >
                  <option value="">اختر الرف</option>
                  {shelves
                    .filter((s) => !tToWarehouse || s.warehouseId === tToWarehouse)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الكمية المراد تحويلها</label>
              <input
                type="number"
                min={1}
                value={tQuantity}
                onChange={(e) => setTQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono font-bold"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
            >
              <ArrowLeftRight className="w-4 h-4" />
              تأكيد تحويل الكمية الآن
            </button>
          </form>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 text-right my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Pill className="w-5 h-5 text-emerald-600" />
                {editingProduct ? 'تعديل بيانات الصنف الدوائي' : 'إضافة صنف دوائي جديد'}
              </h3>
              <button
                onClick={() => setShowProductModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* AI Smart Autofill Bar */}
            <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 p-3.5 rounded-xl border border-emerald-200/80 my-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                  التعبئة الذكية السريعة بالصوت أو النص عبر Gemini:
                </span>
                <span className="text-[10px] text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-full font-bold">
                  توليد الاسم العلمي والأسعار والمواصفات
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={aiProductPrompt}
                    onChange={(e) => setAiProductPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleRunAiProductAutofill())}
                    placeholder="تحدث أو اكتب اسم الدواء والمواصفات (مثال: كلافوكس 1 جم شراب، سعر شراء 25 وبيع 35)"
                    className="w-full text-xs p-2.5 pl-9 border border-emerald-300 rounded-lg bg-white outline-none focus:border-emerald-600 shadow-2xs"
                  />
                  <button
                    type="button"
                    onClick={isModalAiListening ? stopModalAiListening : () => startModalAiListening('ar-SA')}
                    className={`absolute left-1.5 top-1.5 p-1 rounded-md transition cursor-pointer ${
                      isModalAiListening ? 'bg-rose-500 text-white animate-pulse' : 'text-slate-400 hover:text-emerald-700'
                    }`}
                    title="تحدث بالعربية"
                  >
                    <Mic className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRunAiProductAutofill}
                  disabled={isExtractingWithAi || !aiProductPrompt.trim()}
                  className={`px-3 py-2.5 bg-emerald-700 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shrink-0 shadow-2xs ${
                    isExtractingWithAi || !aiProductPrompt.trim()
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-emerald-800 cursor-pointer'
                  }`}
                >
                  {isExtractingWithAi ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>جارٍ التعبئة...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-3.5 h-3.5 text-amber-300" />
                      <span>تعبئة ذكية ⚡</span>
                    </>
                  )}
                </button>
              </div>
              {aiExtractSuccess && (
                <div className="mt-2 text-[11px] text-emerald-800 bg-emerald-100/60 p-1.5 rounded-md flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{aiExtractSuccess}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 my-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الاسم التجاري (Trade Name) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: أوجمنتين 1 جم (Augmentin 1g)"
                    value={pTradeName}
                    onChange={(e) => setPTradeName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الاسم العلمي (Generic / Scientific Name)
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: Amoxicillin + Clavulanic acid"
                    value={pScientificName}
                    onChange={(e) => setPScientificName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-emerald-600 font-mono"
                  />
                </div>
              </div>

              {/* Common Names for Multimodal Search */}
              <div className="bg-amber-50/50 p-3 rounded-xl border border-amber-200/80">
                <label className="block text-xs font-bold text-amber-900 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-amber-600" />
                    الأسماء الشائعة والمتداولة (Common Names)
                  </span>
                  <span className="text-[10px] text-amber-700 font-medium">مفصولة بفواصل للبحث الصوتي الذكي</span>
                </label>
                <input
                  type="text"
                  placeholder="مثال: ابوقرن، حق الاضراس، مسكن اسنان، بنادول الاحمر، خافض حرارة"
                  value={pCommonNames}
                  onChange={(e) => setPCommonNames(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-amber-200 bg-white focus:outline-amber-600 text-slate-800"
                />
                <p className="text-[10px] text-amber-800/80 mt-1">
                  يدعم محرك البحث الهجين والتنبؤ الصوتي: يمكن للصيدلي نطق أو كتابة أي من هذه الأسماء للعثور على الصنف وإدراجه مباشرة في الفاتورة.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الشركة المصنعة</label>
                  <input
                    type="text"
                    placeholder="GSK, Pfizer, Abbott..."
                    value={pManufacturer}
                    onChange={(e) => setPManufacturer(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الباركود الدولي</label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={pBarcode}
                      onChange={(e) => setPBarcode(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setPBarcode(String(Math.floor(1000000000000 + Math.random() * 9000000000000)))}
                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded text-slate-600 text-[10px] font-bold"
                      title="توليد باركود تلقائي"
                    >
                      توليد
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المجموعة الدوائية</label>
                  <select
                    value={pCategoryId}
                    onChange={(e) => setPCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-medium"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Units & Pricing */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الوحدة الرئيسية</label>
                  <input
                    type="text"
                    value={pUnit}
                    onChange={(e) => setPUnit(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الوحدة الفرعية</label>
                  <input
                    type="text"
                    value={pSubUnit}
                    onChange={(e) => setPSubUnit(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">معامل التحويل (أشرطة)</label>
                  <input
                    type="number"
                    min={1}
                    value={pConversion}
                    onChange={(e) => setPConversion(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">حد الطلب الأدنى</label>
                  <input
                    type="number"
                    min={1}
                    value={pReorderLevel}
                    onChange={(e) => setPReorderLevel(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono font-bold text-amber-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">سعر الشراء / التكلفة</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pCostPrice}
                    onChange={(e) => setPCostPrice(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">سعر البيع للجمهور</label>
                  <input
                    type="number"
                    step="0.1"
                    value={pSalePrice}
                    onChange={(e) => setPSalePrice(Number(e.target.value))}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-mono font-bold text-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المخزن الافتراضي</label>
                  <select
                    value={pWarehouseId}
                    onChange={(e) => setPWarehouseId(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الرف الافتراضي</label>
                  <select
                    value={pShelfId}
                    onChange={(e) => setPShelfId(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    <option value="">بدون رف</option>
                    {shelves.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} ({s.name})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Initial Batch section for new product */}
              {!editingProduct && (
                <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
                  <div className="font-bold text-xs text-emerald-900 mb-2">إدراج رصيد افتتاحي وتشغيلة أولية (اختياري)</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">رقم التشغيلة</label>
                      <input
                        type="text"
                        value={pInitBatchNum}
                        onChange={(e) => setPInitBatchNum(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">تاريخ الانتهاء</label>
                      <input
                        type="date"
                        value={pInitBatchExpiry}
                        onChange={(e) => setPInitBatchExpiry(e.target.value)}
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-0.5">الكمية الافتتاحية</label>
                      <input
                        type="number"
                        min={0}
                        value={pInitBatchQty}
                        onChange={(e) => setPInitBatchQty(Number(e.target.value))}
                        className="w-full px-2 py-1.5 text-xs rounded border border-slate-200 bg-white font-mono font-bold"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  حفظ الصنف
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Batch Modal */}
      {showBatchModal && selectedProductForBatch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-5 h-5 text-emerald-600" />
                إضافة تشغيلة وتاريخ صلاحية جديد
              </h3>
              <button
                onClick={() => setShowBatchModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <div className="my-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              <span className="text-slate-400 block mb-0.5">الصنف:</span>
              <span className="font-bold text-slate-900 text-sm">{selectedProductForBatch.tradeName}</span>
            </div>

            <form onSubmit={handleSaveBatch} className="space-y-3 my-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">رقم التشغيلة (Batch)</label>
                  <input
                    type="text"
                    required
                    value={bNumber}
                    onChange={(e) => setBNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الصلاحية</label>
                  <input
                    type="date"
                    required
                    value={bExpiry}
                    onChange={(e) => setBExpiry(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الكمية</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={bQty}
                    onChange={(e) => setBQty(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تكلفة الشراء للوحدة</label>
                  <input
                    type="number"
                    step="0.1"
                    value={bCost}
                    onChange={(e) => setBCost(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المخزن</label>
                  <select
                    value={bWarehouse}
                    onChange={(e) => setBWarehouse(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    {warehouses.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الرف</label>
                  <select
                    value={bShelf}
                    onChange={(e) => setBShelf(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {shelves.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code} - {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBatchModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                >
                  حفظ التشغيلة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
