import { Product, Customer, Supplier, Batch } from '../types';

export interface ExtractedOrderItem {
  productId?: string;
  matchedProductName?: string;
  requestedName: string;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discount?: number;
  total: number;
  matchConfidence?: 'high' | 'medium' | 'low' | 'not_found';
}

export interface ParsedOrderResult {
  orderType: 'sales' | 'purchase';
  partyName?: string;
  partyId?: string;
  paymentMethod?: 'cash' | 'card' | 'credit';
  invoiceType?: 'cash' | 'credit';
  discountAmount?: number;
  discountPercentage?: number;
  notes?: string;
  items: ExtractedOrderItem[];
  summaryMessage: string;
  warnings?: string[];
}

export interface PrescriptionExtractedItem {
  productId?: string;
  medicineNameOnImage: string;
  matchedTradeName?: string;
  dosageAndDirections?: string;
  quantity: number;
  unitPrice?: number;
  total?: number;
}

export interface PrescriptionAnalysisResult {
  documentType: 'prescription' | 'supplier_invoice';
  patientOrPartyName?: string;
  doctorOrIssuer?: string;
  extractedItems: PrescriptionExtractedItem[];
  pharmacistNotes: string;
  rawExtractedText?: string;
}

export interface DrugAlternativesResult {
  targetDrug: string;
  exactMatches: {
    productId?: string;
    tradeName: string;
    scientificName?: string;
    salePrice?: number;
    reason?: string;
  }[];
  therapeuticAlternatives: {
    productId?: string;
    tradeName: string;
    salePrice?: number;
    reason?: string;
  }[];
  counselingTips: string;
}

const GEMINI_STORAGE_KEY = 'pharmaccount_gemini_api_key';
const GEMINI_MODEL_STORAGE_KEY = 'pharmaccount_gemini_model';
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export interface GeminiModelOption {
  id: string;
  name: string;
  description: string;
  badge?: string;
  isCustom?: boolean;
}

export const AVAILABLE_GEMINI_MODELS: GeminiModelOption[] = [
  {
    id: 'gemini-3.8-flash',
    name: 'Gemini 3.8 Flash (الافتراضي)',
    description: 'النموذج الأحدث والأسرع مجاناً - فائق السرعة لقراءة الروشتات والأوامر الصوتية',
    badge: 'موصى به',
  },
  {
    id: 'gemini-3.7-flash',
    name: 'Gemini 3.7 Flash',
    description: 'النموذج الهجين الذكي مع قدرات تفكير متقدمة وسرعة فائقة',
    badge: 'ذكي وهجين',
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    description: 'إصدار فلاش سريع ومستقر جداً للمهام الصيدلية اليومية',
  },
  {
    id: 'gemini-3.5-flash',
    name: 'Gemini 3.5 Flash',
    description: 'نموذج فلاش خفيف وسريع لمعالجة الفواتير والأوامر',
  },
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    description: 'الأخف وزناً والأوفر استهلاكاً - استجابة فورية للأجهزة المحمولة',
    badge: 'خفيف وسريع',
  },
  {
    id: 'gemini-3.1-flash-lite',
    name: 'Gemini 3.1 Flash-Lite',
    description: 'إصدار لايت فائق السرعة ومناسب للاتصالات الضعيفة',
  },
  {
    id: 'gemini-3.1-pro-preview',
    name: 'Gemini 3.1 Pro Preview',
    description: 'أعلى دقة في التحليل والاستشارات الصيدلانية المعقدة واكتشاف التفاعلات',
    badge: 'دقة فائقة (Pro)',
  },
  {
    id: 'gemini-3-flash-preview',
    name: 'Gemini 3 Flash Preview',
    description: 'إصدار تمهيدي سريع من الجيل الثالث لنماذج فلاش',
  },
  {
    id: 'gemini-flash-latest',
    name: 'Gemini Flash Latest (تحديث تلقائي مستمر)',
    description: 'يتصل تلقائياً بأحدث إصدار فلاش تصدره Google لتفادي أي توقف مستقبلي للنماذج',
    badge: 'تحديث تلقائي',
  },
  {
    id: 'custom',
    name: 'كتابة اسم نموذج مخصص (Custom Model)',
    description: 'يتيح لك كتابة أي اسم نموذج تصدره Google في المستقبل يدوياً',
    isCustom: true,
  },
];

