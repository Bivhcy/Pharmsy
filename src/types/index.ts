export type UserRole = 'admin' | 'pharmacist' | 'cashier' | 'accountant';

export interface Permission {
  canManageUsers: boolean;
  canViewAccounts: boolean;
  canManageAccounts: boolean;
  canManageProducts: boolean;
  canManageStock: boolean;
  canCreateSales: boolean;
  canCreatePurchases: boolean;
  canCreateVouchers: boolean;
  canViewReports: boolean;
  canManageMedicalInfo: boolean;
}

export interface RolePermissions {
  canManageAccounts: boolean;
  canManageInventory: boolean;
  canSell: boolean;
  canBuy: boolean;
  canViewReports: boolean;
  canManageUsers: boolean;
}

export interface User {
  id: string;
  name: string;
  username: string;
  pin?: string;
  role: UserRole;
  phone?: string;
  active?: boolean;
  isActive?: boolean;
  createdAt: string;
  permissions: Permission & Partial<RolePermissions>;
}

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type AccountNature = 'debit' | 'credit';

export interface Account {
  id: string;
  code: string;
  name: string;
  level: 1 | 2 | 3 | 4;
  type: AccountType;
  nature: AccountNature;
  parentId: string | null;
  isHeader: boolean; // true = حساب رئيسي (مستوى 1، 2، 3) / false = حساب تحليلي (مستوى 4)
  balance: number;
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  description?: string;
  color?: string;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  isMain: boolean;
}

export interface Shelf {
  id: string;
  warehouseId: string;
  code: string; // e.g., 'A-1', 'B-3', 'R-2'
  name: string;
  notes?: string;
}

export interface MedicalInfo {
  pharmacologicalAction?: string; // التأثير الدوائي وطريقة العمل
  indications: string; // دواعي الاستعمال
  dosage: string; // الجرعة المعتادة وطريقة الاستخدام
  contraindications: string; // موانع الاستعمال والتحذيرات
  sideEffects?: string; // الآثار الجانبية
  drugInteractions?: string; // التفاعلات الدوائية والأغذية
  interactions?: string; // التداخلات الدوائية
  alternatives: string; // البدائل المتطابقة أو الشبيهة
  warnings?: string; // تحذيرات خاصة
  patientInstructions?: string; // إرشادات للمريض
  counselingTips?: string; // نصائح الاستشارة الصيدلانية للمريض
  pregnancyLactationSafety?: string; // أمان الحوامل والمرضعات
}

export interface Product {
  id: string;
  tradeName: string; // الاسم التجاري
  scientificName: string; // الاسم العلمي
  manufacturer: string; // الشركة المصنعة
  barcode: string;
  categoryId: string;
  unit: string; // علبة Box، شريط Strip، أمبول، زجاجة شراب، كريم...
  subUnit?: string; // شريط Strip
  subUnitConversion?: number; // عدد الأشرطة في العلبة مثلاً 3
  costPrice: number; // سعر الشراء / التكلفة
  salePrice: number; // سعر البيع للجمهور
  reorderLevel: number; // حد الطلب الأدنى
  taxRate: number; // نسبة الضريبة مثلاً 0% أو 15%
  defaultWarehouseId: string;
  defaultShelfId?: string;
  commonNames?: string; // الأسماء الشائعة والمتداولة مفصولة بفواصل (مثل: ابوقرن، حق الاضراس، فولتارين)
  medicalInfo?: MedicalInfo;
  createdAt: string;
}

export interface Batch {
  id: string;
  productId: string;
  batchNumber: string; // رقم التشغيلة
  expiryDate: string; // YYYY-MM-DD
  warehouseId: string;
  shelfId: string;
  quantity: number; // الكمية المتوفرة حالياً
  costPrice: number;
  receivedDate: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  taxNumber?: string;
  accountId: string; // ربط بشجرة الحسابات (مستوى 4 مثل 2110001)
  currentBalance: number;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  creditLimit?: number;
  accountId: string; // ربط بشجرة الحسابات (مستوى 4 مثل 1210001)
  currentBalance: number;
}

