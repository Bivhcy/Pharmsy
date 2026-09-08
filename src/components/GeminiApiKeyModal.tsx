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
} from 'lucide-react';
import {
  getStoredApiKey,
  setStoredApiKey,
  clearStoredApiKey,
  validateApiKeyWithGemini,
  checkGeminiStatus,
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
  const [isValidating, setIsValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<{
    success: boolean;
    message: string;
    reply?: string;
  } | null>(null);
  const [hasServerKey, setHasServerKey] = useState(false);
  const [isCopiedLink, setIsCopiedLink] = useState(false);
  const [activeTab, setActiveTab] = useState<'setup' | 'android_guide' | 'faq'>('setup');

  useEffect(() => {
    if (isOpen) {
      const stored = getStoredApiKey();
      setApiKey(stored);
      setValidationResult(null);
      checkGeminiStatus().then((status) => {
        setHasServerKey(Boolean(status.hasServerKey));
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestAndSave = async () => {
    const keyToTest = apiKey.trim();
    if (!keyToTest) {
      setValidationResult({
        success: false,
        message: 'يرجى إدخال مفتاح API أولاً (يبدأ عادةً بـ AIzaSy...).',
      });
      return;
    }

    setIsValidating(true);
    setValidationResult(null);

    const result = await validateApiKeyWithGemini(keyToTest);
    setIsValidating(false);
    setValidationResult(result);

    if (result.success) {
      setStoredApiKey(keyToTest);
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
              <h2 className="text-lg font-black tracking-tight flex items-center gap-2">
                مصادقة وإعداد Google Gemini AI
                <span className="bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-[11px] px-2 py-0.5 rounded-full">
                  Flash 3.8
                </span>
              </h2>
              <p className="text-xs text-emerald-100/80 mt-0.5">
                تفعيل الأوامر الصوتية، قراءة الروشتات بالكاميرا، وبدائل الأدوية (ويب وأندرويد)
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
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 pt-3 bg-slate-50">
          <button
            onClick={() => setActiveTab('setup')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'setup'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Key className="w-3.5 h-3.5" />
            إعداد المفتاح والمصادقة
          </button>

          <button
            onClick={() => setActiveTab('android_guide')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'android_guide'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            دليل تطبيق الأندرويد (APK)
          </button>

          <button
            onClick={() => setActiveTab('faq')}
            className={`pb-2.5 px-3 text-xs font-bold transition flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'faq'
                ? 'border-emerald-600 text-emerald-800'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            الأسئلة الشائعة والمجانية
          </button>
        </div>

        {/* Modal Body with scroll */}
        <div className="p-5 overflow-y-auto space-y-5 text-slate-700 text-sm flex-1">
          {/* ========================================================= */}
          {/* TAB 1: SETUP & AUTHENTICATION                             */}
          {/* ========================================================= */}
          {activeTab === 'setup' && (
            <div className="space-y-5">
              {/* Status Alert */}
              {hasServerKey ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-emerald-900">
                      خادم الويب مهيأ مسبقاً بمفتاح Gemini الافتراضي
                    </p>
                    <p className="text-emerald-700 mt-0.5">
                      يمكنك استخدام النظام مباشرة، أو إدخال مفتاحك الشخصي أدناه لحفظه على هاتفك وتطبيق الأندرويد لضمان استقلالية الاستهلاك وحصتك المجانية الخاصة.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <p className="font-bold text-amber-900">
                      يلزم توفير مفتاح Google Gemini API لتشغيل ميزات الذكاء الاصطناعي
                    </p>
                    <p className="text-amber-700 mt-0.5">
                      المفتاح مجاني 100% من Google، ولا يتطلب أي بطاقة دفع أو اشتراك مالي. اتبع الخطوات السريعة أدناه.
                    </p>
                  </div>
                </div>
              )}

              {/* Step by step guide card */}
              <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-700 text-white flex items-center justify-center text-[11px]">
                      1
                    </span>
                    كيفية استخراج مفتاح Google Gemini مجاناً في دقيقة:
                  </h3>

                  <a
                    href="https://aistudio.google.com/app/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-white px-3 py-1 rounded-xl border border-emerald-300 shadow-2xs hover:bg-emerald-50 transition"
                  >
                    <span>فتح Google AI Studio</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-600">
                  <div className="bg-white p-3 rounded-xl border border-slate-200/80 shadow-2xs">
                    <p className="font-bold text-slate-800 mb-1 flex items-center gap-1">
                      <span className="text-emerald-600 font-mono">1.</span> تسجيل الدخول
                    </p>
                    <p className="text-[11px] leading-relaxed">
                      ادخل على <span className="font-mono text-emerald-800">aistudio.google.com</span> بحساب Gmail الخاص بك.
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
                        <span>جاري فحص المفتاح والاتصال...</span>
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
          {/* TAB 2: ANDROID (APK) INSTRUCTIONS                         */}
          {/* ========================================================= */}
          {activeTab === 'android_guide' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-2xl p-4">
                <h3 className="text-xs font-black text-slate-900 flex items-center gap-2 mb-2">
                  <Smartphone className="w-4 h-4 text-sky-700" />
                  كيف يعمل الذكاء الاصطناعي في تطبيق أندرويد للهواتف (APK)؟
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  عند تثبيت ملف الـ APK الخاص بنظام <b>PharmAccount</b> على هاتفك المحمول أو التابلت، يتم حفظ المفتاح بأمان داخل ذاكرة التطبيق المحلية المشفرة.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                  <p className="font-black text-slate-900 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-700 text-white flex items-center justify-center text-[10px]">
                      A
                    </span>
                    تصوير الروشتات الطبية بكاميرا الهاتف مباشرة:
                  </p>
                  <p className="text-slate-600 text-[11px] leading-relaxed pr-7">
                    بمجرد فتح تبويب <b>"قارئ وماسح الروشتات"</b>، اضغط على زر <b>الكاميرا</b> لالتقاط صورة للروشتة المكتوبة بخط يد الطبيب؛ حيث يقوم نموذج <b>Gemini Vision</b> بقراءتها واستخراج الأدوية وإضافتها لسلة المبيعات فوراً.
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                  <p className="font-black text-slate-900 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-700 text-white flex items-center justify-center text-[10px]">
                      B
                    </span>
                    الأوامر الصوتية باللغة العربية عبر الميكروفون:
                  </p>
                  <p className="text-slate-600 text-[11px] leading-relaxed pr-7">
                    اضغط على زر <b>الميكروفون</b> وتحدث بصوتك (مثال: <i>"فاتورة كاش للعميل محمد: علبتين بنادول ومرهم فيوسيدين مع خصم خمسة ريال"</i>)، وسيقوم النظام بتجهيز الفاتورة وترحيلها لنقطة البيع.
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 space-y-1.5">
                  <p className="font-black text-slate-900 flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-700 text-white flex items-center justify-center text-[10px]">
                      C
                    </span>
                    العمل دون الحاجة لتهيئة سيرفرات معقدة:
                  </p>
                  <p className="text-slate-600 text-[11px] leading-relaxed pr-7">
                    كل طلبات الذكاء الاصطناعي تذهب مباشرة من هاتفك المحمول إلى خوادم Google السحابية فائقة السرعة باستخدام مفتاحك، بينما تظل كافة بيانات الأدوية والفواتير والعملاء محفوظة ومحميّة في قاعدة بيانات SQLite المحلية على هاتفك.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 3: FAQ & FREE TIER DETAILS                            */}
          {/* ========================================================= */}
          {activeTab === 'faq' && (
            <div className="space-y-3 text-xs">
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1">
                <p className="font-black text-slate-900">
                  هل مفتاح Google Gemini مجاني حقاً؟
                </p>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  نعم، تمنح شركة Google كل مستخدم حصة مجانية سخية يومياً تصل إلى <b>1,500 استعلام مجاني يومياً</b> لنموذج <span className="font-mono font-bold">gemini-flash</span>، وهو ما يكفي صيدلية نشطة لإصدار مئات الفواتير والروشتات يومياً دون أي رسوم.
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1">
                <p className="font-black text-slate-900">
                  أين يتم حفظ المفتاح؟ وهل يمكن لأحد رؤيته؟
                </p>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  يتم تخزين المفتاح محلياً على جهازك / هاتفك فقط في مساحة التخزين الآمنة للمتصفح والتطبيق (Local Storage & SQLite). لا يتم إرسال المفتاح لأي أطراف ثالثة سوى واجهة Google الرسمية للمصادقة.
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-1">
                <p className="font-black text-slate-900">
                  ماذا أفعل إذا ظهرت رسالة خطأ أثناء معالجة الروشتة أو الفاتورة؟
                </p>
                <p className="text-slate-600 text-[11px] leading-relaxed">
                  تأكد أولاً من اتصال جهازك بالإنترنت، ثم افتح هذه النافذة واضغط على <b>"اختبار وحفظ المفتاح"</b> للتأكد من صلاحيته وعدم تجاوزه للحصة المحددة من Google AI Studio.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Modal Bottom Footer */}
        <div className="bg-slate-100 px-5 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                apiKey || hasServerKey ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
              }`}
            />
            <span className="font-bold text-slate-700">
              حالة الذكاء الاصطناعي:{' '}
              {apiKey || hasServerKey ? (
                <span className="text-emerald-700">نشط وجاهز للاستخدام</span>
              ) : (
                <span className="text-amber-700">في انتظار إدخال المفتاح</span>
              )}
            </span>
          </div>

          <span className="text-[11px] text-slate-400 font-mono">PharmAccount v2.6.0 AI Engine</span>
        </div>
      </div>
    </div>
  );
};
