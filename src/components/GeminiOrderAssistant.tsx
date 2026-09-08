import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Mic,
  Camera,
  Upload,
  Send,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
  Truck,
  FileText,
  Trash2,
  RefreshCw,
  Plus,
  ArrowRight,
  Pill,
  Info,
  Layers,
  Copy,
  Check,
  MessageSquare,
  HelpCircle,
  Key,
  ShieldCheck,
  PackagePlus,
  BookOpen,
  FileSpreadsheet,
  TrendingUp,
  BarChart3,
  Printer,
} from 'lucide-react';
import {
  Product,
  Customer,
  Supplier,
  Batch,
  Warehouse,
  Shelf,
  User,
  Category,
  SalesInvoice,
  PurchaseInvoice,
} from '../types';
import {
  parseOrderWithGemini,
  analyzePrescriptionWithGemini,
  suggestAlternativesWithGemini,
  chatWithPharmacyAI,
  extractProductFromPromptWithGemini,
  generateDrugMedicalInfoWithGemini,
  generatePharmacyReportWithGemini,
  checkGeminiStatus,
  getStoredApiKey,
  ParsedOrderResult,
  PrescriptionAnalysisResult,
  DrugAlternativesResult,
  ExtractedNewProduct,
  PharmacyReportAIResult,
} from '../utils/geminiClient';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { db } from '../db/localDatabase';
import { GeminiApiKeyModal } from './GeminiApiKeyModal';