/**
 * Get stored user Gemini Model
 */
export function getStoredModel(): string {
  try {
    return localStorage.getItem(GEMINI_MODEL_STORAGE_KEY) || DEFAULT_GEMINI_MODEL;
  } catch {
    return DEFAULT_GEMINI_MODEL;
  }
}

/**
 * Save user Gemini Model
 */
export function setStoredModel(model: string): void {
  try {
    const trimmed = model.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, trimmed);
    } else {
      localStorage.setItem(GEMINI_MODEL_STORAGE_KEY, DEFAULT_GEMINI_MODEL);
    }
  } catch (err) {
    console.error('Error storing Gemini Model:', err);
  }
}

/**
 * Get stored user Gemini API Key
 */
export function getStoredApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Save user Gemini API Key
 */
export function setStoredApiKey(key: string): void {
  try {
    if (key.trim()) {
      localStorage.setItem(GEMINI_STORAGE_KEY, key.trim());
    } else {
      localStorage.removeItem(GEMINI_STORAGE_KEY);
    }
  } catch (err) {
    console.error('Error storing Gemini API Key:', err);
  }
}

/**
 * Clear stored API Key
 */
export function clearStoredApiKey(): void {
  try {
    localStorage.removeItem(GEMINI_STORAGE_KEY);
  } catch (err) {
    console.error('Error clearing Gemini API Key:', err);
  }
}

/**
 * Build headers including user's stored Gemini API Key and Model if available
 */
function getApiHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const key = getStoredApiKey();
  if (key) {
    headers['x-gemini-api-key'] = key;
  }
  const model = getStoredModel();
  if (model) {
    headers['x-gemini-model'] = model;
  }
  return headers;
}

/**
 * Validate an API key against the server or directly via Google Gemini REST API
 */
