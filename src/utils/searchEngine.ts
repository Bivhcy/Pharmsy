import { Product } from '../types';

/**
 * 1. معالج تنقية وتطبيع النصوص العربية (Arabic Text Normalizer)
 * يقوم بإزالة حركات التشكيل، وتوحيد الهمزات والتاء المربوطة والألف المقصورة،
 * وحذف الرموز الخاصة لضمان تطابق عالي الدقة بين البحث الصوتي والكتابي.
 */
export function normalizeArabic(text: string | null | undefined): string {
  if (!text) return '';
  return text
    .toString()
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // 1. إزالة حركات التشكيل والتنوين
    .replace(/[أإآٱ]/g, 'ا')               // 2. توحيد جميع الهمزات إلى ألف مجردة
    .replace(/ة/g, 'ه')                    // 3. توحيد التاء المربوطة والهاء
    .replace(/ى/g, 'ي')                    // 4. توحيد الألف المقصورة والياء
    .replace(/[^\u0600-\u06FFa-zA-Z0-9\s]/g, ' ') // 5. إزالة الرموز الخاصة وعلامات الترقيم
    .replace(/\s+/g, ' ');                 // 6. دمج المسافات الزائدة والمتكررة
}

export interface SearchScoreResult {
  score: number;
  matchType: 'exact' | 'prefix' | 'contains' | 'multi_word' | 'common_name' | 'secondary' | 'none';
  matchedField?: string;
  matchedValue?: string;
}

/**
 * 2. محرك التنبؤ وحساب درجات التطابق (Predictive Scoring Engine)
 * الرتب والأوزان:
 * - تطابق تام (Exact Match) = 100
 * - بداية الكلمة (Prefix Match) = 85
 * - تضمن في الكلمة (Contains Substring) = 70
 * - متعدد الكلمات (Multi-word Match) = 60
 * - تطابق في الأسماء الشائعة أو الحقول الفرعية = 45 - 95 حسب نوع التطابق
 */
export function calculateTextScore(query: string, target: string, secondaryTarget?: string): SearchScoreResult {
  const normQuery = normalizeArabic(query);
  const normTarget = normalizeArabic(target);
  const normSec = secondaryTarget ? normalizeArabic(secondaryTarget) : '';

  if (!normQuery) return { score: 0, matchType: 'none' };

  // 1. تطابق تام مع الاسم الرئيسي
  if (normTarget === normQuery) {
    return { score: 100, matchType: 'exact' };
  }

  // 2. بداية الاسم الرئيسي
  if (normTarget.startsWith(normQuery)) {
    return { score: 85, matchType: 'prefix' };
  }

  // 3. تطابق مع الأسماء الشائعة (Common Names) مفصولة بفواصل
  if (normSec) {
    const commonList = normSec.split(/[،,]/).map((s) => s.trim()).filter(Boolean);
    for (const cn of commonList) {
      if (cn === normQuery) {
        return { score: 95, matchType: 'common_name', matchedValue: cn };
      }
      if (cn.startsWith(normQuery)) {
        return { score: 82, matchType: 'common_name', matchedValue: cn };
      }
      if (cn.includes(normQuery)) {
        return { score: 68, matchType: 'common_name', matchedValue: cn };
      }
    }
  }

  // 4. تضمن داخل الاسم الرئيسي
  if (normTarget.includes(normQuery)) {
    return { score: 70, matchType: 'contains' };
  }

  // 5. تطابق الكلمات المتعددة (جميع كلمات البحث موجودة في الاسم)
  const queryWords = normQuery.split(' ').filter((w) => w.length > 0);
  if (queryWords.length > 1) {
    const allWordsInTarget = queryWords.every((w) => normTarget.includes(w));
    if (allWordsInTarget) {
      return { score: 60, matchType: 'multi_word' };
    }
    if (normSec) {
      const allWordsInSec = queryWords.every((w) => normSec.includes(w) || normTarget.includes(w));
      if (allWordsInSec) {
        return { score: 55, matchType: 'multi_word' };
      }
    }
  }

  // 6. تطابق جزئي داخل الحقل الثانوي
  if (normSec && normSec.includes(normQuery)) {
    return { score: 50, matchType: 'secondary' };
  }

  return { score: 0, matchType: 'none' };
}

export interface ScoredProduct {
  product: Product;
  score: number;
  matchType: string;
  matchReason?: string;
}

/**
 * دالة البحث والتصفية الهجينة في الأصناف الدوائية
 * تفحص: الاسم التجاري، الأسماء الشائعة المتداولة، الاسم العلمي، والباركود
 */
export function searchProductsSmart(products: Product[], rawQuery: string): ScoredProduct[] {
  const query = rawQuery.trim();
  if (!query) {
    return products.map((p) => ({
      product: p,
      score: 0,
      matchType: 'none',
    }));
  }

  const normQ = normalizeArabic(query);
  const cleanQDigits = query.replace(/\D/g, '');

  const scoredList: ScoredProduct[] = [];

  for (const product of products) {
    let highestScore = 0;
    let bestType: any = 'none';
    let reason = '';

    // 1. فحص الباركود (إذا كان الإدخال رقمي أو ماسح ضوئي)
    if (cleanQDigits.length >= 3 && product.barcode.includes(cleanQDigits)) {
      highestScore = product.barcode === cleanQDigits ? 100 : 85;
      bestType = 'exact';
      reason = 'مطابقة الباركود';
    }

    // 2. فحص الاسم التجاري والأسماء الشائعة
    const nameScore = calculateTextScore(query, product.tradeName, product.commonNames);
    if (nameScore.score > highestScore) {
      highestScore = nameScore.score;
      bestType = nameScore.matchType;
      if (nameScore.matchType === 'common_name') {
        reason = `تطابق بالاسم الشائع: "${nameScore.matchedValue || product.commonNames}"`;
      } else if (nameScore.matchType === 'exact') {
        reason = 'تطابق تام بالاسم التجاري';
      } else if (nameScore.matchType === 'prefix') {
        reason = 'بداية الاسم التجاري';
      } else {
        reason = 'تطابق في الاسم';
      }
    }

    // 3. فحص الاسم العلمي
    const scientificScore = calculateTextScore(query, product.scientificName);
    if (scientificScore.score > highestScore) {
      highestScore = Math.max(55, scientificScore.score - 10);
      bestType = 'secondary';
      reason = 'مطابقة الاسم العلمي';
    }

    // 4. فحص تطابق الكلمات داخل الأسماء الشائعة إذا وجدت
    if (product.commonNames && highestScore < 60) {
      const normCommon = normalizeArabic(product.commonNames);
      if (normCommon.includes(normQ)) {
        highestScore = 65;
        bestType = 'common_name';
        reason = `تطابق بالاسم الشائع: "${product.commonNames}"`;
      }
    }

    if (highestScore > 0) {
      scoredList.push({
        product,
        score: highestScore,
        matchType: bestType,
        matchReason: reason,
      });
    }
  }

  // الترتيب التنازلي حسب أعلى درجة تطابق
  scoredList.sort((a, b) => b.score - a.score);

  return scoredList;
}