interface GeminiOrderAssistantProps {
  products: Product[];
  batches: Batch[];
  customers: Customer[];
  suppliers: Supplier[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  categories?: Category[];
  currentUser: User;
  onDataUpdated: () => void;
  onTransferToSales?: (orderData: {
    customerId?: string;
    items: { product: Product; quantity: number; unitPrice: number; discount: number }[];
    notes?: string;
  }) => void;
  onTransferToPurchases?: (orderData: {
    supplierId?: string;
    items: { product: Product; quantity: number; costPrice: number }[];
    notes?: string;
  }) => void;
  onClose?: () => void;
}

export const GeminiOrderAssistant: React.FC<GeminiOrderAssistantProps> = ({
  products,
  batches,
  customers,
  suppliers,
  warehouses,
  shelves,
  currentUser,
  onDataUpdated,
  onTransferToSales,
  onTransferToPurchases,
  onClose,
}) => {
  const [activeMode, setActiveMode] = useState<
    'prompt' | 'new_product' | 'medical_guide' | 'ai_reports' | 'prescription' | 'alternatives' | 'chat'
  >('prompt');

  // Mode 1: Prompt State (Invoices)
  const [promptText, setPromptText] = useState('');
  const [orderTypePreference, setOrderTypePreference] = useState<'sales' | 'purchase' | undefined>(undefined);
  const [isLoadingPrompt, setIsLoadingPrompt] = useState(false);
  const [parsedResult, setParsedResult] = useState<ParsedOrderResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Mode 1.5: New Product State via AI
  const [productPromptText, setProductPromptText] = useState('');
  const [isLoadingProductAi, setIsLoadingProductAi] = useState(false);
  const [extractedProduct, setExtractedProduct] = useState<ExtractedNewProduct | null>(null);

  // Mode 1.6: Medical Guide Query / Generator via AI
  const [medicalQueryText, setMedicalQueryText] = useState('');
  const [isLoadingMedicalAi, setIsLoadingMedicalAi] = useState(false);
  const [medicalAiResult, setMedicalAiResult] = useState<any | null>(null);

  // Mode 1.7: AI Generated Reports & Business Insights
  const [reportPromptText, setReportPromptText] = useState('');
  const [isLoadingReportAi, setIsLoadingReportAi] = useState(false);
  const [reportAiResult, setReportAiResult] = useState<PharmacyReportAIResult | null>(null);

  // Speech Recognition (Explicitly passes ar-SA)
  const { isListening, startListening, stopListening } = useSpeechRecognition((voiceText) => {
    if (activeMode === 'prompt') {
      setPromptText((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
    } else if (activeMode === 'new_product') {
      setProductPromptText((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
    } else if (activeMode === 'medical_guide') {
      setMedicalQueryText((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
    } else if (activeMode === 'ai_reports') {
      setReportPromptText((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
    } else if (activeMode === 'alternatives') {
      setAltSearchDrug(voiceText);
    } else if (activeMode === 'chat') {
      setChatInput((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
    }
  });

  // Mode 2: Prescription / Image OCR State
  const [prescriptionImage, setPrescriptionImage] = useState<string | null>(null);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const [prescriptionResult, setPrescriptionResult] = useState<PrescriptionAnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mode 3: Alternatives State
  const [altSearchDrug, setAltSearchDrug] = useState('');
  const [isLoadingAlternatives, setIsLoadingAlternatives] = useState(false);
  const [alternativesResult, setAlternativesResult] = useState<DrugAlternativesResult | null>(null);

  // Mode 4: Chat State
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<
    { sender: 'user' | 'ai'; text: string; time: string }[]
  >([
    {
      sender: 'ai',
      text: 'مرحباً بك دكتور! أنا مساعد Gemini الذكي المطور لنظام PharmAccount. يمكنني مساعدتك في: إنشاء فواتير المبيعات والمشتريات بالأوامر الصوتية، إضافة وتكويد أصناف جديدة بالكامل، توليد وشرح الدليل الطبي، قراءة الروشتات، واقتراح البدائل والتقارير. كيف أساعدك الآن؟',
      time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [isAiActive, setIsAiActive] = useState(true);

  // Check key on mount
  useEffect(() => {
    checkGeminiStatus().then((st) => {
      setIsAiActive(st.active);
    });
  }, []);

  const refreshAiStatus = () => {
    checkGeminiStatus().then((st) => {
      setIsAiActive(st.active);
    });
  };

  // -----------------------------------------------------------------
  // 1. Handle Parse Invoice Prompt
  // -----------------------------------------------------------------
  const handleExecutePrompt = async () => {
    if (!promptText.trim()) return;
    setIsLoadingPrompt(true);
    setErrorMessage(null);
    try {
      const result = await parseOrderWithGemini(
        promptText,
        products,
        batches,
        customers,
        suppliers,
        orderTypePreference
      );
      setParsedResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشلت معالجة الأمر عبر الذكاء الاصطناعي');
    } finally {
      setIsLoadingPrompt(false);
    }
  };

  // -----------------------------------------------------------------
  // 1.5 Handle New Product Extraction with AI
  // -----------------------------------------------------------------
  const handleExtractProductWithAi = async () => {
    if (!productPromptText.trim()) return;
    setIsLoadingProductAi(true);
    setErrorMessage(null);
    try {
      const currentCats = db.getCategories();
      const extracted = await extractProductFromPromptWithGemini(productPromptText, currentCats);
      setExtractedProduct(extracted);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل استخراج بيانات الصنف عبر الذكاء الاصطناعي');
    } finally {
      setIsLoadingProductAi(false);
    }
  };

  const handleSaveExtractedProductToDb = () => {
    if (!extractedProduct) return;
    const currentProducts = db.getProducts();
    const currentCategories = db.getCategories();
    const currentBatches = db.getBatches();

    // Match or create category
    let categoryId = currentCategories[0]?.id || 'cat-1';
    if (extractedProduct.categoryName) {
      const matchedCat = currentCategories.find(
        (c) => c.name.includes(extractedProduct.categoryName!) || extractedProduct.categoryName!.includes(c.name)
      );
      if (matchedCat) {
        categoryId = matchedCat.id;
      }
    }

    const newProductId = `prod-${Date.now()}`;
    const newProd: Product = {
      id: newProductId,
      tradeName: extractedProduct.tradeName,
      scientificName: extractedProduct.scientificName,
      manufacturer: extractedProduct.manufacturer || 'شركة أدوية',
      barcode: extractedProduct.barcode || `${Math.floor(1000000000000 + Math.random() * 9000000000000)}`,
      categoryId,
      unit: extractedProduct.unit || 'علبة',
      subUnit: extractedProduct.subUnit,
      subUnitConversion: extractedProduct.subUnitConversion || 1,
      costPrice: extractedProduct.costPrice || 10,
      salePrice: extractedProduct.salePrice || 15,
      reorderLevel: extractedProduct.reorderLevel || 5,
      taxRate: 0,
      defaultWarehouseId: warehouses[0]?.id || 'wh-1',
      defaultShelfId: shelves[0]?.id,
      commonNames: extractedProduct.commonNames,
      medicalInfo: extractedProduct.medicalInfo
        ? {
            indications: extractedProduct.medicalInfo.indications || '',
            dosage: extractedProduct.medicalInfo.dosage || '',
            contraindications: extractedProduct.medicalInfo.contraindications || '',
            sideEffects: extractedProduct.medicalInfo.sideEffects || '',
            interactions: extractedProduct.medicalInfo.interactions || '',
            alternatives: extractedProduct.medicalInfo.alternatives || '',
            warnings: extractedProduct.medicalInfo.warnings || '',
            patientInstructions: extractedProduct.medicalInfo.patientInstructions || '',
          }
        : undefined,
      createdAt: new Date().toISOString(),
    };

    currentProducts.unshift(newProd);
    db.saveProducts(currentProducts);

    // If initial quantity given, create initial batch
    if (extractedProduct.initialQuantity && extractedProduct.initialQuantity > 0) {
      const expDate = new Date();
      expDate.setMonth(expDate.getMonth() + (extractedProduct.expiryMonths || 24));
      const newBatch: Batch = {
        id: `batch-${Date.now()}`,
        productId: newProductId,
        batchNumber: `BN-${Math.floor(10000 + Math.random() * 90000)}`,
        expiryDate: expDate.toISOString().split('T')[0],
        warehouseId: warehouses[0]?.id || 'wh-1',
        shelfId: shelves[0]?.id || 'sh-1',
        quantity: extractedProduct.initialQuantity,
        costPrice: extractedProduct.costPrice || 10,
        receivedDate: new Date().toISOString().split('T')[0],
      };
      currentBatches.unshift(newBatch);
      db.saveBatches(currentBatches);
    }

    onDataUpdated();
    setSuccessToast(`تمت إضافة الصنف الدوائي الجديد (${extractedProduct.tradeName}) وحفظه في قاعدة البيانات والمخزون بنجاح!`);
    setExtractedProduct(null);
    setProductPromptText('');
  };

  // -----------------------------------------------------------------
  // 1.6 Handle Medical Guide Query & Generation via AI
  // -----------------------------------------------------------------
  const handleGenerateMedicalGuideWithAi = async () => {
    if (!medicalQueryText.trim()) return;
    setIsLoadingMedicalAi(true);
    setErrorMessage(null);
    try {
      const result = await generateDrugMedicalInfoWithGemini(
        medicalQueryText,
        medicalQueryText,
        'علبة'
      );
      setMedicalAiResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل توليد مواصفات الدواء');
    } finally {
      setIsLoadingMedicalAi(false);
    }
  };

  const handleApplyMedicalInfoToExistingProduct = (prodId: string) => {
    if (!medicalAiResult) return;
    const currentProducts = db.getProducts();
    const pIdx = currentProducts.findIndex((p) => p.id === prodId);
    if (pIdx !== -1) {
      currentProducts[pIdx].medicalInfo = {
        pharmacologicalAction: medicalAiResult.pharmacologicalAction || '',
        indications: medicalAiResult.indications || '',
        dosage: medicalAiResult.dosage || '',
        contraindications: medicalAiResult.contraindications || '',
        sideEffects: medicalAiResult.sideEffects || '',
        interactions: medicalAiResult.interactions || '',
        alternatives: medicalAiResult.alternatives || '',
        warnings: medicalAiResult.warnings || '',
        patientInstructions: medicalAiResult.patientInstructions || '',
        pregnancyLactationSafety: medicalAiResult.pregnancyLactationSafety || '',
      };
      db.saveProducts(currentProducts);
      onDataUpdated();
      setSuccessToast(`تم تطبيق الدليل الطبي المولد على الصنف (${currentProducts[pIdx].tradeName}) بنجاح!`);
    }
  };

  // -----------------------------------------------------------------
  // 1.7 Handle Intelligent Report Generation via AI
  // -----------------------------------------------------------------
  const handleGenerateReportWithAi = async (customPrompt?: string) => {
    const textToRun = customPrompt || reportPromptText;
    if (!textToRun.trim()) return;
    setIsLoadingReportAi(true);
    setErrorMessage(null);

    try {
      const sales = db.getSalesInvoices();
      const purchases = db.getPurchaseInvoices();
      const now = new Date();
      const sixMonthsFromNow = new Date();
      sixMonthsFromNow.setMonth(now.getMonth() + 6);

      const totalStockUnits = batches.reduce((acc, b) => acc + (b.quantity || 0), 0);
      const lowStockCount = products.filter((p) => {
        const pQty = batches.filter((b) => b.productId === p.id).reduce((sum, b) => sum + b.quantity, 0);
        return pQty <= (p.reorderLevel || 10);
      }).length;

      const expiringSoonCount = batches.filter((b) => {
        const exp = new Date(b.expiryDate);
        return exp > now && exp <= sixMonthsFromNow && b.quantity > 0;
      }).length;

      const expiredCount = batches.filter((b) => {
        const exp = new Date(b.expiryDate);
        return exp <= now && b.quantity > 0;
      }).length;

      const totalSalesAmount = sales.reduce((acc, s) => acc + (s.grandTotal || 0), 0);
      const totalPurchasesAmount = purchases.reduce((acc, p) => acc + (p.grandTotal || 0), 0);

      const contextData = {
        productsCount: products.length,
        totalStockUnits,
        lowStockCount,
        expiringSoonCount,
        expiredCount,
        salesCount: sales.length,
        totalSalesAmount,
        purchasesCount: purchases.length,
        totalPurchasesAmount,
        customersCount: customers.length,
        suppliersCount: suppliers.length,
        recentSalesSample: sales.slice(-10).map((s) => ({
          number: s.invoiceNumber,
          date: s.invoiceDate,
          amount: s.grandTotal,
          customer: customers.find((c) => c.id === s.customerId)?.name || 'عميل نقدي',
        })),
        recentPurchasesSample: purchases.slice(-10).map((p) => ({
          number: p.invoiceNumber,
          date: p.invoiceDate,
          amount: p.grandTotal,
          supplier: suppliers.find((sup) => sup.id === p.supplierId)?.name || 'مورد عام',
        })),
        topProductsSample: products.slice(0, 15).map((p) => ({
          name: p.tradeName,
          category: p.categoryId,
          cost: p.costPrice,
          price: p.salePrice,
        })),
      };

      const result = await generatePharmacyReportWithGemini(textToRun, contextData);
      setReportAiResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل توليد التقرير بالذكاء الاصطناعي');
    } finally {
      setIsLoadingReportAi(false);
    }
  };

  // -----------------------------------------------------------------
  // 2. Handle Image Upload & Prescription Analysis
  // -----------------------------------------------------------------
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      setPrescriptionImage(event.target?.result as string);
      setPrescriptionResult(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAnalyzeImage = async () => {
    if (!prescriptionImage) return;
    setIsLoadingImage(true);
    setErrorMessage(null);
    try {
      const result = await analyzePrescriptionWithGemini(
        prescriptionImage,
        products,
        batches
      );
      setPrescriptionResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشلت قراءة الصورة بواسطة الذكاء الاصطناعي');
    } finally {
      setIsLoadingImage(false);
    }
  };

  // -----------------------------------------------------------------
  // 3. Handle Alternatives Search
  // -----------------------------------------------------------------
  const handleSearchAlternatives = async () => {
    if (!altSearchDrug.trim()) return;
    setIsLoadingAlternatives(true);
    setErrorMessage(null);
    try {
      const result = await suggestAlternativesWithGemini(
        altSearchDrug,
        undefined,
        products,
        batches
      );
      setAlternativesResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || 'فشل البحث عن البدائل');
    } finally {
      setIsLoadingAlternatives(false);
    }
  };

  // -----------------------------------------------------------------
  // 4. Handle Chat
  // -----------------------------------------------------------------
  const handleSendChat = async () => {
    if (!chatInput.trim() || isChatLoading) return;
    const userMsg = chatInput.trim();
    const timeNow = new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
    setChatMessages((prev) => [...prev, { sender: 'user', text: userMsg, time: timeNow }]);
    setChatInput('');
    setIsChatLoading(true);

    try {
      const reply = await chatWithPharmacyAI(userMsg, {
        totalProducts: products.length,
        totalCustomers: customers.length,
        totalSuppliers: suppliers.length,
      });
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: reply,
          time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err: any) {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: `عذراً، حدث خطأ: ${err.message || 'يرجى المحاولة لاحقاً'}`,
          time: new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Transfer helpers
  const handleDirectTransferToSales = () => {
    if (!parsedResult) return;
    const itemsToTransfer = parsedResult.items.map((item) => {
      const existingProd = products.find((p) => p.id === item.productId);
      return {
        product: existingProd || {
          id: `temp-${Date.now()}-${Math.random()}`,
          tradeName: item.matchedProductName || item.requestedName,
          scientificName: '',
          manufacturer: '',
          barcode: '',
          categoryId: 'cat-1',
          unit: item.unit || 'علبة',
          costPrice: item.unitPrice * 0.7,
          salePrice: item.unitPrice,
          reorderLevel: 5,
          taxRate: 0,
          defaultWarehouseId: warehouses[0]?.id || 'wh-1',
          createdAt: new Date().toISOString(),
        },
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        discount: item.discount || 0,
      };
    });

    if (onTransferToSales) {
      onTransferToSales({
        customerId: parsedResult.partyId || customers[0]?.id,
        items: itemsToTransfer,
        notes: parsedResult.notes || parsedResult.summaryMessage,
      });
      setSuccessToast('تم نقل الفاتورة إلى نقطة البيع بنجاح!');
      if (onClose) setTimeout(onClose, 1200);
    }
  };

  const handleDirectTransferToPurchases = () => {
    if (!parsedResult) return;
    const itemsToTransfer = parsedResult.items.map((item) => {
      const existingProd = products.find((p) => p.id === item.productId);
      return {
        product: existingProd || {
          id: `temp-${Date.now()}-${Math.random()}`,
          tradeName: item.matchedProductName || item.requestedName,
          scientificName: '',
          manufacturer: '',
          barcode: '',
          categoryId: 'cat-1',
          unit: item.unit || 'علبة',
          costPrice: item.unitPrice,
          salePrice: item.unitPrice * 1.3,
          reorderLevel: 5,
          taxRate: 0,
          defaultWarehouseId: warehouses[0]?.id || 'wh-1',
          createdAt: new Date().toISOString(),
        },
        quantity: item.quantity,
        costPrice: item.unitPrice,
      };
    });

    if (onTransferToPurchases) {
      onTransferToPurchases({
        supplierId: parsedResult.partyId || suppliers[0]?.id,
        items: itemsToTransfer,
        notes: parsedResult.notes || parsedResult.summaryMessage,
      });
      setSuccessToast('تم إنشاء أمر الشراء ونقله إلى صفحة المشتريات بنجاح!');
      if (onClose) setTimeout(onClose, 1200);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-2xl border border-emerald-100 overflow-hidden text-right flex flex-col max-w-5xl mx-auto w-full my-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 p-5 text-white flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-white/10 rounded-xl backdrop-blur-xs border border-white/20">
            <Sparkles className="w-6 h-6 text-amber-300 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-black tracking-wide">مساعد Google Gemini الذكي الشامل للصيدليات</h2>
              <span className="bg-amber-400 text-slate-950 text-[11px] px-2 py-0.5 rounded-full font-bold">
                ذكاء اصطناعي فوري
              </span>
            </div>
            <p className="text-xs text-emerald-100 mt-0.5">
              إصدار الفواتير صوتياً، تكويد الأصناف بالصوت، توليد الدليل الطبي، قراءة الروشتات، واستشارات صيدلانية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowApiKeyModal(true)}
            className="px-3.5 py-1.5 bg-white/15 hover:bg-white/25 border border-white/30 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="إعدادات ومصادقة مفتاح Gemini API واختيار النموذج"
          >
            <Key className="w-3.5 h-3.5 text-amber-300" />
            <span>إعدادات المفتاح والنموذج 🔑</span>
          </button>

          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer text-sm font-bold"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Notice Banner if key is missing */}
      {!isAiActive && (
        <div className="bg-amber-50 border-b border-amber-200 p-3 px-5 flex items-center justify-between text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Key className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <b>تنبيه المصادقة:</b> لم يتم حفظ مفتاح Gemini API بعد. اضغط هنا لإدخال مفتاحك المجاني وتفعيل الأوامر الصوتية والكاميرا.
            </span>
          </div>
          <button
            onClick={() => setShowApiKeyModal(true)}
            className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg transition text-[11px] cursor-pointer"
          >
            تهيئة المفتاح والنموذج الآن ✨
          </button>
        </div>
      )}

      {/* Tabs Menu */}
      <div className="flex border-b border-slate-200 bg-slate-50/80 px-4 pt-2 gap-1.5 overflow-x-auto">
        <button
          onClick={() => setActiveMode('prompt')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'prompt'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-600" />
          إنشاء الفواتير صوتياً
        </button>

        <button
          onClick={() => setActiveMode('new_product')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'new_product'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <PackagePlus className="w-4 h-4 text-teal-600" />
          تكويد صنف جديد بالصوت
        </button>

        <button
          onClick={() => setActiveMode('medical_guide')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'medical_guide'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4 text-indigo-600" />
          شرح وتوليد الدليل الطبي
        </button>

        <button
          onClick={() => setActiveMode('ai_reports')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'ai_reports'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
          توليد التقارير الذكية
        </button>

        <button
          onClick={() => setActiveMode('prescription')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'prescription'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Camera className="w-4 h-4 text-sky-600" />
          قارئ الروشتات (Vision)
        </button>

        <button
          onClick={() => setActiveMode('alternatives')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'alternatives'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Pill className="w-4 h-4 text-purple-600" />
          مستكشف البدائل
        </button>

        <button
          onClick={() => setActiveMode('chat')}
          className={`px-3.5 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
            activeMode === 'chat'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-amber-600" />
          محادثة واستشارة
        </button>
      </div>

      {/* Main Content Body */}
      <div className="p-5 flex-1 min-h-[420px]">
        {/* Toast / Error alerts */}
        {errorMessage && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successToast && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2 animate-bounce">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold">{successToast}</span>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: NATURAL LANGUAGE & VOICE INVOICE PROMPT                */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'prompt' && (
          <div className="space-y-4">
            <div className="bg-emerald-50/60 p-4 rounded-2xl border border-emerald-200/80">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-emerald-950 font-bold flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                  <span>تحدث بالعربية أو اكتب تفاصيل الفاتورة وسيقوم Gemini بإنشائها فوراً:</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 font-bold">نوع العملية المفضل:</span>
                  <select
                    value={orderTypePreference || ''}
                    onChange={(e) =>
                      setOrderTypePreference((e.target.value as 'sales' | 'purchase') || undefined)
                    }
                    className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-slate-700 outline-none focus:border-emerald-600 font-bold"
                  >
                    <option value="">تحديد ذكي تلقائي 🤖</option>
                    <option value="sales">فاتورة مبيعات 🛒</option>
                    <option value="purchase">فاتورة مشتريات 🚚</option>
                  </select>
                </div>
              </div>

              {/* Quick Examples */}
              <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-slate-600">
                <span className="text-[11px] font-bold text-slate-500 self-center">أمثلة سريعة:</span>
                <button
                  onClick={() =>
                    setPromptText('فاتورة مبيعات نقدية للعميل أحمد: 2 بنادول إكسترا و 1 أموكسيسيلين 500 مع خصم 5%')
                  }
                  className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 transition cursor-pointer text-[11px]"
                >
                  💡 "فاتورة مبيعات: 2 بنادول و 1 أموكسيسيلين مع خصم 5%"
                </button>
                <button
                  onClick={() =>
                    setPromptText('فاتورة شراء آجل من شركة الدواء الحديثة: 50 شريط أوجمنتين 1 جم بسعر 22 ريال و 30 كبسولة أوميبرازول')
                  }
                  className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 transition cursor-pointer text-[11px]"
                >
                  💡 "فاتورة شراء: 50 أوجمنتين من شركة الدواء"
                </button>
                <button
                  onClick={() =>
                    setPromptText('فاتورة سريعة نقدية: 1 حبة ابوقرن (ديكلوفين) و 1 نيكيسيوم 40 مجم')
                  }
                  className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 transition cursor-pointer text-[11px]"
                >
                  💡 "فاتورة نقدية بأسماء شعبية: 1 ابوقرن و 1 نيكيسيوم"
                </button>
              </div>
            </div>

            {/* Input Box with Voice & Prompt */}
            <div className="relative">
              <textarea
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="اكتب تفاصيل الفاتورة أو اضغط على زر الميكروفون للتحدث بالعربية مباشرة..."
                rows={3}
                className="w-full p-4 pl-24 border-2 border-emerald-200 focus:border-emerald-600 rounded-2xl outline-none text-sm text-slate-800 bg-white shadow-inner resize-none leading-relaxed"
              />

              <div className="absolute left-3 bottom-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={isListening ? stopListening : () => startListening('ar-SA')}
                  className={`p-2.5 rounded-xl transition cursor-pointer shadow-sm flex items-center gap-1 text-xs font-bold ${
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                  }`}
                  title={isListening ? 'جارٍ الاستماع... انقر للإيقاف' : 'إملاء صوتي مباشر بالعربية'}
                >
                  <Mic className="w-4 h-4" />
                  <span>{isListening ? 'استماع...' : 'تحدث (عربي)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExecutePrompt}
                  disabled={isLoadingPrompt || !promptText.trim()}
                  className={`px-4 py-2.5 bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md ${
                    isLoadingPrompt || !promptText.trim()
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-emerald-800 cursor-pointer'
                  }`}
                >
                  {isLoadingPrompt ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جارٍ التحليل...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>معالجة الأمر</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Parsed Result Display */}
            {parsedResult && (
              <div className="mt-5 bg-slate-50 border border-slate-200 rounded-2xl p-4 shadow-sm space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        نتيجة التحليل: {parsedResult.orderType === 'sales' ? 'فاتورة مبيعات 🛒' : 'أمر / فاتورة شراء 🚚'}
                      </h3>
                      <p className="text-xs text-slate-500">{parsedResult.summaryMessage}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {parsedResult.orderType === 'sales' ? (
                      <button
                        onClick={handleDirectTransferToSales}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        <span>نقل إلى شاشة المبيعات</span>
                      </button>
                    ) : (
                      <button
                        onClick={handleDirectTransferToPurchases}
                        className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Truck className="w-4 h-4" />
                        <span>نقل إلى شاشة المشتريات</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Items Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-3">#</th>
                        <th className="p-3">الصنف المطلوب</th>
                        <th className="p-3">المطابقة في النظام</th>
                        <th className="p-3 text-center">الكمية</th>
                        <th className="p-3 text-center">السعر</th>
                        <th className="p-3 text-center">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedResult.items.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-mono text-slate-400">{idx + 1}</td>
                          <td className="p-3 font-bold text-slate-900">{item.requestedName}</td>
                          <td className="p-3">
                            {item.productId ? (
                              <span className="text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                ✓ {item.matchedProductName}
                              </span>
                            ) : (
                              <span className="text-amber-700 font-medium bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                ⚠️ صنف جديد غير مسجل
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center font-bold font-mono">{item.quantity}</td>
                          <td className="p-3 text-center font-mono">{item.unitPrice.toFixed(2)} ر.س</td>
                          <td className="p-3 text-center font-bold text-emerald-800 font-mono">
                            {item.total.toFixed(2)} ر.س
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 1.5: NEW PRODUCT CREATION VIA VOICE & AI                  */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'new_product' && (
          <div className="space-y-4">
            <div className="bg-teal-50/70 p-4 rounded-2xl border border-teal-200">
              <div className="text-xs text-teal-950 font-bold flex items-center gap-1.5">
                <PackagePlus className="w-4 h-4 text-teal-700" />
                <span>إدخال وتكويد صنف دوائي جديد بالصوت أو النص عبر الذكاء الاصطناعي:</span>
              </div>
              <p className="text-[11px] text-teal-800 mt-1">
                تحدث بحرية واذكر اسم الدواء والجرعة والسعر أو الكمية (مثال: "أضف دواء كلافوكس 1 جرام شراب، سعر التكلفة 25 وسعر البيع 35، العبوة زجاجة، التصنيف مضادات حيوية")
              </p>
            </div>

            <div className="relative">
              <textarea
                value={productPromptText}
                onChange={(e) => setProductPromptText(e.target.value)}
                placeholder="تحدث أو اكتب بيانات الدواء الجديد..."
                rows={3}
                className="w-full p-4 pl-24 border-2 border-teal-200 focus:border-teal-600 rounded-2xl outline-none text-sm text-slate-800 bg-white shadow-inner resize-none leading-relaxed"
              />

              <div className="absolute left-3 bottom-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={isListening ? stopListening : () => startListening('ar-SA')}
                  className={`p-2.5 rounded-xl transition cursor-pointer shadow-sm flex items-center gap-1 text-xs font-bold ${
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-teal-100 text-teal-800 hover:bg-teal-200'
                  }`}
                  title="تحدث بالعربية"
                >
                  <Mic className="w-4 h-4" />
                  <span>{isListening ? 'استماع...' : 'تحدث (عربي)'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleExtractProductWithAi}
                  disabled={isLoadingProductAi || !productPromptText.trim()}
                  className={`px-4 py-2.5 bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md ${
                    isLoadingProductAi || !productPromptText.trim()
                      ? 'opacity-60 cursor-not-allowed'
                      : 'hover:bg-teal-800 cursor-pointer'
                  }`}
                >
                  {isLoadingProductAi ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جارٍ التكويد...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>تكويد الصنف بالذكاء الاصطناعي</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Extracted Product Card */}
            {extractedProduct && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-teal-600" />
                      بطاقة الصنف المستخرجة: {extractedProduct.tradeName}
                    </h3>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">{extractedProduct.scientificName}</p>
                  </div>
                  <button
                    onClick={handleSaveExtractedProductToDb}
                    className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>حفظ الصنف في قاعدة البيانات والمخزون</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">الشركة المصنعة</span>
                    <strong className="text-slate-800">{extractedProduct.manufacturer || 'غير محدد'}</strong>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">الوحدة الأساسية</span>
                    <strong className="text-slate-800">{extractedProduct.unit || 'علبة'}</strong>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">سعر التكلفة</span>
                    <strong className="text-teal-700 font-mono font-bold">{(extractedProduct.costPrice || 0).toFixed(2)} ر.س</strong>
                  </div>
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block text-[10px]">سعر البيع</span>
                    <strong className="text-emerald-700 font-mono font-bold">{(extractedProduct.salePrice || 0).toFixed(2)} ر.س</strong>
                  </div>
                </div>

                {extractedProduct.medicalInfo?.indications && (
                  <div className="p-3 bg-white rounded-xl border border-slate-200 text-xs">
                    <strong className="text-slate-800 block mb-1">دواعي الاستعمال المستخرجة:</strong>
                    <p className="text-slate-600 leading-relaxed">{extractedProduct.medicalInfo.indications}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 1.6: MEDICAL GUIDE EXPLANATION & GENERATION               */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'medical_guide' && (
          <div className="space-y-4">
            <div className="bg-indigo-50/70 p-4 rounded-2xl border border-indigo-200">
              <div className="text-xs text-indigo-950 font-bold flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-indigo-700" />
                <span>طلب شرح مواصفات دواء وتوليد دليله الطبي السريري بالصوت أو النص:</span>
              </div>
              <p className="text-[11px] text-indigo-800 mt-1">
                اذكر اسم أي دواء تجاري أو علمي وسيقوم Gemini بإنشاء ملف إرشادي سريري متكامل (دواعي، جرعات، موانع، آثار، بدائل).
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={medicalQueryText}
                  onChange={(e) => setMedicalQueryText(e.target.value)}
                  placeholder="اكتب اسم الدواء (مثل: Augmentin 1g أو بانادول نايت)..."
                  className="w-full p-3.5 pl-10 border-2 border-indigo-200 focus:border-indigo-600 rounded-xl outline-none text-xs text-slate-800 bg-white shadow-inner"
                />
                <button
                  type="button"
                  onClick={isListening ? stopListening : () => startListening('ar-SA')}
                  className={`absolute left-2.5 top-2.5 p-1.5 rounded-lg transition cursor-pointer ${
                    isListening ? 'bg-rose-500 text-white animate-pulse' : 'text-slate-400 hover:text-indigo-700'
                  }`}
                  title="نطق اسم الدواء بالعربية"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleGenerateMedicalGuideWithAi}
                disabled={isLoadingMedicalAi || !medicalQueryText.trim()}
                className={`px-5 py-3.5 bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md ${
                  isLoadingMedicalAi || !medicalQueryText.trim()
                    ? 'opacity-60 cursor-not-allowed'
                    : 'hover:bg-indigo-800 cursor-pointer'
                }`}
              >
                {isLoadingMedicalAi ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جارٍ التوليد والشرح...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>شرح وتوليد الدليل</span>
                  </>
                )}
              </button>
            </div>

            {/* Medical Result */}
            {medicalAiResult && (
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      الدليل السريري المولد لدواء: {medicalQueryText}
                    </h3>
                  </div>

                  {/* Dropdown to apply to existing product in DB */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500 font-bold">ربط بصنف مسجل:</span>
                    <select
                      onChange={(e) => e.target.value && handleApplyMedicalInfoToExistingProduct(e.target.value)}
                      defaultValue=""
                      className="text-xs bg-white border border-slate-300 rounded-lg p-1.5 text-slate-800 font-bold outline-none"
                    >
                      <option value="">اختر صنفاً من المخزون لتحديث دليله...</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.tradeName} ({p.scientificName})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 bg-white rounded-xl border border-emerald-200">
                    <strong className="text-emerald-900 block mb-1">1. دواعي الاستعمال (Indications):</strong>
                    <p className="text-slate-700 leading-relaxed">{medicalAiResult.indications}</p>
                  </div>
                  <div className="p-3.5 bg-white rounded-xl border border-blue-200">
                    <strong className="text-blue-900 block mb-1">2. الجرعة وطريقة الاستخدام (Dosage):</strong>
                    <p className="text-slate-700 leading-relaxed font-mono">{medicalAiResult.dosage}</p>
                  </div>
                  <div className="p-3.5 bg-white rounded-xl border border-rose-200">
                    <strong className="text-rose-900 block mb-1">3. موانع الاستعمال (Contraindications):</strong>
                    <p className="text-slate-700 leading-relaxed">{medicalAiResult.contraindications}</p>
                  </div>
                  <div className="p-3.5 bg-white rounded-xl border border-purple-200">
                    <strong className="text-purple-900 block mb-1">4. التداخلات الدوائية والبدائل:</strong>
                    <p className="text-slate-700 leading-relaxed">{medicalAiResult.interactions}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB: INTELLIGENT REPORT GENERATOR VIA AI                      */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'ai_reports' && (
          <div className="space-y-4 animate-fadeIn">
            {/* Instruction banner */}
            <div className="bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
              <div className="text-xs text-emerald-950 font-bold flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>توليد تقارير مالية، مخزنية، وتحليلية مخصصة عبر الذكاء الاصطناعي:</span>
              </div>
              <p className="text-[11px] text-emerald-700 mt-1">
                تحدث أو اكتب ما ترغب في تحليله (مثل: "تقرير الأدوية الراكدة وقريبة الانتهاء"، "ملخص أرباح ومبيعات الأسبوع"، "تحليل مشتريات الموردين").
              </p>
            </div>

            {/* Quick Template Prompts */}
            <div className="flex flex-wrap gap-2">
              <span className="text-[11px] font-bold text-slate-500 self-center">نماذج جاهزة سريعة:</span>
              {[
                'تقرير الأدوية قريبة الانتهاء والراكدة مع التوصيات',
                'تقرير الأداء المالي والمبيعات والسيولة',
                'تحليل مخزون الأدوية والأصناف تحت حد الطلب',
                'تقرير شامل عن حركة المشتريات والموردين',
              ].map((template, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setReportPromptText(template);
                    handleGenerateReportWithAi(template);
                  }}
                  className="px-2.5 py-1 bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded-lg text-[11px] text-slate-700 font-medium transition cursor-pointer"
                >
                  ⚡ {template}
                </button>
              ))}
            </div>

            {/* Input Bar with Voice Support */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={reportPromptText}
                  onChange={(e) => setReportPromptText(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGenerateReportWithAi()}
                  placeholder="تحدث أو اكتب نوع التقرير المطلوب تحليله وتوليده..."
                  className="w-full text-xs p-3 pl-10 border border-slate-300 rounded-xl focus:border-emerald-600 outline-none bg-white font-medium"
                />
                <button
                  type="button"
                  onClick={isListening ? stopListening : () => startListening('ar-SA')}
                  className={`absolute left-2 top-2 p-1.5 rounded-lg transition cursor-pointer ${
                    isListening ? 'bg-rose-500 text-white animate-pulse' : 'text-slate-400 hover:text-emerald-700'
                  }`}
                  title="تحدث بالعربية"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => handleGenerateReportWithAi()}
                disabled={isLoadingReportAi || !reportPromptText.trim()}
                className={`px-5 py-3 bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shrink-0 ${
                  isLoadingReportAi || !reportPromptText.trim()
                    ? 'opacity-60 cursor-not-allowed'
                    : 'hover:bg-emerald-800 cursor-pointer shadow-xs'
                }`}
              >
                {isLoadingReportAi ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جارٍ إعداد وتحليل التقرير...</span>
                  </>
                ) : (
                  <>
                    <TrendingUp className="w-4 h-4 text-amber-300" />
                    <span>توليد التقرير الذكي 📊</span>
                  </>
                )}
              </button>
            </div>

            {/* Report Result Display */}
            {reportAiResult && (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 animate-fadeIn">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                      {reportAiResult.periodSummary}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-600" />
                      {reportAiResult.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة التقرير</span>
                  </button>
                </div>

                {/* Executive Summary */}
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                  <strong className="text-slate-900 block mb-1">📌 الملخص التنفيذي:</strong>
                  <p className="text-slate-700 leading-relaxed">{reportAiResult.executiveSummary}</p>
                </div>

                {/* Metrics Grid */}
                {reportAiResult.metrics && reportAiResult.metrics.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {reportAiResult.metrics.map((m, idx) => (
                      <div key={idx} className="p-3 bg-emerald-50/50 rounded-xl border border-emerald-100 text-right">
                        <span className="text-[10px] text-slate-500 font-bold block">{m.label}</span>
                        <span className="text-sm font-black text-emerald-950 font-mono mt-0.5 block">{m.value}</span>
                        {m.note && <span className="text-[10px] text-slate-400 block mt-0.5">{m.note}</span>}
                      </div>
                    ))}
                  </div>
                )}

                {/* Table Data if exists */}
                {reportAiResult.tableData && reportAiResult.tableData.rows?.length > 0 && (
                  <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-right">
                      <thead className="bg-slate-100 font-bold text-slate-800">
                        <tr>
                          {reportAiResult.tableData.headers.map((h, i) => (
                            <th key={i} className="p-2.5">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportAiResult.tableData.rows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="p-2.5 text-slate-700">{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Insights and Recommendations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {reportAiResult.keyInsights && reportAiResult.keyInsights.length > 0 && (
                    <div className="p-3.5 bg-blue-50/60 border border-blue-200 rounded-xl">
                      <strong className="text-blue-900 block mb-1.5 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                        أهم الملاحظات والنتائج:
                      </strong>
                      <ul className="space-y-1 text-slate-700 list-disc list-inside">
                        {reportAiResult.keyInsights.map((ins, i) => (
                          <li key={i}>{ins}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {reportAiResult.recommendations && reportAiResult.recommendations.length > 0 && (
                    <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl">
                      <strong className="text-amber-900 block mb-1.5 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                        التوصيات والإجراءات المقترحة:
                      </strong>
                      <ul className="space-y-1 text-slate-700 list-disc list-inside">
                        {reportAiResult.recommendations.map((rec, i) => (
                          <li key={i}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: PRESCRIPTION OCR (VISION)                             */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'prescription' && (
          <div className="space-y-4">
            <div className="bg-sky-50/60 p-4 rounded-2xl border border-sky-200">
              <div className="text-xs text-sky-950 font-bold flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-sky-600" />
                <span>رفع صورة الروشتة الطبية أو فاتورة المورد وقراءتها بالذكاء الاصطناعي:</span>
              </div>
              <p className="text-[11px] text-sky-700 mt-1">
                يقوم محرك الرؤية بتحليل خط اليد واستخراج أسماء الأدوية ومطابقتها بمخزون الصيدلية مباشرة.
              </p>
            </div>

            <div className="flex flex-col md:flex-row gap-4 items-start">
              <div className="w-full md:w-1/3 flex flex-col gap-3">
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  onChange={handleImageSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-6 border-2 border-dashed border-sky-300 hover:border-sky-500 rounded-2xl bg-sky-50/30 flex flex-col items-center justify-center gap-2 text-xs font-bold text-sky-800 transition cursor-pointer hover:bg-sky-50"
                >
                  <Upload className="w-6 h-6 text-sky-600" />
                  <span>انقر لاختيار صورة الروشتة</span>
                  <span className="text-[10px] text-slate-400 font-normal">يدعم JPG, PNG, WebP</span>
                </button>

                {prescriptionImage && (
                  <button
                    onClick={handleAnalyzeImage}
                    disabled={isLoadingImage}
                    className={`w-full py-3 bg-sky-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                      isLoadingImage ? 'opacity-60 cursor-not-allowed' : 'hover:bg-sky-800 cursor-pointer shadow-md'
                    }`}
                  >
                    {isLoadingImage ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جارٍ قراءة الروشتة بالذكاء الاصطناعي...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>بدء تحليل الروشتة</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="w-full md:w-2/3">
                {prescriptionImage ? (
                  <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-900 max-h-72 flex items-center justify-center">
                    <img
                      src={prescriptionImage}
                      alt="Prescription"
                      className="max-h-72 object-contain"
                    />
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-400">
                    لم يتم اختيار أي صورة روشتة بعد
                  </div>
                )}
              </div>
            </div>

            {prescriptionResult && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3 animate-fadeIn">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                  <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-sky-600" />
                    الأدوية المستخرجة من الروشتة
                  </h4>
                  <span className="text-[11px] text-slate-500">{prescriptionResult.pharmacistNotes}</span>
                </div>

                <div className="space-y-2">
                  {prescriptionResult.extractedItems.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-white rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{item.medicineNameOnImage}</span>
                        {item.matchedTradeName && (
                          <span className="text-emerald-700 mr-2 text-[11px]">
                            (المطابق: {item.matchedTradeName})
                          </span>
                        )}
                        {item.dosageAndDirections && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.dosageAndDirections}</p>
                        )}
                      </div>
                      <span className="font-mono font-bold bg-slate-100 px-2 py-1 rounded">
                        الكمية: {item.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: DRUG ALTERNATIVES                                      */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'alternatives' && (
          <div className="space-y-4">
            <div className="bg-purple-50/60 p-4 rounded-2xl border border-purple-200">
              <div className="text-xs text-purple-950 font-bold flex items-center gap-1.5">
                <Pill className="w-4 h-4 text-purple-600" />
                <span>البحث عن بدائل الأدوية ومطابقتها بمخزون الصيدلية:</span>
              </div>
              <p className="text-[11px] text-purple-700 mt-1">
                اكتب اسم أي دواء ناقص أو ابحث بالصوت وسيقوم المساعد باقتراح البدائل المتطابقة والعلاجية المتوفرة حالياً.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={altSearchDrug}
                  onChange={(e) => setAltSearchDrug(e.target.value)}
                  placeholder="ابحث عن دواء ناقص بالاسم التجاري أو العلمي..."
                  className="w-full p-3 pl-10 border border-slate-200 rounded-xl outline-none text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={isListening ? stopListening : () => startListening('ar-SA')}
                  className={`absolute left-2 top-2 p-1.5 rounded-lg transition cursor-pointer ${
                    isListening ? 'bg-rose-500 text-white animate-pulse' : 'text-slate-400 hover:text-purple-700'
                  }`}
                  title="بحث صوتي بالعربية"
                >
                  <Mic className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={handleSearchAlternatives}
                disabled={isLoadingAlternatives || !altSearchDrug.trim()}
                className={`px-5 py-3 bg-purple-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                  isLoadingAlternatives || !altSearchDrug.trim()
                    ? 'opacity-60 cursor-not-allowed'
                    : 'hover:bg-purple-800 cursor-pointer shadow-sm'
                }`}
              >
                {isLoadingAlternatives ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-amber-300" />
                )}
                <span>بحث عن البدائل</span>
              </button>
            </div>

            {alternativesResult && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fadeIn">
                {/* Exact Matches */}
                <div className="border border-emerald-200 bg-emerald-50/40 rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    البدائل المتطابقة تماماً (نفس المادة الفعالة والتركيز)
                  </h4>
                  {alternativesResult.exactMatches.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">لا يوجد بديل متطابق مسجل حالياً</p>
                  ) : (
                    <div className="space-y-2">
                      {alternativesResult.exactMatches.map((m, idx) => (
                        <div key={idx} className="p-3 bg-white rounded-xl border border-emerald-100 shadow-xs text-xs">
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{m.tradeName}</span>
                            {m.salePrice && <span className="font-mono text-emerald-700">{m.salePrice.toFixed(2)} ر.س</span>}
                          </div>
                          {m.scientificName && <p className="text-[11px] text-slate-500 mt-0.5">{m.scientificName}</p>}
                          {m.reason && <p className="text-[11px] text-emerald-800 mt-1">{m.reason}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Therapeutic Alternatives */}
                <div className="border border-purple-200 bg-purple-50/40 rounded-2xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-purple-900 flex items-center gap-2">
                    <Pill className="w-4 h-4 text-purple-600" />
                    البدائل العلاجية المقترحة (نفس التأثير الطبي)
                  </h4>
                  {alternativesResult.therapeuticAlternatives.length === 0 ? (
                    <p className="text-xs text-slate-500 py-4 text-center">لا توجد بدائل علاجية مقترحة</p>
                  ) : (
                    <div className="space-y-2">
                      {alternativesResult.therapeuticAlternatives.map((m, idx) => (
                        <div key={idx} className="p-3 bg-white rounded-xl border border-purple-100 shadow-xs text-xs">
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{m.tradeName}</span>
                            {m.salePrice && <span className="font-mono text-purple-700">{m.salePrice.toFixed(2)} ر.س</span>}
                          </div>
                          {m.reason && <p className="text-[11px] text-purple-800 mt-1">{m.reason}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Counseling Advice */}
                {alternativesResult.counselingTips && (
                  <div className="col-span-full p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                    <strong>نصيحة الصيدلي للمريض:</strong> {alternativesResult.counselingTips}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 4: PHARMACY AI CHAT ASSISTANT                            */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'chat' && (
          <div className="flex flex-col h-[380px] border border-slate-200 rounded-2xl overflow-hidden bg-slate-50">
            {/* Messages Scroll Area */}
            <div className="flex-1 p-4 overflow-y-auto space-y-3">
              {chatMessages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[80%] p-3.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user'
                        ? 'bg-emerald-700 text-white rounded-br-xs'
                        : 'bg-white text-slate-800 border border-slate-200 shadow-xs rounded-bl-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
                </div>
              ))}

              {isChatLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500 bg-white p-3 rounded-2xl border border-slate-200 w-fit">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                  <span>المساعد الذكي يفكر ويكتب الرد...</span>
                </div>
              )}
            </div>

            {/* Chat Input Bar */}
            <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                placeholder="اسأل المساعد الذكي عن أي دواء، حساب جرعة، تفاعلات أو اقتراحات..."
                className="flex-1 p-2.5 border border-slate-200 focus:border-emerald-600 rounded-xl outline-none text-xs text-slate-800"
              />
              <button
                onClick={handleSendChat}
                disabled={isChatLoading || !chatInput.trim()}
                className={`p-2.5 bg-emerald-700 text-white rounded-xl text-xs font-bold transition ${
                  isChatLoading || !chatInput.trim()
                    ? 'opacity-50 cursor-not-allowed'
                    : 'hover:bg-emerald-800 cursor-pointer'
                }`}
              >
                <Send className="w-4 h-4 rotate-180" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* API Key Modal */}
      <GeminiApiKeyModal
        isOpen={showApiKeyModal}
        onClose={() => setShowApiKeyModal(false)}
        onKeyConfigured={refreshAiStatus}
      />
    </div>
  );
};
