import {
  Account,
  Category,
  Warehouse,
  Shelf,
  Product,
  Batch,
  Supplier,
  Customer,
  PurchaseInvoice,
  SalesInvoice,
  JournalEntry,
  ReceiptVoucher,
  PaymentVoucher,
  Voucher,
  StockTransfer,
  User,
  SystemNotification,
} from '../types';

const DB_KEY_PREFIX = 'pharmaccount_';

export interface DatabaseSnapshot {
  version: number;
  exportedAt: string;
  accounts: Account[];
  categories: Category[];
  warehouses: Warehouse[];
  shelves: Shelf[];
  products: Product[];
  batches: Batch[];
  suppliers: Supplier[];
  customers: Customer[];
  purchaseInvoices: PurchaseInvoice[];
  salesInvoices: SalesInvoice[];
  journalEntries: JournalEntry[];
  receiptVouchers: ReceiptVoucher[];
  paymentVouchers: PaymentVoucher[];
  stockTransfers: StockTransfer[];
  users: User[];
  vouchers: Voucher[];
}

// ----------------------------------------------------
// Initial Seed Data
// ----------------------------------------------------

export const initialUsers: User[] = [
  {
    id: 'user-admin',
    name: 'د. أحمد المنصوري',
    username: 'admin',
    pin: '1234',
    role: 'admin',
    phone: '0501234567',
    active: true,
    createdAt: '2026-01-01',
    permissions: {
      canManageUsers: true,
      canViewAccounts: true,
      canManageAccounts: true,
      canManageProducts: true,
      canManageStock: true,
      canCreateSales: true,
      canCreatePurchases: true,
      canCreateVouchers: true,
      canViewReports: true,
      canManageMedicalInfo: true,
    },
  },
  {
    id: 'user-pharmacist',
    name: 'د. سارة الهاشمي',
    username: 'pharmacist',
    pin: '2222',
    role: 'pharmacist',
    phone: '0509876543',
    active: true,
    createdAt: '2026-01-05',
    permissions: {
      canManageUsers: false,
      canViewAccounts: false,
      canManageAccounts: false,
      canManageProducts: true,
      canManageStock: true,
      canCreateSales: true,
      canCreatePurchases: true,
      canCreateVouchers: false,
      canViewReports: true,
      canManageMedicalInfo: true,
    },
  },
  {
    id: 'user-accountant',
    name: 'عمر خالد المحاسب',
    username: 'accountant',
    pin: '3333',
    role: 'accountant',
    phone: '0551122334',
    active: true,
    createdAt: '2026-01-10',
    permissions: {
      canManageUsers: false,
      canViewAccounts: true,
      canManageAccounts: true,
      canManageProducts: false,
      canManageStock: false,
      canCreateSales: false,
      canCreatePurchases: true,
      canCreateVouchers: true,
      canViewReports: true,
      canManageMedicalInfo: false,
    },
  },
  {
    id: 'user-cashier',
    name: 'زياد صالح (كاشير)',
    username: 'cashier',
    pin: '4444',
    role: 'cashier',
    phone: '0569988776',
    active: true,
    createdAt: '2026-02-01',
    permissions: {
      canManageUsers: false,
      canViewAccounts: false,
      canManageAccounts: false,
      canManageProducts: false,
      canManageStock: false,
      canCreateSales: true,
      canCreatePurchases: false,
      canCreateVouchers: false,
      canViewReports: false,
      canManageMedicalInfo: true,
    },
  },
];

