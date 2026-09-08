import React, { useState } from 'react';
import {
  FolderTree,
  Plus,
  ChevronRight,
  ChevronDown,
  Search,
  DollarSign,
  Layers,
  Edit2,
  Trash2,
  CheckCircle2,
  Building2,
  FileSpreadsheet,
} from 'lucide-react';
import { Account, AccountType, AccountNature } from '../types';
import { db } from '../db/localDatabase';

interface ChartOfAccountsProps {
  accounts: Account[];
  onAccountsUpdated: () => void;
  canManage?: boolean;
  canEdit?: boolean;
  onOpenStatement?: (accountId: string) => void;
}

export const ChartOfAccounts: React.FC<ChartOfAccountsProps> = ({
  accounts,
  onAccountsUpdated,
  canManage = true,
  canEdit = true,
  onOpenStatement,
}) => {
  const isAuthorized = canManage && canEdit;
  const [search, setSearch] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    'acc-1': true,
    'acc-11': true,
    'acc-12': true,
    'acc-121': true,
    'acc-2': true,
    'acc-21': true,
    'acc-211': true,
  });

  // Add/Edit modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [selectedParent, setSelectedParent] = useState<Account | null>(null);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  // Form state
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<AccountType>('asset');
  const [formNature, setFormNature] = useState<AccountNature>('debit');
  const [formLevel, setFormLevel] = useState<1 | 2 | 3 | 4>(1);
  const [formIsHeader, setFormIsHeader] = useState(true);
  const [formDescription, setFormDescription] = useState('');

  const toggleNode = (id: string) => {
    setExpandedNodes((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = () => {
    const map: Record<string, boolean> = {};
    accounts.forEach((a) => {
      map[a.id] = true;
    });
    setExpandedNodes(map);
  };

  const collapseAll = () => {
    setExpandedNodes({});
  };

  // Helper to suggest next sub-code
  const generateSubCode = (parent: Account): string => {
    const children = accounts.filter((a) => a.parentId === parent.id);
    if (parent.level === 1) {
      // 1 -> 11, 12, 13
      const count = children.length + 1;
      return `${parent.code}${count}`;
    } else if (parent.level === 2) {
      // 12 -> 121, 122, 123
      const count = children.length + 1;
      return `${parent.code}${count}`;
    } else if (parent.level === 3) {
      // 121 -> 1210001, 1210002
      const existingNumbers = children
        .map((c) => parseInt(c.code.replace(parent.code, '') || '0', 10))
        .filter((n) => !isNaN(n));
      const nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
      return `${parent.code}${String(nextNum).padStart(4, '0')}`;
    }
    return `${parent.code}1`;
  };

  const openAddChildModal = (parent: Account) => {
    setSelectedParent(parent);
    setEditingAccount(null);
    setModalMode('add');
    const nextLevel = Math.min(parent.level + 1, 4) as 1 | 2 | 3 | 4;
    setFormLevel(nextLevel);
    setFormCode(generateSubCode(parent));
    setFormName('');
    setFormType(parent.type);
    setFormNature(parent.nature);
    setFormIsHeader(nextLevel < 4); // مستوى 4 تحليلي
    setFormDescription('');
    setShowModal(true);
  };

  const openEditModal = (account: Account) => {
    setEditingAccount(account);
    const parent = accounts.find((a) => a.id === account.parentId) || null;
    setSelectedParent(parent);
    setModalMode('edit');
    setFormCode(account.code);
    setFormName(account.name);
    setFormType(account.type);
    setFormNature(account.nature);
    setFormLevel(account.level);
    setFormIsHeader(account.isHeader);
    setFormDescription(account.description || '');
    setShowModal(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCode || !formName) {
      alert('يرجى ملء رمز الحساب واسم الحساب');
      return;
    }

    const currentAccounts = [...accounts];

    if (modalMode === 'add') {
      // Check duplicate code
      if (currentAccounts.some((a) => a.code === formCode)) {
        alert('رمز الحساب موجود مسبقاً، يرجى اختيار رمز آخر');
        return;
      }

      const newAccount: Account = {
        id: `acc-${Date.now()}`,
        code: formCode.trim(),
        name: formName.trim(),
        level: formLevel,
        type: formType,
        nature: formNature,
        parentId: selectedParent ? selectedParent.id : null,
        isHeader: formLevel < 4 ? formIsHeader : false, // الدرجة الرابعة حسابات تحليلية
        balance: 0,
        description: formDescription.trim(),
      };

      currentAccounts.push(newAccount);
      db.saveAccounts(currentAccounts);
      // Auto expand parent
      if (selectedParent) {
        setExpandedNodes((prev) => ({ ...prev, [selectedParent.id]: true }));
      }
    } else if (editingAccount) {
      const idx = currentAccounts.findIndex((a) => a.id === editingAccount.id);
      if (idx !== -1) {
        currentAccounts[idx] = {
          ...currentAccounts[idx],
          code: formCode.trim(),
          name: formName.trim(),
          nature: formNature,
          description: formDescription.trim(),
          isHeader: formLevel < 4 ? formIsHeader : false,
        };
        db.saveAccounts(currentAccounts);
      }
    }

    onAccountsUpdated();
    setShowModal(false);
  };

  const handleDeleteAccount = (acc: Account) => {
    const hasChildren = accounts.some((a) => a.parentId === acc.id);
    if (hasChildren) {
      alert('لا يمكن حذف هذا الحساب لأنه يحتوي على حسابات فرعية تحته. يجب حذف الحسابات الفرعية أولاً.');
      return;
    }
    if (acc.balance !== 0) {
      alert(`لا يمكن حذف هذا الحساب لأن له رصيد حالي (${acc.balance} ريال). يجب تصفية الحساب أولاً.`);
      return;
    }
    if (confirm(`هل أنت متأكد من حذف الحساب "${acc.name}" (${acc.code})؟`)) {
      const filtered = accounts.filter((a) => a.id !== acc.id);
      db.saveAccounts(filtered);
      onAccountsUpdated();
    }
  };

  // Build tree hierarchy
  const getChildren = (parentId: string | null) => {
    return accounts
      .filter((a) => a.parentId === parentId)
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  };

  const rootAccounts = getChildren(null);

  // Type color mapping
  const getTypeBadge = (type: AccountType) => {
    switch (type) {
      case 'asset':
        return <span className="bg-blue-100 text-blue-800 text-[11px] px-2 py-0.5 rounded font-medium">أصول</span>;
      case 'liability':
        return <span className="bg-rose-100 text-rose-800 text-[11px] px-2 py-0.5 rounded font-medium">خصوم</span>;
      case 'equity':
        return <span className="bg-purple-100 text-purple-800 text-[11px] px-2 py-0.5 rounded font-medium">حقوق ملكية</span>;
      case 'revenue':
        return <span className="bg-emerald-100 text-emerald-800 text-[11px] px-2 py-0.5 rounded font-medium">إيرادات</span>;
      case 'expense':
        return <span className="bg-amber-100 text-amber-800 text-[11px] px-2 py-0.5 rounded font-medium">مصروفات</span>;
    }
  };

  const getLevelBadge = (level: number, isHeader: boolean) => {
    if (level === 4 || !isHeader) {
      return (
        <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] px-1.5 py-0.5 rounded font-bold">
          مستوى 4 (تحليلي)
        </span>
      );
    }
    return (
      <span className="bg-slate-100 text-slate-700 text-[10px] px-1.5 py-0.5 rounded font-semibold">
        مستوى {level} (رئيسي)
      </span>
    );
  };

  // Recursive node renderer
  const renderAccountNode = (account: Account, depth: number = 0) => {
    const children = getChildren(account.id);
    const hasChildren = children.length > 0;
    const isExpanded = !!expandedNodes[account.id];

    // Search filter
    if (search) {
      const matchSelf =
        account.name.includes(search) || account.code.includes(search);
      const matchChildren = children.some(
        (c) => c.name.includes(search) || c.code.includes(search)
      );
      if (!matchSelf && !matchChildren) return null;
    }

    if (selectedType !== 'all' && account.type !== selectedType) {
      return null;
    }

    return (
      <div key={account.id} className="text-right">
        <div
          className={`flex items-center justify-between p-2.5 my-1 rounded-xl border transition ${
            account.level === 1
              ? 'bg-slate-900 text-white border-slate-800 shadow-xs'
              : account.level === 2
              ? 'bg-slate-100/90 text-slate-900 border-slate-200 font-semibold'
              : account.level === 3
              ? 'bg-white text-slate-800 border-slate-200 shadow-2xs'
              : 'bg-emerald-50/40 text-slate-800 border-emerald-100 hover:bg-emerald-50/80'
          }`}
          style={{ marginRight: `${depth * 20}px` }}
        >
          {/* Account Title & Code */}
          <div className="flex items-center gap-2">
            {hasChildren ? (
              <button
                onClick={() => toggleNode(account.id)}
                className={`p-1 rounded cursor-pointer transition ${
                  account.level === 1
                    ? 'hover:bg-slate-800 text-slate-300'
                    : 'hover:bg-slate-200 text-slate-600'
                }`}
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            ) : (
              <div className="w-6" />
            )}

            <span
              className={`font-mono px-2 py-0.5 rounded text-xs font-bold ${
                account.level === 1
                  ? 'bg-slate-800 text-emerald-400'
                  : account.level === 2
                  ? 'bg-slate-200 text-slate-800'
                  : account.level === 3
                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                  : 'bg-emerald-100 text-emerald-900 font-bold border border-emerald-300'
              }`}
            >
              {account.code}
            </span>

            <span className={`text-sm ${account.level <= 2 ? 'font-bold' : 'font-medium'}`}>
              {account.name}
            </span>

            {getLevelBadge(account.level, account.isHeader)}
            {getTypeBadge(account.type)}

            <span className="text-[10px] text-slate-400">
              ({account.nature === 'debit' ? 'طبيعته مدين' : 'طبيعته دائن'})
            </span>
          </div>

          {/* Balance & Actions */}
          <div className="flex items-center gap-3">
            <div className="text-left font-mono">
              <span className="text-xs text-slate-400 block text-[10px]">الرصيد الحالي</span>
              <span
                className={`text-xs font-bold ${
                  account.balance < 0
                    ? 'text-rose-600'
                    : account.level === 1
                    ? 'text-emerald-400'
                    : 'text-emerald-700'
                }`}
              >
                {account.balance.toLocaleString('ar-SA', { minimumFractionDigits: 2 })} ريال
              </span>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-1">
              {account.level === 4 && onOpenStatement && (
                <button
                  onClick={() => onOpenStatement(account.id)}
                  className="px-2 py-1 rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200"
                  title="عرض كشف حساب تفصيلي لهذا الحساب"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>كشف حساب</span>
                </button>
              )}

              {isAuthorized && (
                <>
                  {account.level < 4 && (
                    <button
                      onClick={() => openAddChildModal(account)}
                      className={`px-2 py-1 rounded text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                        account.level === 1
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                      }`}
                      title="إضافة حساب فرعي تحته"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ فرعي</span>
                    </button>
                  )}

                  <button
                    onClick={() => openEditModal(account)}
                    className={`p-1.5 rounded transition cursor-pointer ${
                      account.level === 1
                        ? 'hover:bg-slate-800 text-slate-300'
                        : 'hover:bg-slate-100 text-slate-500'
                    }`}
                    title="تعديل الحساب"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  {!hasChildren && account.level > 1 && (
                    <button
                      onClick={() => handleDeleteAccount(account)}
                      className="p-1.5 rounded hover:bg-rose-50 text-rose-500 transition cursor-pointer"
                      title="حذف الحساب"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Render Children */}
        {hasChildren && isExpanded && (
          <div className="pr-3 border-r-2 border-slate-200/80 my-0.5">
            {children.map((child) => renderAccountNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200 text-right">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <FolderTree className="w-6 h-6 text-emerald-600" />
              شجرة الحسابات الهرمية للصيدلية
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              تنظيم محاسبي رباعي المستويات: الدرجة الأولى والثانية والثالثة حسابات رئيسية، والدرجة الرابعة حسابات تحليلية (عملاء، موردين، صناديق، ومخازن).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={expandAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
            >
              توسيع الكل
            </button>
            <button
              onClick={collapseAll}
              className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
            >
              طي الكل
            </button>
          </div>
        </div>

        {/* Filters and search */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              type="text"
              placeholder="ابحث برقم الحساب أو الاسم (مثلاً 121، شركة التجار المتحدين)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-9 pl-4 py-2 text-xs rounded-xl border border-slate-200 focus:outline-emerald-600 bg-slate-50/50"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs text-slate-500 font-semibold ml-1">تصفية حسب النوع:</span>
            {[
              { id: 'all', label: 'الكل' },
              { id: 'asset', label: 'الأصول (1)' },
              { id: 'liability', label: 'الخصوم (2)' },
              { id: 'equity', label: 'حقوق الملكية (3)' },
              { id: 'revenue', label: 'الإيرادات (4)' },
              { id: 'expense', label: 'المصروفات (5)' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedType(tab.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
                  selectedType === tab.id
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hierarchical Tree Container */}
      <div className="bg-white rounded-2xl p-6 shadow-xs border border-slate-200">
        <div className="space-y-2">
          {rootAccounts.map((root) => renderAccountNode(root, 0))}
        </div>
      </div>

      {/* Add / Edit Account Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 text-right">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                {modalMode === 'add' ? 'إضافة حساب فرعي جديد' : 'تعديل بيانات الحساب'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveAccount} className="space-y-4 my-4">
              {selectedParent && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <span className="text-slate-400 block mb-0.5">الحساب الأب (المستوى الأعلى):</span>
                  <span className="font-bold text-slate-900 font-mono">
                    {selectedParent.code} - {selectedParent.name}
                  </span>{' '}
                  (مستوى {selectedParent.level})
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رمز الحساب (الكود) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 focus:outline-emerald-600 bg-slate-50"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    يتم توليده تلقائياً وفق التسلسل المحاسبي
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    مستوى الحساب
                  </label>
                  <select
                    disabled
                    value={formLevel}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-100 text-slate-600 font-bold"
                  >
                    <option value={1}>مستوى 1 - حساب رئيسي</option>
                    <option value={2}>مستوى 2 - حساب رئيسي فرعي</option>
                    <option value={3}>مستوى 3 - حساب فرعي رئيسي</option>
                    <option value={4}>مستوى 4 - حساب تحليلي</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم الحساب باللغة العربية <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شركة التجار المتحدين أو مورد الأدوية السريعة..."
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-emerald-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    تصنيف الحساب
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as AccountType)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="asset">أصول (Assets)</option>
                    <option value="liability">خصوم (Liabilities)</option>
                    <option value="equity">حقوق ملكية (Equity)</option>
                    <option value="revenue">إيرادات (Revenues)</option>
                    <option value="expense">مصروفات (Expenses)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    طبيعة الحساب
                  </label>
                  <select
                    value={formNature}
                    onChange={(e) => setFormNature(e.target.value as AccountNature)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="debit">مدين (Debit)</option>
                    <option value="credit">دائن (Credit)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  نوع الحساب في الهيكل
                </label>
                <div className="flex gap-4 p-2 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="isHeader"
                      checked={formIsHeader}
                      disabled={formLevel === 4}
                      onChange={() => setFormIsHeader(true)}
                    />
                    <span>حساب تجميعي رئيسي (له فروع)</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="radio"
                      name="isHeader"
                      checked={!formIsHeader}
                      onChange={() => setFormIsHeader(false)}
                    />
                    <span className="font-bold text-emerald-800">حساب تحليلي تقبل عليه القيود والعمليات</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات أو وصف إضافي</label>
                <textarea
                  rows={2}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="وصف طبيعة الحساب أو الغرض منه..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-emerald-600"
                />
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold cursor-pointer transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer transition flex items-center gap-1.5 shadow-xs"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  حفظ الحساب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
