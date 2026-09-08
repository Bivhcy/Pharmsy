import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Key,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
  Eye,
  EyeOff,
  ShieldCheck,
  Smartphone,
  Server,
  Zap,
  HelpCircle,
  X,
  RefreshCw,
  Trash2,
  Cpu,
  Sliders,
} from 'lucide-react';
import {
  getStoredApiKey,
  setStoredApiKey,
  clearStoredApiKey,
  getStoredModel,
  setStoredModel,
  validateApiKeyWithGemini,
  checkGeminiStatus,
  AVAILABLE_GEMINI_MODELS,
} from '../utils/geminiClient';

interface GeminiApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onKeyConfigured?: () => void;
}

export const GeminiApiKeyModal: React.FC<GeminiApiKeyModalProps> = ({
  isOpen,
  onClose,
  onKeyConfigured,
}) => {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>('gemini-3.8-flash');
  const [customModelName, setCustomModelName] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    success: boolean;
    message: string;
    reply?: string;
    usedModel?: string;
  } | null>(null);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [isCopiedLink, setIsCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<'setup' | 'models' | 'android_guide' | 'faq'>('setup');

  useEffect(() => {
    if (isOpen) {
      const storedKey = getStoredApiKey();
      setApiKey(storedKey);
      setValidationResult(null);

      const storedModel = getStoredModel();
      const isKnown = AVAILABLE_GEMINI_MODELS.some((m) => m.id === storedModel && !m.isCustom);
      if (isKnown) {
        setSelectedModel(storedModel);
        setCustomModelName('');
      } else {
        setSelectedModel('custom');
        setCustomModelName(storedModel);
      }

      checkGeminiStatus().then((status) => {
        setHasServerKey(Boolean(status.hasServerKey));
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getEffectiveModelName = () => {
    if (selectedModel === 'custom') {
      return customModelName.trim() || 'gemini-3.8-flash';
    }
    return selectedModel;
  };

  const handleTestAndSave = async () => {
    const keyToTest = apiKey.trim();
    if (!keyToTest) {
      setValidationResult({
        success: false,
        message: 'يرجى إدخال مفتاح API أولاً (يبدأ عادةً بـ AQ. أو AIza...).',
      });
      return;
    }

    const modelToUse = getEffectiveModelName();
    setIsValidating(true);
    setValidationResult(null);

    const result = await validateApiKeyWithGemini(keyToTest, modelToUse);
    setIsValidating(false);
    setValidationResult(result);

    if (result.success) {
      setStoredApiKey(keyToTest);
      setStoredModel(result.usedModel || modelToUse);
      if (onKeyConfigured) {
        onKeyConfigured();
      }
    }
  };

  const handleClearKey = () => {
    clearStoredApiKey();
    setApiKey('');
    setValidationResult({
      success: true,
      message: 'تمت إزالة المفتاح من التخزين المحلي.',
    });
    if (onKeyConfigured) {
      onKeyConfigured();
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setApiKey(text.trim());
      }
    } catch {
      // Ignore clipboard read errors in restricted contexts
    }
  };

  const handleCopyAiStudioUrl = () => {
    navigator.clipboard.writeText('https://aistudio.google.com/app/apikey');
    setIsCopiedLink(true);
    setTimeout(() => setIsCopiedLink(false), 2000);
  };

  return (
    <div
      id="gemini-auth-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs text-right animate-fadeIn"
      dir="rtl"
    >
      <div
        id="gemini-auth-modal-card"
        className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[92vh]"
      >
        {/* Modal Top Header */}
        <div className="bg-gradient-to-l from-emerald-800 via-teal-800 to-slate-900 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white/10 flex items-center justify-center border border-white/20 text-amber-400">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight">
                  مصادقة وإعداد Google Gemini AI
                </h2>
                <span className="bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-[11px] px-2 py-0.5 rounded-full font-mono">
                  {getEffectiveModelName()}
                </span>
              </div>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                تخصيص النموذج، تفعيل الأوامر الصوتية، قراءة الروشتات بالكاميرا، وبدائل الأدوية
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 transition cursor-pointer"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 pt-3 bg-slate-50 overflow-x-auto">
          <button
            onClick={() => setActiveTab('setup')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'setup'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            المفتاح والمصادقة
          </button>

          <button
            onClick={() => setActiveTab('models')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'models'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-amber-500" />
            اختيار وتخصيص النموذج (Model)
          </button>

          <button
            onClick={() => setActiveTab('android_guide')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'android_guide'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            دليل الأندرويد (APK)
          </button>

          <button
            onClick={() => setActiveTab('faq')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 whitespace-nowrap cursor-pointer ${
              activeTab === 'faq'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            الأسئلة والمجانية
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-slate-700 text-xs">
          {/* ========================================================= */}
          {/* TAB 1: SETUP & API KEY ENTRY                              */}
          {/* ========================================================= */}
          {activeTab === 'setup' && (
            <div className="space-y-4">
              {/* Active Model Indicator with Quick Switcher */}
              <div className="bg-slate-100/90 rounded-2xl p-3.5 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="text-xs font-bold text-slate-800">النموذج المختار للطلبات:</span>
                  <select
                    value={selectedModel}
                    onChange={(e) => {
                      const newModel = e.target.value;
                      setSelectedModel(newModel);
                      if (newModel !== 'custom') {
                        setStoredModel(newModel);
                      }
                    }}
                    className="bg-white px-2.5 py-1 rounded-lg border border-slate-300 text-emerald-800 font-mono text-xs font-bold outline-hidden focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  >
                    {AVAILABLE_GEMINI_MODELS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('models')}
                  className="text-[11px] text-emerald-700 hover:text-emerald-800 font-bold flex items-center gap-1 underline cursor-pointer self-end sm:self-auto"
                >
                  <Sliders className="w-3.5 h-3.5" />
                  تفاصيل ومقارنة النماذج
                </button>
              </div>

              {/* Step 1-2-3 Quick Guide */}
              <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2 text-xs">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    خطوات استخراج المفتاح المجاني من Google (خلال دقيقة واحدة):
                  </h3>
                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-emerald-300 shadow-2xs hover:shadow-xs transition"
                  >
                    <span>فتح الموقع الرسمي</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-slate-600">
                  <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                      <span className="text-emerald-600 font-mono">1.</span> تسجيل الدخول
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      سجّل دخولك بحساب Google (Gmail) العادي مجاناً في Google AI Studio.
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                      <span className="text-emerald-600 font-mono">2.</span> إنشاء المفتاح
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      اضغط على زر <b className="text-slate-800">"Create API key"</b> ثم اختر مشروع جديد أو افتراضي.
                    </p>
                  </div>

                  <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                      <span className="text-emerald-600 font-mono">3.</span> نسخ ولصق
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      اضغط على <b className="text-slate-800">أيقونة النسخ (المربعين 📋)</b> بجانب المفتاح (يبدأ بـ <span className="font-mono text-emerald-700">AQ.</span> أو <span className="font-mono text-emerald-700">AIza...</span>) ثم الصقه هنا.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-200/60">
                  <span>الرابط المباشر لمنصة المفاتيح:</span>
                  <button
                    onClick={handleCopyAiStudioUrl}
                    className="flex items-center gap-1 text-emerald-700 hover:text-emerald-800 font-mono font-bold cursor-pointer"
                  >
                    {isCopiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {isCopiedLink ? 'تم نسخ الرابط' : 'نسخ الرابط'}
                  </button>
                </div>
              </div>

              {/* API Key Input Section */}
              <div className="space-y-2">
                <label className="block text-xs font-black text-slate-800 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Key className="w-4 h-4 text-emerald-700" />
                    أدخل مفتاح Gemini API الخاص بك (Client API Key):
                  </span>
                  {apiKey && (
                    <span className="text-[11px] text-emerald-700 font-normal">
                      المفتاح محفوظ ومحمي محلياً
                    </span>
                  )}
                </label>

                <div className="relative flex items-center">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => {
                      setApiKey(e.target.value);
                      setValidationResult(null);
                    }}
                    placeholder="مثال: AQ.Ab8RN6... أو AIzaSy..."
                    className="w-full pl-28 pr-4 py-3 bg-white rounded-2xl border border-slate-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 text-slate-900 font-mono text-xs transition outline-hidden shadow-2xs"
                  />

                  <div className="absolute left-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowKey(!showKey)}
                      className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
                      title={showKey ? 'إخفاء المفتاح' : 'إظهار المفتاح'}
                    >
                      {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={handlePaste}
                      className="px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200 transition cursor-pointer"
                      title="لصق من الحافظة"
                    >
                      لصق
                    </button>
                  </div>
                </div>
              </div>

              {/* Validation Result Box */}
              {validationResult && (
                <div
                  className={`p-3.5 rounded-2xl border flex items-start gap-2.5 text-xs animate-fadeIn ${
                    validationResult.success
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  {validationResult.success ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-bold">{validationResult.message}</p>
                    {validationResult.reply && (
                      <p className="text-[11px] text-emerald-700 mt-1 bg-white/70 p-2 rounded-lg border border-emerald-200 font-mono">
                        رد النموذج التجريبي: "{validationResult.reply}"
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Actions Button Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTestAndSave}
                    disabled={isValidating || !apiKey.trim()}
                    className="px-5 py-2.5 bg-gradient-to-r from-emerald-800 to-teal-700 hover:from-emerald-900 hover:to-teal-800 text-white text-xs font-black rounded-xl shadow-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isValidating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>جاري فحص المفتاح والاتصال بنموذج {getEffectiveModelName()}...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4 text-amber-300" />
                        <span>اختبار وحفظ المفتاح والتفعيل</span>
                      </>
                    )}
                  </button>

                  {getStoredApiKey() && (
                    <button
                      type="button"
                      onClick={handleClearKey}
                      className="px-3.5 py-2.5 text-rose-700 hover:bg-rose-50 border border-rose-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                      title="مسح المفتاح المحفوظ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>مسح المفتاح</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-slate-600 hover:text-slate-800 hover:bg-slate-100 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  إغلاق النافذة
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: MODEL SELECTOR & CUSTOMIZATION                     */}
          {/* ========================================================= */}
          {activeTab === 'models' && (
            <div className="space-y-4 animate-fadeIn">
              <div className="bg-amber-50/90 border border-amber-200/90 rounded-2xl p-4 text-slate-700 space-y-2">
                <h3 className="font-bold text-slate-900 flex items-center gap-2 text-xs">
                  <Cpu className="w-4 h-4 text-amber-700" />
                  مرونة اختيار النموذج وتفادي انتهاء الصلاحية مستقبلاً:
                </h3>
                <p className="text-[11px] leading-relaxed text-slate-600">
                  تتيح لك هذه الميزة تحديد نموذج Google Gemini المطلوب بدقة، أو استخدام خيار{' '}
                  <b className="text-slate-800">"Gemini Flash Latest (تحديث تلقائي مستمر)"</b> الذي يضمن الترقية التلقائية إلى أحدث جيل تصدره Google مع مرور السنوات دون أي تعديل في الكود.
                </p>
              </div>

              {/* Models List */}
              <div className="space-y-2.5">
                {AVAILABLE_GEMINI_MODELS.map((model) => {
                  const isSelected = selectedModel === model.id;
                  return (
                    <div
                      key={model.id}
                      onClick={() => {
                        setSelectedModel(model.id);
                        if (!model.isCustom) {
                          setStoredModel(model.id);
                        }
                      }}
                      className={`p-3.5 rounded-2xl border-2 transition cursor-pointer flex items-start justify-between gap-3 ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/50 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                            isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300'
                          }`}>
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span className="font-black text-slate-800 text-xs">{model.name}</span>
                          {model.badge && (
                            <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              {model.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 pr-5.5 leading-relaxed">{model.description}</p>

                        {/* If custom is selected, show input */}
                        {model.isCustom && isSelected && (
                          <div className="mt-3 pr-5.5 space-y-1.5" onClick={(e) => e.stopPropagation()}>
                            <label className="block text-[11px] font-bold text-slate-700">
                              اكتب اسم النموذج المخصص كما تعلنه Google:
                            </label>
                            <input
                              type="text"
                              value={customModelName}
                              onChange={(e) => {
                                setCustomModelName(e.target.value);
                                setStoredModel(e.target.value);
                              }}
                              placeholder="مثال: gemini-3.8-flash أو gemini-4.0-flash"
                              className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-mono text-slate-900 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 outline-hidden"
                            />
                            <p className="text-[10px] text-slate-400">
                              سيتم إرسال هذا الاسم مباشرة في طلبات API والتحقق من صلاحيته.
                            </p>
                          </div>
                        )}
                      </div>

                      <code className="text-[10px] font-mono bg-slate-100 px-2 py-1 rounded text-slate-600 shrink-0">
                        {model.id}
                      </code>
                    </div>
                  );
                })}
              </div>

              {/* Test with selected model button */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setStoredModel(getEffectiveModelName());
                    setActiveTab('setup');
                  }}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs shadow-2xs transition cursor-pointer"
                >
                  حفظ النموذج والانتقال للمفتاح ←
                </button>

                <span className="text-[11px] text-slate-500">
                  النموذج النشط: <b className="text-emerald-800 font-mono">{getEffectiveModelName()}</b>
                </span>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: ANDROID (APK) INSTRUCTIONS                         */}
          {/* ========================================================= */}
          {activeTab === 'android_guide' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl p-4">
                <h3 className="text-xs font-black text-slate-900 flex items-center gap-2 mb-2">
                  <Smartphone className="w-4 h-4 text-sky-700" />
                  كيف يعمل الذكاء الاصطناعي في تطبيق أندرويد للهواتف (APK)؟
                </h3>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  عند تصدير وتشغيل التطبيق كملف APK على هاتفك أو جهازك اللوحي، يتصل التطبيق مباشرة بخوادم Google Gemini باستخدام مفتاحك والنموذج الذي تختاره، بدون الحاجة لأي سيرفر وسيط.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-600">
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    📷 كاميرا قراءة الروشتات
                  </h4>
                  <p className="text-[11px] leading-relaxed">
                    اضغط على أيقونة الكاميرا في شاشة المبيعات أو المساعد، التقط صورة الروشتة بوضوح، وسيتم استخراج الأصناف والجرعات ومطابقتها مع المخزون تلقائياً.
                  </p>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                  <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    🎙️ الأوامر الصوتية الذكية
                  </h4>
                  <p className="text-[11px] leading-relaxed">
                    اضغط على زر الميكروفون وانطق الطلب (مثال: "بيع 2 علبة بنادول للعميل محمد نقداً") وسيقوم الذكاء الاصطناعي بتجهيز الفاتورة فوراً.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: FAQ & FREE QUOTA                                   */}
          {/* ========================================================= */}
          {activeTab === 'faq' && (
            <div className="space-y-3">
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <h4 className="font-bold text-slate-900 text-xs">هل الخدمة مجانية فعلاً؟</h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  نعم، تمنح Google حصة مجانية يومية سخية (Free Tier) تصل إلى 15 استعلام في الدقيقة و 1,500 استعلام يومياً لنموذج Flash، وهي كافية تماماً لتشغيل صيدلية نشطة بالكامل دون أي رسوم أو الحاجة لبطاقة بنكية.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <h4 className="font-bold text-slate-900 text-xs">أين يتم حفظ مفتاح API والنموذج؟</h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  يتم حفظ المفتاح والنموذج محلياً في مساحة التخزين الآمنة للمتصفح أو الهاتف (`localStorage`). لا يتم إرسال المفتاح لأي طرف ثالث سوى Google مباشرة.
                </p>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
                <h4 className="font-bold text-slate-900 text-xs">ماذا أفعل عند ظهور أخطاء في الاتصال؟</h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  تأكد من اتصال هاتفك بالإنترنت، ومن صحة المفتاح من Google AI Studio، أو جرّب تبديل النموذج إلى <code className="bg-white px-1 font-mono text-emerald-800">gemini-flash-latest</code>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