export const initialAccounts: Account[] = [
  // 1: الأصول (مستوى 1 رئيسي)
  { id: 'acc-1', code: '1', name: 'الأصول', level: 1, type: 'asset', nature: 'debit', parentId: null, isHeader: true, balance: 285400 },
  
  // 11: أصول غير متداولة (مستوى 2 رئيسي)
  { id: 'acc-11', code: '11', name: 'أصول غير متداولة', level: 2, type: 'asset', nature: 'debit', parentId: 'acc-1', isHeader: true, balance: 95000 },
  { id: 'acc-111', code: '111', name: 'الأصول الثابتة', level: 3, type: 'asset', nature: 'debit', parentId: 'acc-11', isHeader: true, balance: 95000 },
  { id: 'acc-1110001', code: '1110001', name: 'أثاث وديكورات ورفوف الصيدلية', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-111', isHeader: false, balance: 45000 },
  { id: 'acc-1110002', code: '1110002', name: 'أجهزة تبريد وثلاجات الأدوية الطبية', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-111', isHeader: false, balance: 32000 },
  { id: 'acc-1110003', code: '1110003', name: 'أجهزة الكمبيوتر والباركود ونقاط البيع', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-111', isHeader: false, balance: 18000 },

  // 12: أصول متداولة (مستوى 2 رئيسي)
  { id: 'acc-12', code: '12', name: 'أصول متداولة', level: 2, type: 'asset', nature: 'debit', parentId: 'acc-1', isHeader: true, balance: 190400 },
  
  // 121: العملاء والتجار (مستوى 3 رئيسي - كما طلب المستخدم حرفياً)
  { id: 'acc-121', code: '121', name: 'العملاء والتجار', level: 3, type: 'asset', nature: 'debit', parentId: 'acc-12', isHeader: true, balance: 34500 },
  { id: 'acc-1210000', code: '1210000', name: 'حساب مبيعات العميل النقدي', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-121', isHeader: false, balance: 0 },
  { id: 'acc-1210001', code: '1210001', name: 'شركة التجار المتحدين', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-121', isHeader: false, balance: 14200 },
  { id: 'acc-1210002', code: '1210002', name: 'مستشفى الشفاء التخصصي', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-121', isHeader: false, balance: 12500 },
  { id: 'acc-1210003', code: '1210003', name: 'صيدلية النقاء - فرع المحطة', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-121', isHeader: false, balance: 7800 },

  // 122: الصناديق والبنوك
  { id: 'acc-122', code: '122', name: 'النقدية وما في حكمها', level: 3, type: 'asset', nature: 'debit', parentId: 'acc-12', isHeader: true, balance: 75900 },
  { id: 'acc-1220001', code: '1220001', name: 'صندوق الكاشير الرئيسي', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-122', isHeader: false, balance: 18400 },
  { id: 'acc-1220002', code: '1220002', name: 'الحساب البنكي الجاري (مصرف الراجحي)', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-122', isHeader: false, balance: 57500 },

  // 123: المخزون السلعي
  { id: 'acc-123', code: '123', name: 'المخزون السلعي للأدوية', level: 3, type: 'asset', nature: 'debit', parentId: 'acc-12', isHeader: true, balance: 80000 },
  { id: 'acc-1230001', code: '1230001', name: 'مخزون الأدوية والمستلزمات - الصيدلية', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-123', isHeader: false, balance: 58000 },
  { id: 'acc-1230002', code: '1230002', name: 'مخزون المستودع المركزي الخلفي', level: 4, type: 'asset', nature: 'debit', parentId: 'acc-123', isHeader: false, balance: 22000 },

  // 2: الخصوم (مستوى 1 رئيسي)
  { id: 'acc-2', code: '2', name: 'الخصوم والالتزامات', level: 1, type: 'liability', nature: 'credit', parentId: null, isHeader: true, balance: 62000 },
  { id: 'acc-21', code: '21', name: 'خصوم متداولة', level: 2, type: 'liability', nature: 'credit', parentId: 'acc-2', isHeader: true, balance: 62000 },
  { id: 'acc-211', code: '211', name: 'الموردون وشركات الأدوية', level: 3, type: 'liability', nature: 'credit', parentId: 'acc-21', isHeader: true, balance: 62000 },
  { id: 'acc-2110001', code: '2110001', name: 'شركة فارما للتموين والتوزيع الطبي', level: 4, type: 'liability', nature: 'credit', parentId: 'acc-211', isHeader: false, balance: 28000 },
  { id: 'acc-2110002', code: '2110002', name: 'مؤسسة الدواء المتحدة العالمية', level: 4, type: 'liability', nature: 'credit', parentId: 'acc-211', isHeader: false, balance: 21500 },
  { id: 'acc-2110003', code: '2110003', name: 'شركة الشرق الأوسط للمستلزمات الطبية', level: 4, type: 'liability', nature: 'credit', parentId: 'acc-211', isHeader: false, balance: 12500 },

  // 3: حقوق الملكية (مستوى 1 رئيسي)
  { id: 'acc-3', code: '3', name: 'حقوق الملكية', level: 1, type: 'equity', nature: 'credit', parentId: null, isHeader: true, balance: 200000 },
  { id: 'acc-31', code: '31', name: 'رأس المال والاحتياطيات', level: 2, type: 'equity', nature: 'credit', parentId: 'acc-3', isHeader: true, balance: 200000 },
  { id: 'acc-3110001', code: '3110001', name: 'رأس مال صيدلية الشفاء', level: 4, type: 'equity', nature: 'credit', parentId: 'acc-31', isHeader: false, balance: 200000 },

  // 4: الإيرادات (مستوى 1 رئيسي)
  { id: 'acc-4', code: '4', name: 'الإيرادات والمبيعات', level: 1, type: 'revenue', nature: 'credit', parentId: null, isHeader: true, balance: 84500 },
  { id: 'acc-41', code: '41', name: 'إيرادات المبيعات الطبية', level: 2, type: 'revenue', nature: 'credit', parentId: 'acc-4', isHeader: true, balance: 84500 },
  { id: 'acc-411', code: '411', name: 'مبيعات الأدوية والمستلزمات', level: 3, type: 'revenue', nature: 'credit', parentId: 'acc-41', isHeader: true, balance: 84500 },
  { id: 'acc-4110001', code: '4110001', name: 'إيراد مبيعات الأدوية النقدية', level: 4, type: 'revenue', nature: 'credit', parentId: 'acc-411', isHeader: false, balance: 59000 },
  { id: 'acc-4110002', code: '4110002', name: 'إيراد مبيعات الأدوية الآجلة', level: 4, type: 'revenue', nature: 'credit', parentId: 'acc-411', isHeader: false, balance: 25500 },

  // 5: المصروفات (مستوى 1 رئيسي)
  { id: 'acc-5', code: '5', name: 'المصروفات والتكاليف', level: 1, type: 'expense', nature: 'debit', parentId: null, isHeader: true, balance: 61100 },
  { id: 'acc-51', code: '51', name: 'تكلفة المبيعات (تكلفة البضاعة المباعة)', level: 2, type: 'expense', nature: 'debit', parentId: 'acc-5', isHeader: true, balance: 48000 },
  { id: 'acc-5110001', code: '5110001', name: 'تكلفة مبيعات الأدوية المصروفة', level: 4, type: 'expense', nature: 'debit', parentId: 'acc-51', isHeader: false, balance: 48000 },
  { id: 'acc-52', code: '52', name: 'المصاريف التشغيلية والإدارية', level: 2, type: 'expense', nature: 'debit', parentId: 'acc-5', isHeader: true, balance: 13100 },
  { id: 'acc-5210001', code: '5210001', name: 'إيجار مقر الصيدلية', level: 4, type: 'expense', nature: 'debit', parentId: 'acc-52', isHeader: false, balance: 5000 },
  { id: 'acc-5210002', code: '5210002', name: 'رواتب وأجور الكادر الطبي', level: 4, type: 'expense', nature: 'debit', parentId: 'acc-52', isHeader: false, balance: 6000 },
  { id: 'acc-5210003', code: '5210003', name: 'مصاريف نقل وشحن الأدوية', level: 4, type: 'expense', nature: 'debit', parentId: 'acc-52', isHeader: false, balance: 1200 },
  { id: 'acc-5210004', code: '5210004', name: 'كهرباء ومياه وتشغيل ثلاجات الأدوية', level: 4, type: 'expense', nature: 'debit', parentId: 'acc-52', isHeader: false, balance: 900 },
];

export const initialCategories: Category[] = [
  { id: 'cat-1', name: 'مضادات حيوية (Antibiotics)', description: 'أدوية علاج العدوى البكتيرية', color: '#0ea5e9' },
  { id: 'cat-2', name: 'مسكنات ومضادات التهاب (Analgesics)', description: 'أدوية تخفيف الألم وخفض الحرارة', color: '#f59e0b' },
  { id: 'cat-3', name: 'أدوية الضغط والقلب (Cardiovascular)', description: 'أدوية ارتفاع ضغط الدم والقلب والشرايين', color: '#ef4444' },
  { id: 'cat-4', name: 'أدوية السكري (Diabetes Care)', description: 'أدوية ضبط سكر الدم والأنسولين', color: '#10b981' },
  { id: 'cat-5', name: 'أدوية الجهاز الهضمي (Gastrointestinal)', description: 'مضادات الحموضة والقولون والمعدة', color: '#8b5cf6' },
  { id: 'cat-6', name: 'فيتامينات ومكملات غذائية (Vitamins)', description: 'مقويات ومكملات غذائية وصحة عامة', color: '#ec4899' },
];

export const initialWarehouses: Warehouse[] = [
  { id: 'wh-1', name: 'صالة الصيدلية الرئيسية (Dispensary)', location: 'الطابق الأرضي - الصالة المباشرة', isMain: true },
  { id: 'wh-2', name: 'المستودع المركزي الخلفي (Back Storage)', location: 'المخزن الإداري الخلفي', isMain: false },
  { id: 'wh-3', name: 'فرع العيادات الخارجية (Branch)', location: 'مبنى المجمع الطبي', isMain: false },
];

export const initialShelves: Shelf[] = [
  // الصيدلية الرئيسية
  { id: 'sh-1', warehouseId: 'wh-1', code: 'A-1', name: 'رف A-1: مضادات حيوية كبسولات وشراب', notes: 'في متناول اليد يمين الكاونتر' },
  { id: 'sh-2', warehouseId: 'wh-1', code: 'A-2', name: 'رف A-2: مسكنات ومضادات حرارة', notes: 'الصف الأوسط للكاونتر' },
  { id: 'sh-3', warehouseId: 'wh-1', code: 'B-1', name: 'رف B-1: أدوية الضغط والقلب المزمنة', notes: 'القسم المخصص للأمراض المزمنة' },
  { id: 'sh-4', warehouseId: 'wh-1', code: 'B-2', name: 'رف B-2: أدوية الجهاز الهضمي والمعدة', notes: 'خلف الكاونتر مباشرة' },
  { id: 'sh-5', warehouseId: 'wh-1', code: 'R-1', name: 'ثلاجة الأدوية الطبية (2-8° مئوية)', notes: 'للأنسولين واللقاحات والمضادات المحلولة' },
  { id: 'sh-6', warehouseId: 'wh-1', code: 'C-1', name: 'رف C-1: فيتامينات ومكملات غذائية', notes: 'رفوف العرض الأمامية' },

  // المستودع الخلفي
  { id: 'sh-7', warehouseId: 'wh-2', code: 'W-A1', name: 'ستاند المستودع رقم 1 (كراتين مضادات ومسكنات)', notes: 'تخزين كرتوني' },
  { id: 'sh-8', warehouseId: 'wh-2', code: 'W-B1', name: 'ستاند المستودع رقم 2 (سوائل ومحاليل)', notes: 'تخزين كرتوني أرضي' },
];

export const initialProducts: Product[] = [
  {
    id: 'prod-1',
    tradeName: 'أوجمنتين 1 جم (Augmentin 1g)',
    scientificName: 'Amoxicillin 875mg + Clavulanic Acid 125mg',
    manufacturer: 'GSK (GlaxoSmithKline)',
    barcode: '6281001001112',
    categoryId: 'cat-1',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 2,
    costPrice: 42.0,
    salePrice: 58.5,
    reorderLevel: 10,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-1',
    commonNames: 'اوجمنتين، مضاد حيوي، كلافوكس، علاج التهاب، مضاد اسنان، مضاد بكتيري',
    createdAt: '2026-01-01',
    medicalInfo: {
      pharmacologicalAction: 'مضاد حيوي واسع المدى من مجموعة البنسلينات مع مثبط لإنزيم البيتا لاكتاماز، يمنع بناء الجدار الخلوي للبكتيريا ويقاوم البكتيريا المنتجة للإنزيم.',
      indications: 'علاج التهابات الجهاز التنفسي العلوي والسفلي، التهاب الجيوب الأنفية، التهاب الأذن الوسطى، والتهابات المسالك البولية والجلد.',
      dosage: 'قرص واحد كل 12 ساعة بعد الأكل مباشرة لتقليل الاضطرابات الهضمية.',
      contraindications: 'فرط الحساسية للبنسلينات أو السيفالوسبورينات، تاريخ من اليرقان أو القصور الكبدي المصاحب للأوجمنتين.',
      drugInteractions: 'يقلل من فاعلية حبوب منع الحمل، يزيد من تركيز الميثوتريكسات، وتزداد احتمالية الطفح الجلدي عند تناوله مع الألوبيورينول.',
      alternatives: 'كلافوكس (Clavox 1g)، كيرام (Curam 1g)، ميغاموكس (Megamox 1g).',
      counselingTips: 'يُفضل تناوله في بداية الوجبة لتقليل اضطرابات الجهاز الهضمي، وإكمال كامل الكورس العلاجي حتى لو تحسنت الأعراض.',
      pregnancyLactationSafety: 'آمن نسبيًا خلال الحمل (فئة B)، ويُفرز بكميات ضئيلة في حليب الأم.',
    },
  },
  {
    id: 'prod-2',
    tradeName: 'بنادول إكسترا (Panadol Extra)',
    scientificName: 'Paracetamol 500mg + Caffeine 65mg',
    manufacturer: 'Haleon / GSK',
    barcode: '6281001002223',
    categoryId: 'cat-2',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 2,
    costPrice: 8.5,
    salePrice: 12.0,
    reorderLevel: 25,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-2',
    commonNames: 'بنادول الاحمر، بندول، مسكن، فيفادول، خافض حرارة، حبوب الصداع، بنادول اكسترا',
    createdAt: '2026-01-01',
    medicalInfo: {
      pharmacologicalAction: 'مسكن وخافض للحرارة مركزي عبر تثبيط تصنيع البروستاجلاندين، مع مادة الكافيين المعززة لتسكين الألم وزيادة امتصاص الباراسيتامول.',
      indications: 'الصداع، الصداع النصفي، آلام الأسنان، آلام الظهر والمفاصل، خفض درجات الحرارة المصاحبة للبرد والإنفلونزا.',
      dosage: '1 إلى 2 قرص كل 4-6 ساعات حسب الحاجة (الحد الأقصى 8 أقراص يومياً = 4000 مجم باراسيتامول).',
      contraindications: 'قصور وظائف الكبد الحاد، ومرضى حساسية الكافيين أو اضطراب ضربات القلب الحاد.',
      drugInteractions: 'الحذر عند تناوله مع أدوية الصرع مثل الكاربامازيبين، ومضادات التجلط مثل الوارفارين في حال الاستخدام المطول.',
      alternatives: 'أدول إكسترا (Adol Extra)، فيفادول بلس (Fevadol Plus).',
      counselingTips: 'لا يُؤخذ مع أدوية أخرى تحتوي على باراسيتامول لتجنب السمية الكبدية، وتجنب تناوله قبل النوم مباشرة بسبب الكافيين.',
      pregnancyLactationSafety: 'يُفضل الباراسيتامول العادي للحوامل؛ نظراً لوجود الكافيين في هذا النوع.',
    },
  },
  {
    id: 'prod-3',
    tradeName: 'بروفين 400 مجم (Brufen 400mg)',
    scientificName: 'Ibuprofen 400mg',
    manufacturer: 'Abbott Laboratories',
    barcode: '6281001003334',
    categoryId: 'cat-2',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 3,
    costPrice: 14.0,
    salePrice: 19.5,
    reorderLevel: 15,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-2',
    commonNames: 'بروفين، بروفين 400، حق العظام، مسكن الدورة، مسكن المفاصل، بروفين وردي',
    createdAt: '2026-01-02',
    medicalInfo: {
      pharmacologicalAction: 'مضاد التهاب غير ستيرويدي (NSAID) يثبط إنزيمات الأكسدة الحلقية COX-1 و COX-2، مما يقلل من تشكل البروستاجلاندين المسببة للألم والالتهاب.',
      indications: 'التهاب المفاصل الروماتويدي، آلام الدورة الشهرية، تسكين آلام الأسنان والعضلات، وخفض الحرارة.',
      dosage: 'قرص واحد 400 مجم كل 8 ساعات بعد وجبة طعام دسمة أو مع كوب حليب.',
      contraindications: 'قرحة المعدة أو الاثني عشر النشطة، الربو الحساس للأسبرين، القصور الكلوي الشديد، والثلث الأخير من الحمل.',
      drugInteractions: 'يزيد خطورة النزيف مع مميعات الدم (الوارفارين، الأسبرين)، ويقلل من فاعلية بعض أدوية الضغط ومدرات البول.',
      alternatives: 'أدفيل (Advil)، روفيناك (Rofenac 50mg)، كتافلام (Cataflam 50mg).',
      counselingTips: 'ضرورة تناوله بعد الأكل مع كوب ماء كامل، وتجنب تناوله في حال وجود تاريخ لنزيف أو قرحة في المعدة.',
      pregnancyLactationSafety: 'ممنوع في الثلث الثالث من الحمل لإغلاقه القناة الشريانية الجنينية مبكراً.',
    },
  },
  {
    id: 'prod-4',
    tradeName: 'أملور 5 مجم (Amlor 5mg)',
    scientificName: 'Amlodipine Besylate 5mg',
    manufacturer: 'Pfizer',
    barcode: '6281001004445',
    categoryId: 'cat-3',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 3,
    costPrice: 38.0,
    salePrice: 52.0,
    reorderLevel: 8,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-3',
    commonNames: 'املور، حبوب الضغط، نورفاسك، منظم الضغط، املوديبين',
    createdAt: '2026-01-02',
    medicalInfo: {
      pharmacologicalAction: 'حاصر لقنوات الكالسيوم من مشتقات ثنائي هيدروبيريدين (Dihydropyridine CCB)، يسبب ارتخاء العضلات الملساء للأوعية الدموية وتوسع الشرايين الطرفية والتاجية.',
      indications: 'ارتفاع ضغط الدم الشرياني، والذبحة الصدرية المستقرة والتشنجية.',
      dosage: 'قرص واحد 5 مجم يومياً صباحاً أو مساءً في نفس الموعد ثابتاً.',
      contraindications: 'انخفاض ضغط الدم الحاد، والصدمة القلبية، والضيق الشديد في الصمام الأبهري.',
      drugInteractions: 'قد يزيد من مستويات دواء سيمفاستاتين (الحد الأقصى 20 مجم سيمفاستاتين يومياً عند الاستخدام المتزامن).',
      alternatives: 'نورفاسك (Norvasc 5mg)، أميلودار (Amlodar 5mg).',
      counselingTips: 'تنبيه المريض لاحتمالية حدوث تورم خفيف في الكاحلين أو دوار عند النهوض المفاجئ، وضرورة عدم إيقاف الدواء دون إشراف الطبيب.',
      pregnancyLactationSafety: 'يُستخدم بحذر وفقط عند الضرورة القصوى تحت إشراف اختصاصي.',
    },
  },
  {
    id: 'prod-5',
    tradeName: 'كونكور 5 مجم (Concor 5mg)',
    scientificName: 'Bisoprolol Fumarate 5mg',
    manufacturer: 'Merck Healthcare',
    barcode: '6281001005556',
    categoryId: 'cat-3',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 3,
    costPrice: 28.0,
    salePrice: 39.0,
    reorderLevel: 10,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-3',
    commonNames: 'كونكور، كونكور 5، حبوب النبض، منظم نبضات القلب، بيسوبرولول',
    createdAt: '2026-01-03',
    medicalInfo: {
      pharmacologicalAction: 'حاصر لمستقبلات بيتا-1 الانتقائية في القلب (Selective Beta-1 Blocker)، يقلل من معدل ضربات القلب وقوة انقباضه واستهلاك الأكسجين.',
      indications: 'ارتفاع ضغط الدم، الذبحة الصدرية، وقصور القلب المزمن المستقر، والتحكم في تسارع ضربات القلب.',
      dosage: 'قرص واحد يومياً صباحاً مع أو بدون طعام.',
      contraindications: 'بطء نبضات القلب الحاد (< 50 نبضة/دقيقة)، الربو القصبي الشديد، الصدمة القلبية، والحصار الأذيني البطيني.',
      drugInteractions: 'تجنب الدمج مع الفيراباميل أو الديلتيازيم لتجنب الهبوط الشديد في ضربات القلب.',
      alternatives: 'بيسوبرولول، بيسوكور (Bisocor 5mg).',
      counselingTips: 'عدم التوقف المفاجئ عن الدواء لتجنب ارتداد ارتفاع الضغط أو تسارع القلب الخطير.',
      pregnancyLactationSafety: 'قد يقلل من التروية المشيمية، لا يُوصى به إلا بقرار استشاري.',
    },
  },
  {
    id: 'prod-6',
    tradeName: 'جلوكوفاج 500 مجم (Glucophage 500mg)',
    scientificName: 'Metformin Hydrochloride 500mg',
    manufacturer: 'Merck KGaA',
    barcode: '6281001006667',
    categoryId: 'cat-4',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 5,
    costPrice: 15.0,
    salePrice: 21.5,
    reorderLevel: 12,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-3',
    commonNames: 'جلوكوفاج، منظم السكر، منظم، حبوب السكر، ميتفورمين، حق التخسيس',
    createdAt: '2026-01-03',
    medicalInfo: {
      pharmacologicalAction: 'من مجموعة البيغوانيد (Biguanide)، يقلل من تصنيع الجلوكوز في الكبد، ويقلل امتصاصه معوياً، ويحسن الحساسية للأنسولين في العضلات.',
      indications: 'علاج السكري من النوع الثاني، وتكيس المبايض (PCOS)، ومقاومة الأنسولين.',
      dosage: 'قرص إلى قرصين مرتين يومياً وسط الوجبات أو بعدها مباشرة.',
      contraindications: 'القصور الكلوي الشديد (eGFR < 30 ml/min)، الحماض الكيتوني السكري، والقصور القلبي أو الكبدي الحاد.',
      drugInteractions: 'يجب إيقافه قبل إجراء الفحوصات الإشعاعية بالصبغة اليودية بـ 48 ساعة لتجنب الحماض اللاكتيكي.',
      alternatives: 'فورميت (Formit 500mg)، ميتفورمين جينيريك.',
      counselingTips: 'يُؤخذ وسط الوجبة لتفادي الغثيان والغازات والإسهال، ويوصى بفحص فيتامين ب12 دورياً مع الاستخدام الطويل.',
      pregnancyLactationSafety: 'يمكن استخدامه في بعض حالات سكري الحمل بقرار استشاري.',
    },
  },
  {
    id: 'prod-7',
    tradeName: 'نيكيسيوم 40 مجم (Nexium 40mg)',
    scientificName: 'Esomeprazole Magnesium 40mg',
    manufacturer: 'AstraZeneca',
    barcode: '6281001007778',
    categoryId: 'cat-5',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 2,
    costPrice: 55.0,
    salePrice: 76.0,
    reorderLevel: 8,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-4',
    commonNames: 'نيكيسيوم، نكسيوم، علاج المعدة، حموضة، حارق المعدة، حبة قبل الفطور، علاج القولون',
    createdAt: '2026-01-04',
    medicalInfo: {
      pharmacologicalAction: 'مثبط لمضخة البروتون (PPI)، يثبط الخطوة النهائية لإفراز حمض الهيدروكلوريك في المعدة عبر تثبيط إنزيم H+/K+ ATPase.',
      indications: 'ارتجاع المريء (GERD)، قرحة المعدة والاثني عشر، استئصال جرثومة المعدة الحلزونية (H. Pylori) ضمن العلاج الثلاثي.',
      dosage: 'قرص واحد يومياً على معدة فارغة قبل الإفطار بنصف ساعة إلى ساعة.',
      contraindications: 'فرط الحساسية لمثبطات مضخة البروتون.',
      drugInteractions: 'يقلل من امتصاص أدوية تعتمد على حموضة المعدة مثل الكيتوكونازول، ويقلل من فاعلية الكلوبيدوجريل (بلافيكس).',
      alternatives: 'إيسوموبرازول، لوسيك (Losec 20mg)، بانتوزول (Pantozol 40mg).',
      counselingTips: 'ابتلاع الحبة كاملة دون مضغ أو سحق، وتناولها صباحاً قبل الإفطار.',
      pregnancyLactationSafety: 'فئة B للحمل، آمن للاستخدام عند الحاجة.',
    },
  },
  {
    id: 'prod-8',
    tradeName: 'أنسولين لانتوس سولوستار (Lantus SoloStar)',
    scientificName: 'Insulin Glargine 100 Units/ml',
    manufacturer: 'Sanofi-Aventis',
    barcode: '6281001008889',
    categoryId: 'cat-4',
    unit: 'قلم (Pen)',
    subUnit: 'قلم (Pen)',
    subUnitConversion: 1,
    costPrice: 65.0,
    salePrice: 88.0,
    reorderLevel: 6,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-5',
    commonNames: 'لانتوس، قلم انسولين، انسولين طويل المدى، انسولين ليل، سولوستار',
    createdAt: '2026-01-05',
    medicalInfo: {
      pharmacologicalAction: 'نظير أنسولين بشري قاعدي ممتد المفعول (Long-acting basal insulin)، يعمل على مدى 24 ساعة بمستوى ثابت بدون قمة تركيز حادة.',
      indications: 'علاج داء السكري النوع الأول والنوع الثاني الذي يحتاج دعماً قاعدياً للأنسولين.',
      dosage: 'جرعة واحدة تحت الجلد في نفس التوقيت يومياً (عادة قبل النوم).',
      contraindications: 'أثناء نوبات هبوط السكر الحادة (Hypoglycemia)، وحساسية الأنسولين جلارجين.',
      drugInteractions: 'تزيد أدوية الضغط ومدرات البول والستيرويدات من متطلبات الأنسولين.',
      alternatives: 'توجيو (Toujeo 300U/ml)، ليفيمير (Levemir)، بيزاجلار (Basaglar).',
      counselingTips: 'يُحفظ في الثلاجة (2-8°م) حتى الاستخدام. بعد الفتح يحفظ في درجة حرارة الغرفة (< 30°م) لمدة 28 يوماً. تدوير مواضع الحقن لمنع الحثل الشحمي.',
      pregnancyLactationSafety: 'يمكن استخدامه أثناء الحمل تحت إشراف طبي دقيق.',
    },
  },
  {
    id: 'prod-9',
    tradeName: 'ديكلوفين 50 مجم (Diclofen 50mg)',
    scientificName: 'Diclofenac Sodium 50mg',
    manufacturer: 'Julphar (Gulf Pharmaceutical)',
    barcode: '6281001009990',
    categoryId: 'cat-2',
    unit: 'علبة (Box)',
    subUnit: 'شريط (Strip)',
    subUnitConversion: 2,
    costPrice: 9.0,
    salePrice: 14.5,
    reorderLevel: 15,
    taxRate: 0,
    defaultWarehouseId: 'wh-1',
    defaultShelfId: 'sh-2',
    commonNames: 'ابوقرن، حق الاضراس، فولتارين، ديكلوفين، مسكن اسنان، مسكن قوي، فولتارين حبوب',
    createdAt: '2026-01-05',
    medicalInfo: {
      pharmacologicalAction: 'مضاد التهاب غير ستيرويدي (NSAID) قوي وسريع الفاعلية، يثبط إنزيمات الأكسدة الحلقية COX-1 و COX-2 بفاعلية عالية لتسكين الألم وخفض الالتهاب والتورم.',
      indications: 'تسكين آلام الأسنان الحادة والتهاب اللثة (حق الأضراس)، نوبات الصداع، آلام المفاصل، التهاب الأوتار، والمغص الكلوي وآلام ما بعد العمليات.',
      dosage: 'قرص واحد 50 مجم بعد الأكل مرتين إلى 3 مرات يومياً حسب شدة الألم.',
      contraindications: 'قرحة المعدة أو الاثني عشر، أمراض القلب والشرايين غير المنضبطة، الثلث الثالث من الحمل، والفشل الكلوي أو الكبدي الحاد.',
      drugInteractions: 'تجنب استخدامه مع مميعات الدم ومضادات التجلط والأسبرين لتفادي النزيف، والحذر مع أدوية الضغط.',
      alternatives: 'فولتارين (Voltaren 50mg)، روفيناك (Rofenac 50mg)، كتافلام (Cataflam 50mg).',
      counselingTips: 'يُؤخذ دائماً بعد وجبة طعام كاملة مع كأس ماء كبير لتجنب حرقة المعدة، ولا يُنصح باستخدامه على معدة فارغة.',
      pregnancyLactationSafety: 'ممنوع استخدامه في الثلث الثالث من الحمل قطيعاً، ويُستخدم بحذر شديد واستشارة طبية.',
    },
  },
];

export const initialBatches: Batch[] = [
  // أوجمنتين (دفعات مختلفة تواريخها)
  {
    id: 'batch-1',
    productId: 'prod-1',
    batchNumber: 'AUG-2025-01',
    expiryDate: '2026-10-15', // قريبة (بعد شهر وسنة)
    warehouseId: 'wh-1',
    shelfId: 'sh-1',
    quantity: 18,
    costPrice: 42.0,
    receivedDate: '2026-01-10',
  },
  {
    id: 'batch-1b',
    productId: 'prod-1',
    batchNumber: 'AUG-2026-99',
    expiryDate: '2027-08-30', // آمنة
    warehouseId: 'wh-2',
    shelfId: 'sh-7',
    quantity: 35,
    costPrice: 42.0,
    receivedDate: '2026-02-15',
  },
  // بنادول إكسترا
  {
    id: 'batch-2',
    productId: 'prod-2',
    batchNumber: 'PAN-7740',
    expiryDate: '2027-12-31',
    warehouseId: 'wh-1',
    shelfId: 'sh-2',
    quantity: 65,
    costPrice: 8.5,
    receivedDate: '2026-01-05',
  },
  // بروفين (دفعة أوشكت على الانتهاء خلال 20 يوماً للتنبيهات!)
  {
    id: 'batch-3-exp',
    productId: 'prod-3',
    batchNumber: 'BRF-ALERT-01',
    expiryDate: '2026-09-25', // وشيكة جداً! للتنبيه الذكي
    warehouseId: 'wh-1',
    shelfId: 'sh-2',
    quantity: 4,
    costPrice: 14.0,
    receivedDate: '2025-08-01',
  },
  {
    id: 'batch-3',
    productId: 'prod-3',
    batchNumber: 'BRF-2026-02',
    expiryDate: '2027-06-30',
    warehouseId: 'wh-1',
    shelfId: 'sh-2',
    quantity: 28,
    costPrice: 14.0,
    receivedDate: '2026-02-01',
  },
  // أملور 5 مجم (كمية قليلة لتنبيه حد الطلب)
  {
    id: 'batch-4',
    productId: 'prod-4',
    batchNumber: 'AML-5501',
    expiryDate: '2027-04-15',
    warehouseId: 'wh-1',
    shelfId: 'sh-3',
    quantity: 5, // تحت حد الطلب (8)
    costPrice: 38.0,
    receivedDate: '2026-01-15',
  },
  // كونكور 5 مجم
  {
    id: 'batch-5',
    productId: 'prod-5',
    batchNumber: 'CON-8821',
    expiryDate: '2027-11-20',
    warehouseId: 'wh-1',
    shelfId: 'sh-3',
    quantity: 22,
    costPrice: 28.0,
    receivedDate: '2026-01-20',
  },
  // جلوكوفاج
  {
    id: 'batch-6',
    productId: 'prod-6',
    batchNumber: 'GLU-9904',
    expiryDate: '2028-01-15',
    warehouseId: 'wh-1',
    shelfId: 'sh-3',
    quantity: 40,
    costPrice: 15.0,
    receivedDate: '2026-02-01',
  },
  // نيكيسيوم
  {
    id: 'batch-7',
    productId: 'prod-7',
    batchNumber: 'NEX-3310',
    expiryDate: '2027-09-10',
    warehouseId: 'wh-1',
    shelfId: 'sh-4',
    quantity: 14,
    costPrice: 55.0,
    receivedDate: '2026-02-10',
  },
  // أنسولين لانتوس في الثلاجة
  {
    id: 'batch-8',
    productId: 'prod-8',
    batchNumber: 'LAN-COLD-12',
    expiryDate: '2026-11-30',
    warehouseId: 'wh-1',
    shelfId: 'sh-5',
    quantity: 12,
    costPrice: 65.0,
    receivedDate: '2026-02-15',
  },
  // ديكلوفين (ابوقرن / حق الاضراس)
  {
    id: 'batch-9',
    productId: 'prod-9',
    batchNumber: 'DIC-2026-01',
    expiryDate: '2027-11-30',
    warehouseId: 'wh-1',
    shelfId: 'sh-2',
    quantity: 45,
    costPrice: 9.0,
    receivedDate: '2026-01-20',
  },
];

export const initialSuppliers: Supplier[] = [
  {
    id: 'sup-1',
    name: 'شركة فارما للتموين والتوزيع الطبي',
    phone: '0114002233',
    email: 'info@pharmasupply.sa',
    address: 'الرياض - حي الملز - شارع الستين',
    taxNumber: '300123456700003',
    accountId: 'acc-2110001',
    currentBalance: 28000,
  },
  {
    id: 'sup-2',
    name: 'مؤسسة الدواء المتحدة العالمية',
    phone: '0126554411',
    email: 'orders@united-med.com',
    address: 'جدة - المنطقة الصناعية',
    taxNumber: '300987654300003',
    accountId: 'acc-2110002',
    currentBalance: 21500,
  },
  {
    id: 'sup-3',
    name: 'شركة الشرق الأوسط للمستلزمات الطبية',
    phone: '0138992200',
    email: 'contact@mideast-med.com',
    address: 'الدمام - طريق الملك فهد',
    taxNumber: '300554433200003',
    accountId: 'acc-2110003',
    currentBalance: 12500,
  },
];

export const initialCustomers: Customer[] = [
  {
    id: 'cust-cash',
    name: 'العميل النقدي',
    phone: '0500000000',
    address: 'صيدلية الشفاء - مبيعات نقدية مباشرة',
    creditLimit: 0,
    accountId: 'acc-1210000',
    currentBalance: 0,
  },
  {
    id: 'cust-1',
    name: 'شركة التجار المتحدين',
    phone: '0505566778',
    address: 'الرياض - حي العليا',
    creditLimit: 25000,
    accountId: 'acc-1210001', // مطابقة مباشرة للطلب
    currentBalance: 14200,
  },
  {
    id: 'cust-2',
    name: 'مستشفى الشفاء التخصصي',
    phone: '0112223344',
    address: 'الرياض - حي النخيل',
    creditLimit: 50000,
    accountId: 'acc-1210002',
    currentBalance: 12500,
  },
  {
    id: 'cust-3',
    name: 'صيدلية النقاء - فرع المحطة',
    phone: '0543322110',
    address: 'الخرج - الشارع العام',
    creditLimit: 15000,
    accountId: 'acc-1210003',
    currentBalance: 7800,
  },
];

export const initialPurchases: PurchaseInvoice[] = [
  {
    id: 'pinv-1001',
    invoiceNumber: 'PUR-2026-001',
    supplierInvoiceNumber: 'INV-PH-9921',
    supplierId: 'sup-1',
    warehouseId: 'wh-1',
    invoiceType: 'credit',
    paymentMethod: 'credit',
    invoiceDate: '2026-02-10',
    shippingCost: 150,
    subtotal: 3500,
    taxTotal: 0,
    discountTotal: 100,
    grandTotal: 3550,
    userId: 'user-admin',
    createdAt: '2026-02-10T10:00:00Z',
    items: [
      {
        productId: 'prod-1',
        batchNumber: 'AUG-2025-01',
        expiryDate: '2026-10-15',
        warehouseId: 'wh-1',
        shelfId: 'sh-1',
        quantity: 50,
        costPrice: 42.0,
        taxAmount: 0,
        total: 2100,
      },
      {
        productId: 'prod-3',
        batchNumber: 'BRF-2026-02',
        expiryDate: '2027-06-30',
        warehouseId: 'wh-1',
        shelfId: 'sh-2',
        quantity: 100,
        costPrice: 14.0,
        taxAmount: 0,
        total: 1400,
      },
    ],
  },
];

export const initialSales: SalesInvoice[] = [
  {
    id: 'sinv-5001',
    invoiceNumber: 'INV-2026-00501',
    customerId: 'cust-1',
    warehouseId: 'wh-1',
    invoiceType: 'credit',
    paymentMethod: 'credit',
    invoiceDate: '2026-02-25',
    subtotal: 585.0,
    taxTotal: 0,
    discountTotal: 25.0,
    grandTotal: 560.0,
    userId: 'user-pharmacist',
    createdAt: '2026-02-25T14:30:00Z',
    items: [
      {
        productId: 'prod-1',
        batchId: 'batch-1',
        batchNumber: 'AUG-2025-01',
        expiryDate: '2026-10-15',
        warehouseId: 'wh-1',
        shelfId: 'sh-1',
        quantity: 10,
        unitPrice: 58.5,
        costPrice: 42.0,
        discount: 25.0,
        taxAmount: 0,
        total: 560.0,
      },
    ],
  },
];

export const initialVouchers: { receipts: ReceiptVoucher[]; payments: PaymentVoucher[] } = {
  receipts: [
    {
      id: 'rec-101',
      voucherNumber: 'REC-2026-001',
      date: '2026-02-28',
      customerId: 'cust-1',
      creditAccountId: 'acc-1210001',
      debitAccountId: 'acc-1220001',
      amount: 5000,
      paymentMethod: 'cash',
      receivedFrom: 'شركة التجار المتحدين',
      description: 'دفعة نقدية تحت حساب الفواتير الآجلة',
      userId: 'user-accountant',
      createdAt: '2026-02-28T11:00:00Z',
    },
  ],
  payments: [
    {
      id: 'pay-201',
      voucherNumber: 'PAY-2026-001',
      date: '2026-02-26',
      supplierId: 'sup-1',
      debitAccountId: 'acc-2110001',
      creditAccountId: 'acc-1220002',
      amount: 10000,
      paymentMethod: 'bank',
      paidTo: 'شركة فارما للتموين والتوزيع الطبي',
      description: 'سداد جزئي من مستحقات طلبيات الأدوية السابقة بشيك / حوالة',
      userId: 'user-accountant',
      createdAt: '2026-02-26T09:30:00Z',
    },
  ],
};

export const initialJournalEntries: JournalEntry[] = [
  {
    id: 'je-1',
    entryNumber: 'JE-2026-0001',
    date: '2026-01-01',
    description: 'قيد الافتتاح - إثبات أرصدة الصيدلية الافتتاحية والمخزون',
    referenceType: 'manual',
    userId: 'user-accountant',
    createdAt: '2026-01-01T08:00:00Z',
    totalDebit: 200000,
    totalCredit: 200000,
    lines: [
      {
        accountId: 'acc-1220002',
        accountCode: '1220002',
        accountName: 'الحساب البنكي الجاري (مصرف الراجحي)',
        debit: 100000,
        credit: 0,
        note: 'رصيد بنكي افتتاحي',
      },
      {
        accountId: 'acc-1230001',
        accountCode: '1230001',
        accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
        debit: 55000,
        credit: 0,
        note: 'مخزون افتتاحي للأدوية',
      },
      {
        accountId: 'acc-1110001',
        accountCode: '1110001',
        accountName: 'أثاث وديكورات ورفوف الصيدلية',
        debit: 45000,
        credit: 0,
        note: 'تجهيزات ورفوف الصيدلية',
      },
      {
        accountId: 'acc-3110001',
        accountCode: '3110001',
        accountName: 'رأس مال صيدلية الشفاء',
        debit: 0,
        credit: 200000,
        note: 'إثبات رأس المال',
      },
    ],
  },
];

// ----------------------------------------------------
// Local Storage & IndexedDB Engine (Fully Offline)
// ----------------------------------------------------

class LocalDatabaseManager {
  private memoryCache: Partial<DatabaseSnapshot> = {};

  constructor() {
    this.init();
  }

  private init() {
    // If not initialized in localStorage, seed with rich realistic data
    if (!this.getItem('initialized')) {
      this.resetToDefaults();
    }
  }

  public resetToDefaults() {
    this.setItem('accounts', initialAccounts);
    this.setItem('categories', initialCategories);
    this.setItem('warehouses', initialWarehouses);
    this.setItem('shelves', initialShelves);
    this.setItem('products', initialProducts);
    this.setItem('batches', initialBatches);
    this.setItem('suppliers', initialSuppliers);
    this.setItem('customers', initialCustomers);
    this.setItem('purchaseInvoices', initialPurchases);
    this.setItem('salesInvoices', initialSales);
    this.setItem('journalEntries', initialJournalEntries);
    this.setItem('receiptVouchers', initialVouchers.receipts);
    this.setItem('paymentVouchers', initialVouchers.payments);
    this.setItem('stockTransfers', []);
    this.setItem('users', initialUsers);
    this.setItem('initialized', true);
  }

  private getItem<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(DB_KEY_PREFIX + key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  private setItem<T>(key: string, value: T): void {
    try {
      localStorage.setItem(DB_KEY_PREFIX + key, JSON.stringify(value));
    } catch (e) {
      console.error('Storage quota or error:', e);
    }
  }

  // Getters
  public getAccounts(): Account[] {
    return this.getItem<Account[]>('accounts') || initialAccounts;
  }

  public getCategories(): Category[] {
    return this.getItem<Category[]>('categories') || initialCategories;
  }

  public getWarehouses(): Warehouse[] {
    return this.getItem<Warehouse[]>('warehouses') || initialWarehouses;
  }

  public getShelves(): Shelf[] {
    return this.getItem<Shelf[]>('shelves') || initialShelves;
  }

  public getProducts(): Product[] {
    const prods = this.getItem<Product[]>('products');
    if (!prods || prods.length === 0) {
      return initialProducts;
    }
    let updated = false;
    const merged = prods.map((p) => {
      if (!p.commonNames) {
        const init = initialProducts.find((ip) => ip.id === p.id);
        if (init?.commonNames) {
          updated = true;
          return { ...p, commonNames: init.commonNames };
        }
      }
      return p;
    });

    if (!merged.some((p) => p.id === 'prod-9')) {
      const p9 = initialProducts.find((ip) => ip.id === 'prod-9');
      if (p9) {
        merged.push(p9);
        updated = true;
      }
    }

    if (updated) {
      this.setItem('products', merged);
    }
    return merged;
  }

  public getBatches(): Batch[] {
    const bats = this.getItem<Batch[]>('batches');
    if (!bats || bats.length === 0) {
      return initialBatches;
    }
    if (!bats.some((b) => b.productId === 'prod-9')) {
      const b9 = initialBatches.find((ib) => ib.productId === 'prod-9');
      if (b9) {
        bats.push(b9);
        this.setItem('batches', bats);
      }
    }
    return bats;
  }

  public getSuppliers(): Supplier[] {
    return this.getItem<Supplier[]>('suppliers') || initialSuppliers;
  }

  public getCustomers(): Customer[] {
    const custs = this.getItem<Customer[]>('customers') || initialCustomers;
    if (!custs.some((c) => c.id === 'cust-cash' || c.name === 'العميل النقدي')) {
      const cashCustomer: Customer = {
        id: 'cust-cash',
        name: 'العميل النقدي',
        phone: '0500000000',
        address: 'صيدلية الشفاء - مبيعات نقدية مباشرة',
        creditLimit: 0,
        accountId: 'acc-1210000',
        currentBalance: 0,
      };
      return [cashCustomer, ...custs];
    }
    return custs;
  }

  public getPurchaseInvoices(): PurchaseInvoice[] {
    return this.getItem<PurchaseInvoice[]>('purchaseInvoices') || [];
  }

  public getSalesInvoices(): SalesInvoice[] {
    return this.getItem<SalesInvoice[]>('salesInvoices') || [];
  }

  public getJournalEntries(): JournalEntry[] {
    return this.getItem<JournalEntry[]>('journalEntries') || [];
  }

  public getReceiptVouchers(): ReceiptVoucher[] {
    return this.getItem<ReceiptVoucher[]>('receiptVouchers') || [];
  }

  public getPaymentVouchers(): PaymentVoucher[] {
    return this.getItem<PaymentVoucher[]>('paymentVouchers') || [];
  }

  public getVouchers(): Voucher[] {
    return (
      this.getItem<Voucher[]>('vouchers') || [
        {
          id: 'vouch-1',
          voucherNumber: 'RCV-2026-0001',
          type: 'receipt',
          date: '2026-01-20',
          amount: 2500,
          accountId: 'acc-1210001',
          paymentMethod: 'bank',
          receivedFromOrPaidTo: 'شركة التجار المتحدين',
          description: 'تحصيل دفعة نقدية مسددة لحساب مبيعات أدوية',
          createdAt: '2026-01-20T10:00:00Z',
        },
        {
          id: 'vouch-2',
          voucherNumber: 'PAY-2026-0001',
          type: 'payment',
          date: '2026-01-22',
          amount: 3200,
          accountId: 'acc-2110001',
          paymentMethod: 'cash',
          receivedFromOrPaidTo: 'شركة فارما للتموين والتوزيع',
          description: 'سداد دفعة تحت الحساب لفاتورة مشتريات أدوية',
          createdAt: '2026-01-22T14:00:00Z',
        },
      ]
    );
  }

  public saveVouchers(vouchers: Voucher[]) {
    this.setItem('vouchers', vouchers);
  }

  public getStockTransfers(): StockTransfer[] {
    return this.getItem<StockTransfer[]>('stockTransfers') || [];
  }

  public getUsers(): User[] {
    return this.getItem<User[]>('users') || initialUsers;
  }

  // Setters / Updates
  public saveAccounts(accounts: Account[]) {
    this.setItem('accounts', accounts);
  }

  public saveCategories(categories: Category[]) {
    this.setItem('categories', categories);
  }

  public saveWarehouses(warehouses: Warehouse[]) {
    this.setItem('warehouses', warehouses);
  }

  public saveShelves(shelves: Shelf[]) {
    this.setItem('shelves', shelves);
  }

  public saveProducts(products: Product[]) {
    this.setItem('products', products);
  }

  public saveBatches(batches: Batch[]) {
    this.setItem('batches', batches);
  }

  public saveSuppliers(suppliers: Supplier[]) {
    this.setItem('suppliers', suppliers);
  }

  public saveCustomers(customers: Customer[]) {
    this.setItem('customers', customers);
  }

  public savePurchaseInvoices(invoices: PurchaseInvoice[]) {
    this.setItem('purchaseInvoices', invoices);
  }

  public saveSalesInvoices(invoices: SalesInvoice[]) {
    this.setItem('salesInvoices', invoices);
  }

  public saveJournalEntries(entries: JournalEntry[]) {
    this.setItem('journalEntries', entries);
  }

  public saveReceiptVouchers(vouchers: ReceiptVoucher[]) {
    this.setItem('receiptVouchers', vouchers);
  }

  public savePaymentVouchers(vouchers: PaymentVoucher[]) {
    this.setItem('paymentVouchers', vouchers);
  }

  public saveStockTransfers(transfers: StockTransfer[]) {
    this.setItem('stockTransfers', transfers);
  }

  public saveUsers(users: User[]) {
    this.setItem('users', users);
  }

  // Helper to add a journal entry and update account balances automatically
  public addJournalEntry(entry: JournalEntry) {
    const entries = this.getJournalEntries();
    entries.unshift(entry);
    this.saveJournalEntries(entries);

    // Update balances of accounts involved
    const accounts = this.getAccounts();
    entry.lines.forEach((line) => {
      const acc = accounts.find((a) => a.id === line.accountId || a.code === line.accountCode);
      if (acc) {
        if (acc.nature === 'debit') {
          acc.balance += line.debit - line.credit;
        } else {
          acc.balance += line.credit - line.debit;
        }
      }
    });
    this.saveAccounts(accounts);
  }

  // Notifications for expiry dates & stock levels
  public getSystemNotifications(): SystemNotification[] {
    const products = this.getProducts();
    const batches = this.getBatches();
    const notifications: SystemNotification[] = [];
    const now = new Date();

    // 1. Check Batches for Expiry
    batches.forEach((batch) => {
      if (batch.quantity <= 0) return;
      const product = products.find((p) => p.id === batch.productId);
      if (!product) return;

      const exp = new Date(batch.expiryDate);
      const diffTime = exp.getTime() - now.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays <= 0) {
        notifications.push({
          id: `notif-exp-${batch.id}`,
          type: 'expired',
          productId: product.id,
          productName: product.tradeName,
          message: `تحذير: الدفعة (${batch.batchNumber}) منتهية الصلاحية منذ ${Math.abs(diffDays)} يوم! يجب إتلافها أو عزلها فوراً.`,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysRemaining: diffDays,
          createdAt: now.toISOString(),
        });
      } else if (diffDays <= 60) {
        notifications.push({
          id: `notif-exp-soon-${batch.id}`,
          type: 'expiring_soon',
          productId: product.id,
          productName: product.tradeName,
          message: `تنبيه صلاحية: الدفعة (${batch.batchNumber}) ستنتهي خلال ${diffDays} يوماً (${batch.expiryDate}). يرجى تقديمها في الصرف (FEFO).`,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          daysRemaining: diffDays,
          createdAt: now.toISOString(),
        });
      }
    });

    // 2. Check Products for Low Stock
    products.forEach((product) => {
      const productBatches = batches.filter((b) => b.productId === product.id);
      const totalStock = productBatches.reduce((sum, b) => sum + b.quantity, 0);

      if (totalStock === 0) {
        notifications.push({
          id: `notif-oos-${product.id}`,
          type: 'out_of_stock',
          productId: product.id,
          productName: product.tradeName,
          message: `نفدت الكمية تماماً: الدواء (${product.tradeName}) رصيده 0 في جميع المخازن!`,
          currentStock: 0,
          reorderLevel: product.reorderLevel,
          createdAt: now.toISOString(),
        });
      } else if (totalStock <= product.reorderLevel) {
        notifications.push({
          id: `notif-low-${product.id}`,
          type: 'low_stock',
          productId: product.id,
          productName: product.tradeName,
          message: `نقص في المخزون: المتبقي (${totalStock} ${product.unit}) أقل أو يساوي حد الطلب (${product.reorderLevel}). يجب إصدار أمر شراء.`,
          currentStock: totalStock,
          reorderLevel: product.reorderLevel,
          createdAt: now.toISOString(),
        });
      }
    });

    return notifications;
  }

  // Backup & Restore
  public createBackup(): DatabaseSnapshot {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      accounts: this.getAccounts(),
      categories: this.getCategories(),
      warehouses: this.getWarehouses(),
      shelves: this.getShelves(),
      products: this.getProducts(),
      batches: this.getBatches(),
      suppliers: this.getSuppliers(),
      customers: this.getCustomers(),
      purchaseInvoices: this.getPurchaseInvoices(),
      salesInvoices: this.getSalesInvoices(),
      journalEntries: this.getJournalEntries(),
      receiptVouchers: this.getReceiptVouchers(),
      paymentVouchers: this.getPaymentVouchers(),
      stockTransfers: this.getStockTransfers(),
      users: this.getUsers(),
      vouchers: this.getVouchers(),
    };
  }

  public restoreBackup(snapshot: DatabaseSnapshot): boolean {
    try {
      if (!snapshot.accounts || !snapshot.products) {
        throw new Error('ملف النسخ الاحتياطي غير صالح');
      }
      this.saveAccounts(snapshot.accounts);
      this.saveCategories(snapshot.categories || []);
      this.saveWarehouses(snapshot.warehouses || []);
      this.saveShelves(snapshot.shelves || []);
      this.saveProducts(snapshot.products);
      this.saveBatches(snapshot.batches || []);
      this.saveSuppliers(snapshot.suppliers || []);
      this.saveCustomers(snapshot.customers || []);
      this.savePurchaseInvoices(snapshot.purchaseInvoices || []);
      this.saveSalesInvoices(snapshot.salesInvoices || []);
      this.saveJournalEntries(snapshot.journalEntries || []);
      this.saveReceiptVouchers(snapshot.receiptVouchers || []);
      this.savePaymentVouchers(snapshot.paymentVouchers || []);
      this.saveStockTransfers(snapshot.stockTransfers || []);
      this.saveUsers(snapshot.users || []);
      if (snapshot.vouchers) {
        this.saveVouchers(snapshot.vouchers);
      }
      return true;
    } catch (e) {
      console.error('Failed to restore backup', e);
      return false;
    }
  }
}

export const db = new LocalDatabaseManager();
