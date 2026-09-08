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
} from 'lucide-react';
import {
  Product,
  Customer,
  Supplier,
  Batch,
  Warehouse,
  Shelf,
  User,
} from '../types';
import {
  parseOrderWithGemini,
  analyzePrescriptionWithGemini,
  suggestAlternativesWithGemini,
  chatWithPharmacyAI,
  checkGeminiStatus,
  getStoredApiKey,
  ParsedOrderResult,
  PrescriptionAnalysisResult,
  DrugAlternativesResult,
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
  const [activeMode, setActiveMode] = useState<'prompt' | 'prescription' | 'alternatives' | 'chat'>('prompt');

  // Mode 1: Prompt State
  const [promptText, setPromptText] = useState('');
  const [orderTypePreference, setOrderTypePreference] = useState<'sales' | 'purchase' | undefined>(undefined);
  const [isLoadingPrompt, setIsLoadingPrompt] = useState(false);
  const [parsedResult, setParsedResult] = useState<ParsedOrderResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Speech Recognition
  const { isListening, startListening, stopListening } = useSpeechRecognition((voiceText) => {
    setPromptText((prev) => (prev ? `${prev} ${voiceText}` : voiceText));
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
      text: 'مرحباً بك دكتور! أنا مساعد Gemini الذكي لنظام PharmAccount. يمكنني مساعدتك في صياغة الفواتير، قراءة الروشتات، واقتراح بدائل الأدوية المتوفرة في الصيدلية. كيف أساعدك الآن؟',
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
  // 1. Handle Parse Prompt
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

  // -----------------------------------------------------------------
  // 5. Direct Actions: Apply to POS / Purchases or Save Directly
  // -----------------------------------------------------------------
  const handleTransferToSalesPOS = () => {
    if (!parsedResult && !prescriptionResult) return;

    const itemsToTransfer = (parsedResult?.items || []).map((item) => {
      const product = products.find((p) => p.id === item.productId) || products.find((p) => p.tradeName.toLowerCase().includes(item.requestedName.toLowerCase()));
      return {
        product: product || {
          id: `temp-${Date.now()}-${Math.random()}`,
          tradeName: item.matchedProductName || item.requestedName,
          scientificName: '',
          manufacturer: '',
          barcode: '',
          categoryId: 'cat-1',
          unit: item.unit || 'علبة',
          costPrice: item.unitPrice * 0.75,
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
        customerId: parsedResult?.partyId || customers[0]?.id,
        items: itemsToTransfer,
        notes: parsedResult?.notes || parsedResult?.summaryMessage,
      });
      setSuccessToast('تم تجهيز الأصناف ونقلها إلى نقطة البيع وفاتورة المبيعات بنجاح!');
      if (onClose) setTimeout(onClose, 1200);
    }
  };

  const handleTransferPrescriptionToSales = () => {
    if (!prescriptionResult) return;

    const itemsToTransfer = prescriptionResult.extractedItems.map((item) => {
      const product = products.find((p) => p.id === item.productId) || products.find((p) => p.tradeName.toLowerCase().includes(item.medicineNameOnImage.toLowerCase()));
      return {
        product: product || {
          id: `temp-${Date.now()}-${Math.random()}`,
          tradeName: item.matchedTradeName || item.medicineNameOnImage,
          scientificName: '',
          manufacturer: '',
          barcode: '',
          categoryId: 'cat-1',
          unit: 'علبة',
          costPrice: (item.unitPrice || 20) * 0.75,
          salePrice: item.unitPrice || 20,
          reorderLevel: 5,
          taxRate: 0,
          defaultWarehouseId: warehouses[0]?.id || 'wh-1',
          createdAt: new Date().toISOString(),
        },
        quantity: item.quantity || 1,
        unitPrice: item.unitPrice || 20,
        discount: 0,
      };
    });

    if (onTransferToSales) {
      onTransferToSales({
        customerId: customers[0]?.id,
        items: itemsToTransfer,
        notes: `روشتة طبية - ${prescriptionResult.doctorOrIssuer || 'الطبيب'} | المريض: ${prescriptionResult.patientOrPartyName || 'غير محدد'} | إرشادات: ${prescriptionResult.pharmacistNotes}`,
      });
      setSuccessToast('تم استخراج أدوية الروشتة ونقلها إلى نقطة البيع بنجاح!');
      if (onClose) setTimeout(onClose, 1200);
    }
  };

  const handleTransferToPurchaseManager = () => {
    if (!parsedResult) return;

    const itemsToTransfer = (parsedResult.items || []).map((item) => {
      const product = products.find((p) => p.id === item.productId) || products.find((p) => p.tradeName.toLowerCase().includes(item.requestedName.toLowerCase()));
      return {
        product: product || {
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
              <h2 className="text-lg font-black tracking-wide">مساعد Google Gemini الذكي للصيدليات</h2>
              <span className="bg-amber-400 text-slate-950 text-[11px] px-2 py-0.5 rounded-full font-bold">
                ذكاء اصطناعي فوري
              </span>
            </div>
            <p className="text-xs text-emerald-100 mt-0.5">
              إصدار الفواتير بالأوامر الصوتية والنصية، قراءة الروشتات الطبية، وتحليل البدائل بدقة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowApiKeyModal(true)}
            className="px-3.5 py-1.5 bg-white/15 hover:bg-white/25 border border-white/30 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="إعدادات ومصادقة مفتاح Gemini API"
          >
            <Key className="w-3.5 h-3.5 text-amber-300" />
            <span>إعدادات المفتاح والمصادقة 🔑</span>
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

      {/* Notice Banner if key is missing or prompt for configuration */}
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
            تهيئة المفتاح الآن ✨
          </button>
        </div>
      )}

      {/* Tabs Menu */}
      <div className="flex border-b border-slate-200 bg-slate-50/80 px-4 pt-2 gap-2 overflow-x-auto">
        <button
          onClick={() => setActiveMode('prompt')}
          className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 ${
            activeMode === 'prompt'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="w-4 h-4 text-emerald-600" />
          إنشاء الأوامر والفواتير بالنص والصوت
        </button>

        <button
          onClick={() => setActiveMode('prescription')}
          className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 ${
            activeMode === 'prescription'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Camera className="w-4 h-4 text-sky-600" />
          ماسح وقارئ الروشتات الطبية (Vision)
        </button>

        <button
          onClick={() => setActiveMode('alternatives')}
          className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 ${
            activeMode === 'alternatives'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Pill className="w-4 h-4 text-purple-600" />
          مستكشف البدائل والتداخلات
        </button>

        <button
          onClick={() => setActiveMode('chat')}
          className={`px-4 py-2.5 text-xs font-bold rounded-t-xl transition cursor-pointer flex items-center gap-2 ${
            activeMode === 'chat'
              ? 'bg-white text-emerald-800 border-t-2 border-r border-l border-slate-200 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-amber-600" />
          محادثة واستشارة صيدلانية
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
        {/* TAB 1: NATURAL LANGUAGE & VOICE PROMPT                        */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'prompt' && (
          <div className="space-y-4">
            <div className="bg-emerald-50/60 border border-emerald-100 p-3.5 rounded-xl text-xs text-emerald-900 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">أمثلة للأوامر التي يفهمها جيميني بذكاء:</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button
                    onClick={() =>
                      setPromptText('أصدر فاتورة بيع للعميل شركة التجار: 2 علبة أوجمنتين 1 جم و 3 علب بنادول إكسترا مع خصم 10 ر.س ودفع نقدي')
                    }
                    className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 transition cursor-pointer text-[11px]"
                  >
                    💡 "فاتورة بيع لشركة التجار: 2 أوجمنتين و 3 بنادول مع خصم"
                  </button>
                  <button
                    onClick={() =>
                      setPromptText('أنشئ أمر شراء للمورد شركة فارما بـ 50 علبة بروفين 400 مجم و 30 قلم أنسولين لانتوس بسعر التكلفة')
                    }
                    className="bg-white px-2.5 py-1 rounded-lg border border-emerald-200 text-slate-700 hover:border-emerald-500 hover:text-emerald-800 transition cursor-pointer text-[11px]"
                  >
                    💡 "أمر شراء لمورد فارما: 50 بروفين و 30 لانتوس"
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
            </div>

            {/* Input Box with Voice & Prompt */}
            <div className="relative">
              <textarea
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="اكتب تفاصيل الفاتورة أو الأمر المطلوب هنا باللغة الطبيعية، أو اضغط على أيقونة الميكروفون للإملاء الصوتي المباشر..."
                rows={3}
                className="w-full p-4 pl-24 border-2 border-emerald-200 focus:border-emerald-600 rounded-2xl outline-none text-sm text-slate-800 bg-white shadow-inner resize-none leading-relaxed"
              />

              <div className="absolute left-3 bottom-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  className={`p-2.5 rounded-xl transition cursor-pointer shadow-sm flex items-center gap-1 text-xs font-bold ${
                    isListening
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                  }`}
                  title={isListening ? 'جارٍ الاستماع... انقر للإيقاف' : 'إملاء صوتي مباشر'}
                >
                  <Mic className="w-4 h-4" />
                  <span>{isListening ? 'استماع...' : 'تحدث'}</span>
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
                    {parsedResult.partyName && (
                      <span className="text-xs bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg border border-emerald-200">
                        {parsedResult.orderType === 'sales' ? 'العميل: ' : 'المورد: '}
                        {parsedResult.partyName}
                      </span>
                    )}
                    <span className="text-xs bg-slate-200 text-slate-800 font-medium px-2.5 py-1 rounded-lg">
                      الدفع: {parsedResult.paymentMethod === 'card' ? 'بطاقة/شبكة' : parsedResult.paymentMethod === 'credit' ? 'آجل' : 'نقدي'}
                    </span>
                  </div>
                </div>

                {/* Warnings if any */}
                {parsedResult.warnings && parsedResult.warnings.length > 0 && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 space-y-1">
                    <p className="font-bold flex items-center gap-1 text-amber-800">
                      <AlertTriangle className="w-3.5 h-3.5" /> ملاحظات صيدلانية:
                    </p>
                    {parsedResult.warnings.map((w, idx) => (
                      <p key={idx} className="mr-4 list-disc">• {w}</p>
                    ))}
                  </div>
                )}

                {/* Items Table */}
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full text-xs text-right">
                    <thead className="bg-slate-100 text-slate-700 font-bold">
                      <tr>
                        <th className="p-2.5">#</th>
                        <th className="p-2.5">الصنف المطلوب</th>
                        <th className="p-2.5">المطابقة في النظام</th>
                        <th className="p-2.5 text-center">الكمية</th>
                        <th className="p-2.5">سعر الوحدة</th>
                        <th className="p-2.5">الخصم</th>
                        <th className="p-2.5">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedResult.items.map((item, idx) => {
                        const matched = products.find((p) => p.id === item.productId);
                        return (
                          <tr key={idx} className="hover:bg-slate-50/80">
                            <td className="p-2.5 font-mono text-slate-400">{idx + 1}</td>
                            <td className="p-2.5 font-bold text-slate-800">{item.requestedName}</td>
                            <td className="p-2.5">
                              {matched ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-medium border border-emerald-200">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  {matched.tradeName}
                                </span>
                              ) : (
                                <span className="text-amber-700 bg-amber-50 px-2 py-0.5 rounded font-medium border border-amber-200">
                                  {item.matchedProductName || 'صنف جديد غير مسجل'}
                                </span>
                              )}
                            </td>
                            <td className="p-2.5 text-center font-bold text-slate-900">
                              {item.quantity} {item.unit || ''}
                            </td>
                            <td className="p-2.5 font-mono">{item.unitPrice.toFixed(2)} ر.س</td>
                            <td className="p-2.5 font-mono text-rose-600">{(item.discount || 0).toFixed(2)} ر.س</td>
                            <td className="p-2.5 font-mono font-bold text-emerald-800">{item.total.toFixed(2)} ر.س</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="text-xs text-slate-600">
                    إجمالي البنود: <strong className="font-mono text-emerald-800">{parsedResult.items.length}</strong> | 
                    المبلغ الكلي: <strong className="font-mono text-emerald-800">
                      {parsedResult.items.reduce((sum, it) => sum + it.total, 0).toFixed(2)} ر.س
                    </strong>
                  </div>

                  <div className="flex items-center gap-2">
                    {parsedResult.orderType === 'sales' ? (
                      <button
                        onClick={handleTransferToSalesPOS}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
                      >
                        <ShoppingCart className="w-4 h-4" />
                        نقل إلى فاتورة المبيعات / نقطة البيع
                      </button>
                    ) : (
                      <button
                        onClick={handleTransferToPurchaseManager}
                        className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm cursor-pointer"
                      >
                        <Truck className="w-4 h-4" />
                        نقل إلى أمر الشراء وفاتورة المورد
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: PRESCRIPTION IMAGE SCANNER (VISION OCR)                */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'prescription' && (
          <div className="space-y-4">
            <div className="bg-sky-50/70 border border-sky-200 p-3.5 rounded-xl text-xs text-sky-900 flex items-start gap-2.5">
              <Camera className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">ماسح الروشتات وفواتير الموردين بالذكاء الاصطناعي (Gemini Vision):</p>
                <p className="mt-1 text-slate-600">
                  قم بتصوير الروشتة المكتوبة بخط اليد أو فاتورة المورد، وسيقوم Gemini بالتعرف التلقائي على أسماء الأدوية، الجرعات، وتجهيز الفاتورة.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Left Box: Image Upload & Preview */}
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-4 flex flex-col items-center justify-center min-h-[260px] bg-slate-50/50 hover:bg-slate-50 transition relative">
                {prescriptionImage ? (
                  <div className="space-y-3 w-full text-center">
                    <img
                      src={prescriptionImage}
                      alt="Prescription"
                      className="max-h-56 mx-auto rounded-xl object-contain border border-slate-200 shadow-sm"
                    />
                    <div className="flex justify-center gap-2">
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        تغيير الصورة
                      </button>
                      <button
                        onClick={() => {
                          setPrescriptionImage(null);
                          setPrescriptionResult(null);
                        }}
                        className="px-3 py-1.5 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-lg text-xs font-medium cursor-pointer"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center p-6 space-y-3">
                    <div className="p-3 bg-sky-100 text-sky-700 rounded-full inline-block">
                      <Camera className="w-8 h-8" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-slate-800">اختر أو التقط صورة الروشتة / الفاتورة</p>
                      <p className="text-xs text-slate-500 mt-1">يدعم ملفات JPG و PNG وفواتير الكاميرا</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 mx-auto cursor-pointer shadow-sm"
                    >
                      <Upload className="w-4 h-4" />
                      اختيار صورة من الجهاز / الكاميرا
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </div>

              {/* Right Box: Action & OCR Results */}
              <div className="flex flex-col justify-between border border-slate-200 rounded-2xl p-4 bg-white">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    الأدوية المستخرجة والتوجيهات
                  </h3>

                  {prescriptionResult ? (
                    <div className="space-y-3 text-xs">
                      <div className="p-2.5 bg-slate-100 rounded-xl flex items-center justify-between">
                        <span>المريض/الجهة: <strong>{prescriptionResult.patientOrPartyName || 'غير محدد'}</strong></span>
                        <span>الطبيب: <strong>{prescriptionResult.doctorOrIssuer || 'طبيب عام'}</strong></span>
                      </div>

                      <div className="max-h-48 overflow-y-auto space-y-1.5 divide-y divide-slate-100">
                        {prescriptionResult.extractedItems.map((it, idx) => (
                          <div key={idx} className="pt-1.5 first:pt-0 flex items-center justify-between">
                            <div>
                              <p className="font-bold text-slate-800">{it.medicineNameOnImage}</p>
                              {it.dosageAndDirections && (
                                <p className="text-[11px] text-slate-500">{it.dosageAndDirections}</p>
                              )}
                            </div>
                            <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              {it.quantity} علبة
                            </span>
                          </div>
                        ))}
                      </div>

                      {prescriptionResult.pharmacistNotes && (
                        <div className="p-2 bg-amber-50 rounded-lg text-amber-900 text-[11px] border border-amber-200">
                          <strong>ملاحظة الصيدلي:</strong> {prescriptionResult.pharmacistNotes}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      قم برفع أو تصوير الروشتة ثم اضغط على زر "تحليل وقراءة الروشتة" لعرض الأدوية المستخرجة.
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={handleAnalyzeImage}
                    disabled={!prescriptionImage || isLoadingImage}
                    className={`px-4 py-2.5 bg-sky-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                      !prescriptionImage || isLoadingImage
                        ? 'opacity-50 cursor-not-allowed'
                        : 'hover:bg-sky-800 cursor-pointer shadow-sm'
                    }`}
                  >
                    {isLoadingImage ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جارٍ قراءة الصورة...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>تحليل وقراءة الروشتة</span>
                      </>
                    )}
                  </button>

                  {prescriptionResult && (
                    <button
                      onClick={handleTransferPrescriptionToSales}
                      className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <ShoppingCart className="w-4 h-4" />
                      إدراج في فاتورة البيع
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: DRUG ALTERNATIVES & INTERACTIONS                       */}
        {/* ------------------------------------------------------------- */}
        {activeMode === 'alternatives' && (
          <div className="space-y-4">
            <div className="flex gap-2">
              <input
                type="text"
                value={altSearchDrug}
                onChange={(e) => setAltSearchDrug(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchAlternatives()}
                placeholder="اكتب اسم الدواء للبحث عن بدائله المتوفرة في المخزون (مثلاً: أوجمنتين، بنادول، بروفين، املور)..."
                className="flex-1 p-3 border-2 border-purple-200 focus:border-purple-600 rounded-xl outline-none text-xs text-slate-800 bg-white"
              />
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