export interface PurchaseItem {
  productId: string;
  batchNumber: string;
  expiryDate: string;
  warehouseId: string;
  shelfId: string;
  quantity: number;
  costPrice: number;
  taxAmount: number;
  total: number;
}

export interface PurchaseInvoice {
  id: string;
  invoiceNumber: string;
  supplierInvoiceNumber?: string;
  supplierId: string;
  warehouseId: string;
  invoiceType: 'cash' | 'credit'; // نقدي أو آجل
  paymentMethod: 'cash' | 'bank' | 'credit';
  invoiceDate: string;
  shippingCost: number; // مصاريف النقل
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  items: PurchaseItem[];
  notes?: string;
  journalEntryId?: string;
  userId: string;
  createdAt: string;
}

export interface SalesItem {
  productId: string;
  batchId?: string;
  batchNumber: string;
  expiryDate: string;
  warehouseId: string;
  shelfId: string;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  discount: number;
  taxAmount: number;
  total: number;
}

export interface SalesInvoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  warehouseId: string;
  invoiceType: 'cash' | 'credit';
  paymentMethod: 'cash' | 'card' | 'credit';
  invoiceDate: string;
  subtotal: number;
  taxTotal: number;
  discountTotal: number;
  grandTotal: number;
  items: SalesItem[];
  notes?: string;
  journalEntryId?: string;
  userId: string;
  createdAt: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  date: string;
  notes?: string;
  items: {
    productId: string;
    batchNumber: string;
    expiryDate: string;
    fromShelfId: string;
    toShelfId: string;
    quantity: number;
  }[];
  userId: string;
  createdAt: string;
}

export interface JournalLine {
  accountId: string;
  accountCode: string;
  accountName: string;
  debit: number; // مدين
  credit: number; // دائن
  note?: string;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  description: string;
  referenceType?: 'sales' | 'purchase' | 'receipt' | 'payment' | 'manual';
  referenceId?: string;
  lines: JournalLine[];
  totalDebit: number;
  totalCredit: number;
  userId: string;
  createdAt: string;
}

export interface ReceiptVoucher {
  id: string;
  voucherNumber: string;
  date: string;
  customerId?: string;
  creditAccountId: string; // الحساب الدائن (مثل حساب العميل أو إيراد)
  debitAccountId: string; // الحساب المدين (صندوق الكاشير أو البنك)
  amount: number;
  paymentMethod: 'cash' | 'bank' | 'check';
  receivedFrom: string;
  description: string;
  journalEntryId?: string;
  userId: string;
  createdAt: string;
}

export interface PaymentVoucher {
  id: string;
  voucherNumber: string;
  date: string;
  supplierId?: string;
  debitAccountId: string; // الحساب المدين (مثل حساب المورد أو المصروف)
  creditAccountId: string; // الحساب الدائن (صندوق الكاشير أو البنك)
  amount: number;
  paymentMethod: 'cash' | 'bank' | 'check';
  paidTo: string;
  description: string;
  journalEntryId?: string;
  userId: string;
  createdAt: string;
}

export interface Voucher {
  id: string;
  voucherNumber: string;
  type: 'receipt' | 'payment';
  date: string;
  amount: number;
  accountId: string;
  paymentMethod: 'cash' | 'bank' | 'check';
  receivedFromOrPaidTo: string;
  description: string;
  journalEntryId?: string;
  createdAt: string;
}

export interface SystemNotification {
  id: string;
  type: 'expired' | 'expiring_soon' | 'out_of_stock' | 'low_stock';
  productId: string;
  productName: string;
  message: string;
  batchNumber?: string;
  expiryDate?: string;
  daysRemaining?: number;
  currentStock?: number;
  reorderLevel?: number;
  createdAt: string;
}
