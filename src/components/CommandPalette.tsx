import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Mic,
  MicOff,
  X,
  ArrowRight,
  ShoppingCart,
  Package,
  FileText,
  BookOpen,
  BarChart3,
  Boxes,
  Users,
  ShieldCheck,
  CreditCard,
  PlusCircle,
  Sparkles,
  Command as CommandIcon,
  CornerDownLeft,
  Tag,
  AlertCircle
} from 'lucide-react';
import { Product, Batch, Account } from '../types';
import { searchProductsSmart, normalizeArabic, calculateTextScore } from '../utils/searchEngine';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: any) => void;
  products: Product[];
  batches: Batch[];
  accounts: Account[];
  onQuickAddToSale?: (product: Product) => void;
}

interface NavCommand {
  id: string;
  title: string;
  category: string;
  shortcut?: string;
  icon: React.ComponentType<{ className?: string }>;
  tab: string;
  keywords: string;
  description: string;
}

const SYSTEM_COMMANDS: NavCommand[] = [
  {
    id: 'cmd-pos',
    title: 'نقطة البيع السريعة (POS)',
    category: 'المبيعات',
    shortcut: 'F1',
    icon: ShoppingCart,
    tab: 'sales',
    keywords: 'فاتورة سريعة بيع كاش زبون عميل نقدي نقاط البيع سريع صرف صيدلية',
    description: 'فتح شاشة المبيعات الفورية والسريعة للمرضى والعملاء',
  },
  {
    id: 'cmd-sales-std',
    title: 'فاتورة مبيعات عادية (آجل / نقد)',
    category: 'المبيعات',
    shortcut: 'F2',
    icon: FileText,
    tab: 'sales',
    keywords: 'فاتورة مبيعات اجل نقدي عميل رسمي قيد محاسبي ضريبة',
    description: 'إنشاء فاتورة مبيعات تفصيلية لعميل نقدي أو آجل مع قيد محاسبي كامل',
  },
  {
    id: 'cmd-purchases',
    title: 'فاتورة مشتريات وتوريد مخزني',
    category: 'المشتريات',
    shortcut: 'F3',
    icon: Package,
    tab: 'purchases',
    keywords: 'شراء مشتريات مورد توريد ادوية طلبيات مستودع بضاعة',
    description: 'تسجيل فاتورة شراء واستلام شحنات أدوية وتحديث المخزون والتشغيلات',
  },
  {
    id: 'cmd-products',
    title: 'إدارة وتكويد الأصناف الدوائية',
    category: 'المخزون',
    shortcut: 'F4',
    icon: Boxes,
    tab: 'products',
    keywords: 'ادوية اصناف منتجات باركود اسعار صلاحية تشغيلات رفوف اسماء شائعة',
    description: 'دليل الأدوية الكامل والتحكم بالأسعار والأسماء الشائعة والجرعات',
  },
  {
    id: 'cmd-inventory',
    title: 'المخازن والأرفف ومراقبة الصلاحيات',
    category: 'المخزون',
    shortcut: 'F5',
    icon: Boxes,
    tab: 'inventory',
    keywords: 'مستودع رف صلاحية منتهي قريب الانتهاء جرد مخزني',
    description: 'متابعة كميات المخازن والأرفف وتنبيهات الأدوية الوشيكة الانتهاء',
  },
  {
    id: 'cmd-vouchers',
    title: 'سندات القبض والصرف المالي',
    category: 'المالية',
    shortcut: 'F6',
    icon: CreditCard,
    tab: 'vouchers',
    keywords: 'سند قبض سند صرف فلوس سداد دفع نقدية خزينة بنك',
    description: 'تسجيل المقبوضات والمدفوعات النقدية والبنكية مع القيود المزدوجة',
  },
  {
    id: 'cmd-accounts',
    title: 'شجرة الحسابات الهرمية والقيود',
    category: 'المحاسبة',
    shortcut: 'F7',
    icon: BookOpen,
    tab: 'accounts',
    keywords: 'شجرة الحسابات دليل محاسبي اصول خصوم حقوق ملكية قيود يومية تحليلية',
    description: 'عرض ومراجعة شجرة الحسابات الرباعية والقيود المحاسبية الآلية',
  },
  {
    id: 'cmd-reports',
    title: 'التقارير المالية والأرباح والميزانية',
    category: 'التقارير',
    shortcut: 'F8',
    icon: BarChart3,
    tab: 'reports',
    keywords: 'تقرير ارباح ميزانية عمومية قائمة دخل ميزان مراجعة كشف حساب حركة صنف',
    description: 'قوائم الدخل والأرباح والميزانية العمومية والتحليلات البيانية',
  },
  {
    id: 'cmd-parties',
    title: 'العملاء والموردين',
    category: 'العلاقات',
    shortcut: 'F9',
    icon: Users,
    tab: 'parties',
    keywords: 'عميل مورد زبون شركة ادوية كشف حساب مديونية سقف ائتمان',
    description: 'إدارة حسابات العملاء والموردين وأرصدتهم وحدودهم الائتمانية',
  },
  {
    id: 'cmd-audit',
    title: 'سجل الرقابة والأمان (Audit Log)',
    category: 'الأمان',
    icon: ShieldCheck,
    tab: 'audit',
    keywords: 'سجل العمليات رقابة حركات تتبع مستخدمين امان تدقيق',
    description: 'سجل العمليات المحاسبية والمخزنية ومتابعة المستخدمين',
  },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onNavigate,
  products,
  batches,
  accounts,
  onQuickAddToSale,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // التعرف الصوتي
  const { isListening, transcript, isSupported, error: speechError, startListening, stopListening } =
    useSpeechRecognition((voiceText) => {
      setQuery(voiceText);
    });

  // تحديث نص البحث عندما يتغير النص الصوتي المنطوق
  useEffect(() => {
    if (transcript) {
      setQuery(transcript);
    }
  }, [transcript]);

  // التركيز التلقائي عند الفتح
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      if (isListening) {
        stopListening();
      }
    }
  }, [isOpen]);

  // حساب مخزون الأصناف الإجمالي
  const stockMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of batches) {
      map.set(b.productId, (map.get(b.productId) || 0) + b.quantity);
    }
    return map;
  }, [batches]);

  // فلترة الأوامر والنظام بواسطة محرك الدرجات الذكي
  const filteredCommands = useMemo(() => {
    if (!query.trim()) {
      return SYSTEM_COMMANDS.slice(0, 5);
    }
    return SYSTEM_COMMANDS.map((cmd) => {
      const score = Math.max(
        calculateTextScore(query, cmd.title, cmd.keywords).score,
        calculateTextScore(query, cmd.category).score
      );
      return { cmd, score };
    })
      .filter((item) => item.score > 25)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.cmd);
  }, [query]);

  // فلترة الأصناف بواسطة محرك البحث والتصفية الهجين
  const filteredProducts = useMemo(() => {
    return searchProductsSmart(products, query).slice(0, 6);
  }, [products, query]);

  // فلترة الحسابات المحاسبية
  const filteredAccounts = useMemo(() => {
    if (!query.trim() || query.length < 2) return [];
    return accounts
      .map((acc) => {
        const titleScore = calculateTextScore(query, acc.name).score;
        const codeScore = acc.code.includes(query) ? 90 : 0;
        return { acc, score: Math.max(titleScore, codeScore) };
      })
      .filter((item) => item.score > 40)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((item) => item.acc);
  }, [accounts, query]);

  // دمج كافة العناصر التفاعلية في قائمة واحدة للتنقل بالأسهم
  const totalItemsCount = filteredProducts.length + filteredCommands.length + filteredAccounts.length;

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // التعامل مع أزرار لوحة المفاتيح
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (totalItemsCount > 0 ? (prev + 1) % totalItemsCount : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (totalItemsCount > 0 ? (prev - 1 + totalItemsCount) % totalItemsCount : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      executeSelectedItem();
    }
  };

  const executeSelectedItem = () => {
    let currentIdx = 0;

    // 1. تحقق من الأصناف
    for (const pItem of filteredProducts) {
      if (currentIdx === selectedIndex) {
        if (onQuickAddToSale) {
          onQuickAddToSale(pItem.product);
        }
        onNavigate('sales');
        onClose();
        return;
      }
      currentIdx++;
    }

    // 2. تحقق من أوامر النظام
    for (const cmd of filteredCommands) {
      if (currentIdx === selectedIndex) {
        onNavigate(cmd.tab);
        onClose();
        return;
      }
      currentIdx++;
    }

    // 3. تحقق من الحسابات
    for (const acc of filteredAccounts) {
      if (currentIdx === selectedIndex) {
        onNavigate('accounts');
        onClose();
        return;
      }
      currentIdx++;
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] transition-all transform animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* شريط الإدخال والبحث الصوتي والكتابي */}
        <div className="relative p-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
          <div className="text-emerald-600">
            <Search className="w-5 h-5" />
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='ابحث عن دواء (مثل: "ابوقرن"، "بنادول")، أو أمر نظامي (مثل: "فاتورة سريعة")...'
            className="flex-1 bg-transparent border-none text-slate-800 placeholder-slate-400 text-base sm:text-lg focus:outline-none focus:ring-0"
            dir="rtl"
          />

          {/* زر التصفية/المسح */}
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200/50 transition-colors"
              title="مسح البحث"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* زر الميكروفون للبحث الصوتي */}
          <button
            onClick={() => {
              if (isListening) {
                stopListening();
              } else {
                startListening('ar-SA');
              }
            }}
            className={`p-2.5 rounded-xl flex items-center gap-1.5 transition-all ${
              isListening
                ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30 animate-pulse'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
            }`}
            title={isListening ? 'جارٍ الاستماع باللغة العربية... اضغط للإيقاف' : 'البحث بالصوت المباشر (تحدث باسم الدواء)'}
          >
            {isListening ? (
              <>
                <Mic className="w-4 h-4 animate-bounce" />
                <span className="text-xs font-bold hidden sm:inline">جارٍ الاستماع...</span>
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" />
                <span className="text-xs font-medium hidden sm:inline">بحث صوتي</span>
              </>
            )}
          </button>

          {/* زر الإغلاق */}
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-200/60 transition-colors"
          >
            <span className="text-xs bg-slate-200 px-2 py-0.5 rounded font-mono">ESC</span>
          </button>
        </div>

        {/* تنبيه صوتي أو حالة الدعم */}
        {isListening && (
          <div className="bg-rose-50 border-b border-rose-100 px-4 py-2 flex items-center justify-between text-xs text-rose-700">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
              تحدث الآن باللغة العربية (مثال: "ابوقرن" أو "فاتورة مشتريات" أو "بنادول الاحمر")
            </span>
            <button onClick={stopListening} className="underline font-bold">
              إنهاء التسجيل
            </button>
          </div>
        )}

        {speechError && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 flex items-center gap-2 text-xs text-amber-800">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{speechError}</span>
          </div>
        )}

        {/* قائمة النتائج والتنبؤات */}
        <div className="overflow-y-auto flex-1 p-3 space-y-4 max-h-[60vh] divide-y divide-slate-100">
          {/* قسم الأدوية والأصناف */}
          {filteredProducts.length > 0 && (
            <div className="space-y-1">
              <div className="px-3 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                  <Package className="w-3.5 h-3.5" />
                  الأدوية والأصناف المتطابقة ({filteredProducts.length})
                </span>
                {query && <span className="text-[11px] text-slate-400 font-normal">مرتبة حسب قوة التطابق التنبؤي</span>}
              </div>

              <div className="space-y-1">
                {filteredProducts.map((item, idx) => {
                  const itemIndex = idx;
                  const isSelected = selectedIndex === itemIndex;
                  const stock = stockMap.get(item.product.id) || 0;

                  return (
                    <div
                      key={item.product.id}
                      onClick={() => {
                        if (onQuickAddToSale) {
                          onQuickAddToSale(item.product);
                        }
                        onNavigate('sales');
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={`p-3 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-emerald-50/90 border border-emerald-300 shadow-sm text-emerald-950'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-emerald-600 text-white' : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          <Package className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 text-sm truncate">
                              {item.product.tradeName}
                            </span>
                            {/* درجة التطابق التنبؤية */}
                            {query && item.score > 0 && (
                              <span
                                className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                  item.score >= 90
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : item.score >= 70
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                تطابق {item.score}%
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-slate-500 truncate flex items-center gap-2 mt-0.5">
                            <span>{item.product.scientificName}</span>
                            {item.product.commonNames && (
                              <span className="text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded text-[11px] font-medium truncate">
                                شايع: {item.product.commonNames}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 mr-2 text-left">
                        <div className="text-right">
                          <div className="text-sm font-black text-slate-900">
                            {item.product.salePrice.toFixed(2)} ر.س
                          </div>
                          <div className="text-[11px] text-slate-500">
                            المخزون: <span className={stock > 0 ? 'font-bold text-emerald-600' : 'font-bold text-rose-600'}>{stock}</span> {item.product.unit}
                          </div>
                        </div>
                        {isSelected && (
                          <div className="hidden sm:flex items-center gap-1 text-xs text-emerald-700 font-bold bg-white px-2 py-1 rounded-lg border border-emerald-200">
                            <span>إدراج للفاتورة</span>
                            <CornerDownLeft className="w-3 h-3" />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* قسم الأوامر والتنقل السريع */}
          {filteredCommands.length > 0 && (
            <div className="pt-3 space-y-1">
              <div className="px-3 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 text-blue-700">
                <CommandIcon className="w-3.5 h-3.5" />
                أوامر النظام وشاشات العمليات ({filteredCommands.length})
              </div>

              <div className="space-y-1">
                {filteredCommands.map((cmd, idx) => {
                  const itemIndex = filteredProducts.length + idx;
                  const isSelected = selectedIndex === itemIndex;
                  const Icon = cmd.icon;

                  return (
                    <div
                      key={cmd.id}
                      onClick={() => {
                        onNavigate(cmd.tab);
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={`p-3 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-blue-50 border border-blue-200 text-blue-950 shadow-sm'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800 text-sm">{cmd.title}</div>
                          <div className="text-xs text-slate-500 truncate">{cmd.description}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 mr-2">
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                          {cmd.category}
                        </span>
                        {cmd.shortcut && (
                          <span className="text-xs bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono">
                            {cmd.shortcut}
                          </span>
                        )}
                        {isSelected && <CornerDownLeft className="w-3.5 h-3.5 text-blue-700" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* قسم شجرة الحسابات إذا كانت هناك مطابقة */}
          {filteredAccounts.length > 0 && (
            <div className="pt-3 space-y-1">
              <div className="px-3 py-1 text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 text-indigo-700">
                <BookOpen className="w-3.5 h-3.5" />
                شجرة الحسابات المالية ({filteredAccounts.length})
              </div>

              <div className="space-y-1">
                {filteredAccounts.map((acc, idx) => {
                  const itemIndex = filteredProducts.length + filteredCommands.length + idx;
                  const isSelected = selectedIndex === itemIndex;

                  return (
                    <div
                      key={acc.id}
                      onClick={() => {
                        onNavigate('accounts');
                        onClose();
                      }}
                      onMouseEnter={() => setSelectedIndex(itemIndex)}
                      className={`p-3 rounded-xl cursor-pointer flex items-center justify-between transition-all ${
                        isSelected
                          ? 'bg-indigo-50 border border-indigo-200 text-indigo-950 shadow-sm'
                          : 'hover:bg-slate-50 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-mono text-xs font-bold">
                          {acc.level}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-slate-800">{acc.name}</div>
                          <div className="text-xs font-mono text-slate-500">رقم الحساب: {acc.code}</div>
                        </div>
                      </div>

                      <div className="text-left text-xs font-bold text-slate-700">
                        {acc.currentBalance.toLocaleString()} ر.س
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* حالة عدم وجود نتائج */}
          {totalItemsCount === 0 && query.trim() !== '' && (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Package className="w-12 h-12 mx-auto stroke-1 text-slate-300" />
              <div className="text-base font-bold text-slate-700">لم يتم العثور على أي نتائج تطابق "{query}"</div>
              <div className="text-xs text-slate-400 max-w-sm mx-auto">
                جرب البحث بالاسم العلمي، الباركود، أو التحدث بالصوت باسم الدواء أو الاسم الشائع مثل (ابوقرن، بنادول الاحمر).
              </div>
            </div>
          )}
        </div>

        {/* الشريط السفلي للإرشادات واختصارات لوحة المفاتيح */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded shadow-xs text-[10px] font-mono font-bold">
                ↑
              </kbd>
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded shadow-xs text-[10px] font-mono font-bold">
                ↓
              </kbd>
              <span>للتنقل</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-white border border-slate-300 rounded shadow-xs text-[10px] font-mono font-bold">
                Enter
              </kbd>
              <span>للاختيار والتنفيذ</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
              <Sparkles className="w-3.5 h-3.5" />
              محرك تطبيع لغوي عربي + تعرف صوتي هجين
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