export async function validateApiKeyWithGemini(
  key: string,
  modelName?: string
): Promise<{ success: boolean; message: string; reply?: string; usedModel?: string }> {
  const cleanKey = key.trim();
  const targetModel = (modelName || getStoredModel() || DEFAULT_GEMINI_MODEL).trim();

  if (!cleanKey || cleanKey.length < 10) {
    return {
      success: false,
      message: 'الرجاء إدخال مفتاح API صحيح (يبدأ عادةً بـ AQ. أو AIza...).',
    };
  }

  // 1. First attempt: Try server validation endpoint if available
  try {
    const response = await fetch('/api/gemini/validate-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': cleanKey,
        'x-gemini-model': targetModel,
      },
      body: JSON.stringify({ apiKey: cleanKey, model: targetModel }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const resJson = await response.json();
      if (response.ok && resJson.success) {
        return {
          success: true,
          message: resJson.message || `تم التحقق بنجاح من المفتاح والاتصال بنموذج (${targetModel})!`,
          reply: resJson.reply,
          usedModel: targetModel,
        };
      } else if (!response.ok && resJson.error) {
        return {
          success: false,
          message: resJson.error,
        };
      }
    }
  } catch {
    // If server is not reachable or in mobile/Capacitor mode, proceed to direct client fallback below
  }

  // 2. Client-side Direct Validation Fallback (For Android APK / Mobile / Standalone)
  try {
    const directUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(targetModel)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
    const directRes = await fetch(directUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'مرحباً، تحقق من صحة اتصال تطبيق PharmAccount لإدارة الصيدليات.',
              },
            ],
          },
        ],
      }),
    });

    const directData = await directRes.json();
    if (!directRes.ok) {
      // If the selected model is deprecated or not found, try fallback to gemini-flash-latest
      if (targetModel !== 'gemini-flash-latest') {
        const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(cleanKey)}`;
        const fallbackRes = await fetch(fallbackUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: 'مرحباً، تحقق من صحة الاتصال.' }] }],
          }),
        });
        const fallbackData = await fallbackRes.json();
        if (fallbackRes.ok) {
          const candidateText = fallbackData?.candidates?.[0]?.content?.parts?.[0]?.text || 'الاتصال بالذكاء الاصطناعي نشط ومستقر.';
          return {
            success: true,
            message: `تم التحقق بنجاح (باستخدام التبديل التلقائي إلى gemini-flash-latest)!`,
            reply: candidateText.slice(0, 100),
            usedModel: 'gemini-flash-latest',
          };
        }
      }

      const errDetail = directData?.error?.message || 'المفتاح غير صالح أو الحساب لا يملك صلاحية الوصول لهذا النموذج.';
      return {
        success: false,
        message: `خطأ في مصادقة المفتاح مع نموذج (${targetModel}): ${errDetail}`,
      };
    }

    const candidateText = directData?.candidates?.[0]?.content?.parts?.[0]?.text || 'الاتصال بالذكاء الاصطناعي نشط ومستقر.';
    return {
      success: true,
      message: `تم التحقق بنجاح من صحة المفتاح واتصال النموذج (${targetModel})!`,
      reply: candidateText.slice(0, 100),
      usedModel: targetModel,
    };
  } catch (err: any) {
    return {
      success: false,
      message: `تعذر الاتصال بـ Google Gemini: ${err.message || 'تأكد من اتصال الإنترنت وصحة المفتاح.'}`,
    };
  }
}

/**
 * Format catalog snippet for Gemini context
 */
function prepareCatalogSnippet(products: Product[], batches: Batch[]) {
  return products.map((p) => {
    const totalStock = batches
      .filter((b) => b.productId === p.id)
      .reduce((sum, b) => sum + (b.quantity || 0), 0);
    return {
      id: p.id,
      tradeName: p.tradeName,
      scientificName: p.scientificName || '',
      barcode: p.barcode || '',
      salePrice: p.salePrice,
      costPrice: p.costPrice,
      stockQuantity: totalStock,
      commonNames: p.commonNames || '',
    };
  });
}

/**
 * Helper: Safely parse JSON from fetch response or return null
 */
async function safeParseJsonResponse(response: Response): Promise<any> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

/**
 * Helper: Direct client-side Gemini generation (for Android APK / Capacitor / offline server)
 */
async function directGeminiApiCall(
  contents: any[],
  systemInstruction?: string,
  jsonMode: boolean = false
): Promise<string> {
  const key = getStoredApiKey();
  if (!key) {
    throw new Error('يرجى إدخال مفتاح Google Gemini API أولاً من إعدادات الذكاء الاصطناعي.');
  }

  const chosenModel = getStoredModel() || DEFAULT_GEMINI_MODEL;
  let url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(key)}`;
  const body: any = {
    contents,
  };

  if (systemInstruction) {
    body.systemInstruction = {
      parts: [{ text: systemInstruction }],
    };
  }

  if (jsonMode) {
    body.generationConfig = {
      responseMimeType: 'application/json',
    };
  }

  let res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  // If the chosen model is not available or deprecated, auto-fallback to gemini-flash-latest
  if (!res.ok && chosenModel !== 'gemini-flash-latest') {
    const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${encodeURIComponent(key)}`;
    const fallbackRes = await fetch(fallbackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (fallbackRes.ok) {
      res = fallbackRes;
    }
  }

  const resJson = await res.json().catch(() => null);
  if (!res.ok || !resJson) {
    const msg = resJson?.error?.message || `خطأ من Google Gemini (${res.status})`;
    throw new Error(msg);
  }

  const text = resJson?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('لم يتم استلام أي نص من نموذج Gemini.');
  }

  return text;
}

/**
 * Call server endpoint to parse natural language or voice order into structured invoice
 */
export async function parseOrderWithGemini(
  prompt: string,
  products: Product[],
  batches: Batch[],
  customers: Customer[],
  suppliers: Supplier[],
  orderType?: 'sales' | 'purchase'
): Promise<ParsedOrderResult> {
  const catalog = prepareCatalogSnippet(products, batches);
  const customersList = customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone }));
  const suppliersList = suppliers.map((s) => ({ id: s.id, name: s.name, phone: s.phone }));

  // 1. Try server endpoint
  try {
    const response = await fetch('/api/gemini/parse-order', {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({
        prompt,
        productsCatalog: catalog,
        customersList,
        suppliersList,
        orderType,
        apiKey: getStoredApiKey() || undefined,
      }),
    });

    const resJson = await safeParseJsonResponse(response);
    if (resJson && resJson.success && resJson.data) {
      return resJson.data as ParsedOrderResult;
    } else if (resJson && resJson.error) {
      throw new Error(resJson.error);
    }
  } catch (err: any) {
    if (err.message && !err.message.includes('<!doctype') && !err.message.includes('fetch')) {
      // If it's a specific validation error, keep it or fall back
    }
  }

  // 2. Client-side Direct Fallback (For Android APK / Mobile / SPA)
  const systemInstruction = `أنت المساعد الصيدلي والمحاسبي الذكي لنظام PharmAccount.
مهمتك استخراج الأصناف والكميات والأسعار من النص أو الأمر الصوتي باللغة العربية وتحويله إلى كائن JSON منظم للفاتورة.
الأصناف المتوفرة في الصيدلية:
${JSON.stringify(catalog.slice(0, 100), null, 2)}

قائمة العملاء: ${JSON.stringify(customersList)}
قائمة الموردين: ${JSON.stringify(suppliersList)}`;

  const promptText = `قم بتحليل الطلب التالي وإنشاء فاتورة ${orderType === 'purchase' ? 'مشتريات' : 'مبيعات'}:
"${prompt}"

أعد النتيجة بصيغة JSON حصراً بالشكل:
{
  "orderType": "${orderType || 'sales'}",
  "partyName": "اسم العميل أو المورد إن وجد",
  "paymentMethod": "cash",
  "invoiceType": "cash",
  "discountAmount": 0,
  "notes": "",
  "items": [
    {
      "productId": "id الصنف إن تطابق",
      "matchedProductName": "الاسم التجاري المطابق من المخزون",
      "requestedName": "الاسم كما ذكره المستخدم",
      "quantity": 1,
      "unit": "علبة",
      "unitPrice": 10,
      "total": 10,
      "matchConfidence": "high"
    }
  ],
  "summaryMessage": "ملخص الفاتورة بالعربية"
}`;

  const rawJson = await directGeminiApiCall(
    [{ parts: [{ text: promptText }] }],
    systemInstruction,
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned) as ParsedOrderResult;
  } catch {
    throw new Error('تعذر تحويل رد الذكاء الاصطناعي إلى بيانات فاتورة منتظمة.');
  }
}

/**
 * Call server endpoint to OCR and analyze prescription / invoice image
 */
export async function analyzePrescriptionWithGemini(
  imageBase64: string,
  products: Product[],
  batches: Batch[],
  mimeType: string = 'image/jpeg'
): Promise<PrescriptionAnalysisResult> {
  const catalog = prepareCatalogSnippet(products, batches);

  // 1. Try server endpoint
  try {
    const response = await fetch('/api/gemini/analyze-prescription', {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({
        imageBase64,
        mimeType,
        productsCatalog: catalog,
        apiKey: getStoredApiKey() || undefined,
      }),
    });

    const resJson = await safeParseJsonResponse(response);
    if (resJson && resJson.success && resJson.data) {
      return resJson.data as PrescriptionAnalysisResult;
    } else if (resJson && resJson.error) {
      throw new Error(resJson.error);
    }
  } catch {
    // Proceed to direct fallback
  }

  // 2. Client-side Direct Vision Fallback (For Android APK / Mobile)
  const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
  const systemInstruction = `أنت صيدلي خبير في قراءة الخطوط الطبية اليدوية وفواتير الأدوية.
قم بتحليل الصورة ومطابقة الأدوية مع مخزون الصيدلية:
${JSON.stringify(catalog.slice(0, 100), null, 2)}`;

  const promptText = `اقرأ الروشتة/الفاتورة المرفقة واستخرج الأدوية، وأعد النتيجة بصيغة JSON حصراً:
{
  "documentType": "prescription",
  "patientOrPartyName": "اسم المريض أو العميل إن وجد",
  "doctorOrIssuer": "اسم الطبيب إن وجد",
  "extractedItems": [
    {
      "medicineNameOnImage": "الاسم كما كتبه الطبيب",
      "matchedTradeName": "الاسم المطابق في المخزون",
      "productId": "id الصنف إن تطابق",
      "dosageAndDirections": "الجرعة وطريقة الاستعمال",
      "quantity": 1,
      "unitPrice": 0,
      "total": 0
    }
  ],
  "pharmacistNotes": "ملاحظات وإرشادات صيدلانية",
  "rawExtractedText": "النص الكامل المقروء"
}`;

  const rawJson = await directGeminiApiCall(
    [
      {
        parts: [
          { text: promptText },
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
        ],
      },
    ],
    systemInstruction,
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned) as PrescriptionAnalysisResult;
  } catch {
    throw new Error('تعذر تحليل صورة الروشتة بواسطة الذكاء الاصطناعي.');
  }
}

/**
 * Call server endpoint to find available exact & therapeutic drug alternatives
 */
export async function suggestAlternativesWithGemini(
  drugName: string,
  scientificName: string | undefined,
  products: Product[],
  batches: Batch[]
): Promise<DrugAlternativesResult> {
  const catalog = prepareCatalogSnippet(products, batches);

  // 1. Try server endpoint
  try {
    const response = await fetch('/api/gemini/suggest-alternatives', {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({
        drugName,
        scientificName,
        productsCatalog: catalog,
        apiKey: getStoredApiKey() || undefined,
      }),
    });

    const resJson = await safeParseJsonResponse(response);
    if (resJson && resJson.success && resJson.data) {
      return resJson.data as DrugAlternativesResult;
    } else if (resJson && resJson.error) {
      throw new Error(resJson.error);
    }
  } catch {
    // Proceed to direct fallback
  }

  // 2. Direct Fallback
  const promptText = `ابحث عن بدائل دوائية للصنف "${drugName}" ${scientificName ? `(المادة الفعالة: ${scientificName})` : ''} من بين الأدوية المتوفرة في المخزون:
${JSON.stringify(catalog.slice(0, 100), null, 2)}

أعد النتيجة حصراً بصيغة JSON:
{
  "targetDrug": "${drugName}",
  "exactMatches": [],
  "therapeuticAlternatives": [],
  "counselingTips": "نصائح وإرشادات صيدلانية"
}`;

  const rawJson = await directGeminiApiCall(
    [{ parts: [{ text: promptText }] }],
    'أنت خبير في علم الأدوية والبدائل الدوائية.',
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned) as DrugAlternativesResult;
  } catch {
    throw new Error('تعذر إيجاد البدائل الدوائية.');
  }
}

/**
 * Chat with Pharmacy AI Assistant
 */
export async function chatWithPharmacyAI(
  message: string,
  pharmacyContext?: any
): Promise<string> {
  // 1. Try server endpoint
  try {
    const response = await fetch('/api/gemini/chat', {
      method: 'POST',
      headers: getApiHeaders(),
      body: JSON.stringify({
        message,
        pharmacyContext,
        apiKey: getStoredApiKey() || undefined,
      }),
    });

    const resJson = await safeParseJsonResponse(response);
    if (resJson && resJson.reply) {
      return resJson.reply;
    }
  } catch {
    // Proceed to direct fallback
  }

  // 2. Direct Fallback
  const systemInstruction = `أنت المساعد الصيدلي والمحاسبي الذكي لنظام PharmAccount.
تساعد في حساب الفواتير، الاستشارات الدوائية، وإدارة المخزون بلغة عربية مهنية وواضحة.`;

  return await directGeminiApiCall(
    [{ parts: [{ text: message }] }],
    systemInstruction,
    false
  );
}

/**
 * Parse natural language voice or text prompt to extract a new Product card
 */
export interface ExtractedNewProduct {
  tradeName: string;
  scientificName: string;
  manufacturer?: string;
  categoryName?: string;
  unit?: string;
  subUnit?: string;
  subUnitConversion?: number;
  costPrice?: number;
  salePrice?: number;
  reorderLevel?: number;
  commonNames?: string;
  barcode?: string;
  initialQuantity?: number;
  expiryMonths?: number;
  medicalInfo?: {
    indications?: string;
    dosage?: string;
    contraindications?: string;
    sideEffects?: string;
    interactions?: string;
    alternatives?: string;
    warnings?: string;
    patientInstructions?: string;
  };
  summary: string;
}

export async function extractProductFromPromptWithGemini(
  prompt: string,
  existingCategories: { id: string; name: string }[]
): Promise<ExtractedNewProduct> {
  const systemInstruction = `أنت خبير صيدلي ومسؤول تكويد وإدخال الأصناف الدوائية لنظام PharmAccount.
مهمتك استخراج بيانات الصنف الدوائي الجديد من كلام الصيدلي (صوت أو نص) بدقة وإكمال البيانات الصيدلانية الناقصة (كالاسم العلمي، الشركة، الوحدة، ودواعي الاستعمال المقترحة).
التصنيفات المتاحة في الصيدلية: ${JSON.stringify(existingCategories.map((c) => c.name))}`;

  const promptText = `حلل النص الصوتي/المكتوب التالي واستخرج بطاقة صنف دوائي كاملة:
"${prompt}"

أعد النتيجة بصيغة JSON حصراً بالشكل:
{
  "tradeName": "الاسم التجاري للدواء (مثال: بنادول إكسترا)",
  "scientificName": "الاسم العلمي والمادة الفعالة (مثال: Paracetamol 500mg + Caffeine 65mg)",
  "manufacturer": "الشركة المصنعة المقترحة أو المذكورة",
  "categoryName": "اسم التصنيف الأقرب من القائمة (مثال: مسكنات وأدوية الألم)",
  "unit": "الوحدة الأساسية (علبة Box، شريط Strip، زجاجة شراب، أمبول، مرهم)",
  "subUnit": "الوحدة الصغرى إن وجدت (شريط Strip)",
  "subUnitConversion": 2,
  "costPrice": 10,
  "salePrice": 15,
  "reorderLevel": 10,
  "commonNames": "الأسماء الشعبية الشائعة مفصولة بفواصل (مثال: احمر، بندول اسود)",
  "barcode": "رقم باركود عشوائي 13 رقم إن لم يذكر",
  "initialQuantity": 20,
  "expiryMonths": 24,
  "medicalInfo": {
    "indications": "دواعي الاستعمال الطبية المقترحة",
    "dosage": "الجرعة المقترحة",
    "contraindications": "موانع الاستعمال",
    "sideEffects": "الآثار الجانبية الشائعة",
    "interactions": "التداخلات الدوائية",
    "alternatives": "البدائل المقترحة",
    "warnings": "تحذيرات هامة",
    "patientInstructions": "إرشادات للمريض"
  },
  "summary": "ملخص واضح لبيانات الصنف المستخرجة بالعربية"
}`;

  const rawJson = await directGeminiApiCall(
    [{ parts: [{ text: promptText }] }],
    systemInstruction,
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned) as ExtractedNewProduct;
  } catch {
    throw new Error('تعذر تحويل رد الذكاء الاصطناعي إلى بطاقة صنف منتظمة.');
  }
}

/**
 * Generate in-depth clinical & pharmacological information for a drug to save into the Medical Reference
 */
export async function generateDrugMedicalInfoWithGemini(
  tradeName: string,
  scientificName: string,
  unit?: string
): Promise<{
  pharmacologicalAction: string;
  indications: string;
  dosage: string;
  contraindications: string;
  sideEffects: string;
  interactions: string;
  alternatives: string;
  warnings: string;
  patientInstructions: string;
  pregnancyLactationSafety: string;
}> {
  const systemInstruction = `أنت مرجع صيدلاني وسريري معتمد (Clinical Pharmacologist).
قم بتوليد معلومات طبية وسريرية موثوقة ومفصلة باللغة العربية للدواء المطلوب وفق أحدث المراجع الصيدلانية (BNF, FDA, DrugBank).`;

  const promptText = `اكتب دليلاً صيدلانياً شاملاً للدواء التالي:
- الاسم التجاري: ${tradeName}
- الاسم العلمي والمادة الفعالة: ${scientificName}
- الشكل الصيدلاني: ${unit || 'علبة'}

أعد النتيجة حصراً بصيغة JSON:
{
  "pharmacologicalAction": "التأثير الدوائي وآلية العمل (Mechanism of Action)",
  "indications": "دواعي الاستعمال الطبية المعتمدة",
  "dosage": "الجرعات المعتادة للبالغين والأطفال وطريقة التناول",
  "contraindications": "موانع الاستعمال المطلقة والنسبية",
  "sideEffects": "الآثار الجانبية الشائعة والنادرة",
  "interactions": "التداخلات مع الأدوية الأخرى والأغذية",
  "alternatives": "البدائل المتطابقة والبدائل العلاجية المتوفرة",
  "warnings": "التحذيرات والاحتياطات الخاصة لمرضى الكبد والكلى والضغط والسكري",
  "patientInstructions": "نصائح وإرشادات هامة يجب إخبار المريض بها عند صرف الدواء",
  "pregnancyLactationSafety": "مدى الأمان للحوامل والمرضعات والتصنيف الدوائي"
}`;

  const rawJson = await directGeminiApiCall(
    [{ parts: [{ text: promptText }] }],
    systemInstruction,
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned);
  } catch {
    throw new Error('تعذر توليد الدليل الطبي للدواء بواسطة الذكاء الاصطناعي.');
  }
}

/**
 * Interface for AI Generated Pharmacy Reports
 */
export interface PharmacyReportAIResult {
  title: string;
  reportType: 'sales' | 'inventory' | 'purchases' | 'financial' | 'expiry' | 'general';
  periodSummary: string;
  keyInsights: string[];
  metrics: {
    label: string;
    value: string | number;
    trend?: 'up' | 'down' | 'stable';
    note?: string;
  }[];
  tableData?: {
    headers: string[];
    rows: (string | number)[][];
  };
  recommendations: string[];
  executiveSummary: string;
}

/**
 * Generate intelligent pharmacy, accounting, sales or inventory reports from natural language prompts
 */
export async function generatePharmacyReportWithGemini(
  prompt: string,
  contextData: {
    productsCount: number;
    totalStockUnits: number;
    lowStockCount: number;
    expiringSoonCount: number;
    expiredCount: number;
    salesCount: number;
    totalSalesAmount: number;
    purchasesCount: number;
    totalPurchasesAmount: number;
    customersCount: number;
    suppliersCount: number;
    recentSalesSample?: any[];
    recentPurchasesSample?: any[];
    topProductsSample?: any[];
  }
): Promise<PharmacyReportAIResult> {
  const systemInstruction = `أنت مستشار مالي وإداري خبير في إدارة الصيدليات والتحليل المحاسبي (Pharmacy BI & Financial Analyst).
تستخدم بيانات الصيدلية الحقيقية لإنشاء تقارير إدارية وتحليلية دقيقة ومبوبة مع توصيات استراتيجية قابلة للتطبيق باللغة العربية.`;

  const promptText = `قم بإعداد تقرير ذكي بناءً على الطلب التالي:
"${prompt}"

بيانات الصيدلية الحالية:
${JSON.stringify(contextData, null, 2)}

أعد النتيجة حصراً بصيغة JSON وفق الهيكل التالي:
{
  "title": "عنوان التقرير التحليلي الواضح",
  "reportType": "sales | inventory | purchases | financial | expiry | general",
  "periodSummary": "ملخص الفترة أو النطاق الزمني",
  "executiveSummary": "فقرة موجزة توضح أهم خلاصة التقرير",
  "keyInsights": [
    "ملاحظة تحليلية 1 مع الأرقام",
    "ملاحظة تحليلية 2"
  ],
  "metrics": [
    {
      "label": "إجمالي المبيعات / رصيد المخزون / إلخ",
      "value": "15,450 ر.س",
      "trend": "up | down | stable",
      "note": "مقارنة بالمتوسط أو حد الأمان"
    }
  ],
  "tableData": {
    "headers": ["البيان", "الكمية / القيمة", "الحالة / التقييم", "التوصية"],
    "rows": [
      ["أدوية المضادات الحيوية", "450 عبوة", "مخزون صحي", "استمرار التوريد الطبيعي"],
      ["أدوية قريبة الانتهاء", "12 صنف", "تتطلب إجراء سريع", "عروض أو إرجاع للمورد"]
    ]
  },
  "recommendations": [
    "توصية عملية 1 موجهة لإدارة الصيدلية أو المحاسب",
    "توصية عملية 2"
  ]
}`;

  const rawJson = await directGeminiApiCall(
    [{ parts: [{ text: promptText }] }],
    systemInstruction,
    true
  );

  try {
    const cleaned = rawJson.replace(/```json\n?|```/g, '').trim();
    return JSON.parse(cleaned) as PharmacyReportAIResult;
  } catch {
    throw new Error('تعذر توليد التقرير التحليلي عبر الذكاء الاصطناعي.');
  }
}

/**
 * Check if Gemini is active
 */
export async function checkGeminiStatus(): Promise<{ active: boolean; hasServerKey?: boolean; features: string[] }> {
  try {
    const response = await fetch('/api/gemini/status', {
      headers: getApiHeaders(),
    });
    if (!response.ok) {
      const storedKey = getStoredApiKey();
      return { active: Boolean(storedKey), features: [] };
    }
    const data = await response.json();
    const storedKey = getStoredApiKey();
    return {
      active: data.active || Boolean(storedKey),
      hasServerKey: data.hasServerKey,
      features: data.features || [],
    };
  } catch {
    const storedKey = getStoredApiKey();
    return { active: Boolean(storedKey), features: [] };
  }
}
