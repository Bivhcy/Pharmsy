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
 * Build headers including user's stored Gemini API Key if available
 */
function getApiHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const key = getStoredApiKey();
  if (key) {
    headers['x-gemini-api-key'] = key;
  }
  return headers;
}

/**
 * Validate an API key against the server or directly via Google Gemini REST API
 */
export async function validateApiKeyWithGemini(key: string): Promise<{ success: boolean; message: string; reply?: string }> {
  const cleanKey = key.trim();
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
      },
      body: JSON.stringify({ apiKey: cleanKey }),
    });

    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const resJson = await response.json();
      if (response.ok && resJson.success) {
        return {
          success: true,
          message: resJson.message || 'تم التحقق بنجاح من المفتاح والاتصال!',
          reply: resJson.reply,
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
    const directUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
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
      const errDetail = directData?.error?.message || 'المفتاح غير صالح أو الحساب لا يملك صلاحية الوصول.';
      return {
        success: false,
        message: `خطأ في مصادقة المفتاح: ${errDetail}`,
      };
    }

    const candidateText = directData?.candidates?.[0]?.content?.parts?.[0]?.text || 'الاتصال بالذكاء الاصطناعي نشط ومستقر.';
    return {
      success: true,
      message: 'تم التحقق بنجاح من صحة المفتاح واتصال Google Gemini على هاتفك وجهازك!',
      reply: candidateText.slice(0, 100),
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

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`;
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

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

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
