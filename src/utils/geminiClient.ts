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
 * Validate an API key against the server / Google Gemini
 */
export async function validateApiKeyWithGemini(key: string): Promise<{ success: boolean; message: string; reply?: string }> {
  try {
    const response = await fetch('/api/gemini/validate-key', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': key.trim(),
      },
      body: JSON.stringify({ apiKey: key.trim() }),
    });

    const resJson = await response.json();
    if (!response.ok || !resJson.success) {
      return {
        success: false,
        message: resJson.error || 'المفتاح غير صالح أو حدث خطأ أثناء الاتصال.',
      };
    }

    return {
      success: true,
      message: resJson.message || 'تم التحقق بنجاح من المفتاح والاتصال!',
      reply: resJson.reply,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'تعذر الاتصال بخادم الذكاء الاصطناعي للتحقق.',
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

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `خطأ من الخادم (${response.status})`);
  }

  const resJson = await response.json();
  if (!resJson.success || !resJson.data) {
    throw new Error(resJson.error || 'فشلت معالجة الطلب عبر الذكاء الاصطناعي');
  }

  return resJson.data as ParsedOrderResult;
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

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `خطأ أثناء قراءة الروشتة (${response.status})`);
  }

  const resJson = await response.json();
  if (!resJson.success || !resJson.data) {
    throw new Error(resJson.error || 'فشلت قراءة الصورة عبر الذكاء الاصطناعي');
  }

  return resJson.data as PrescriptionAnalysisResult;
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

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `خطأ أثناء اقتراح البدائل (${response.status})`);
  }

  const resJson = await response.json();
  if (!resJson.success || !resJson.data) {
    throw new Error(resJson.error || 'فشل اقتراح البدائل');
  }

  return resJson.data as DrugAlternativesResult;
}

/**
 * Chat with Pharmacy AI Assistant
 */
export async function chatWithPharmacyAI(
  message: string,
  pharmacyContext?: any
): Promise<string> {
  const response = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: getApiHeaders(),
    body: JSON.stringify({
      message,
      pharmacyContext,
      apiKey: getStoredApiKey() || undefined,
    }),
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.error || `خطأ في المساعد الذكي (${response.status})`);
  }

  const resJson = await response.json();
  return resJson.reply || 'تمت معالجة الطلب.';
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
