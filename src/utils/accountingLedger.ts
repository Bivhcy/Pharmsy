import {
  Account,
  JournalEntry,
  JournalLine,
  SalesInvoice,
  PurchaseInvoice,
  Voucher,
  Customer,
  Supplier,
} from '../types';

export interface StatementFilter {
  periodType: 'all' | 'today' | 'this_month' | 'specific_day' | 'specific_month' | 'custom';
  startDate?: string;
  endDate?: string;
}

export interface StatementRow {
  id: string;
  date: string;
  entryNumber: string;
  referenceType?: 'sales' | 'purchase' | 'receipt' | 'payment' | 'manual';
  referenceNumber?: string;
  description: string;
  contraAccountName?: string;
  debit: number;
  credit: number;
  runningBalance: number;
  runningNature: 'debit' | 'credit';
  isOpeningBalance?: boolean;
}

export interface AccountStatementResult {
  account: Account;
  filter: StatementFilter;
  effectiveStartDate?: string;
  effectiveEndDate?: string;
  priorDebits: number;
  priorCredits: number;
  openingBalance: number;
  openingNature: 'debit' | 'credit';
  rows: StatementRow[];
  totalPeriodDebit: number;
  totalPeriodCredit: number;
  netPeriodMovement: number;
  closingBalance: number;
  closingNature: 'debit' | 'credit';
}

/**
 * Builds a unified, complete list of journal entries by combining explicit entries
 * with any implicit/underlying double-entry entries from sales, purchases, and vouchers.
 * This guarantees all invoices and vouchers are properly reflected as journal entries.
 */
export function buildComprehensiveJournalEntries(
  journalEntries: JournalEntry[],
  salesInvoices: SalesInvoice[],
  purchaseInvoices: PurchaseInvoice[],
  vouchers: Voucher[],
  accounts: Account[],
  customers: Customer[],
  suppliers: Supplier[]
): JournalEntry[] {
  const result: JournalEntry[] = [...journalEntries];
  const existingRefIds = new Set<string>();

  journalEntries.forEach((je) => {
    if (je.referenceId) existingRefIds.add(je.referenceId);
  });

  // 1. Check Sales Invoices
  salesInvoices.forEach((inv) => {
    if (!existingRefIds.has(inv.id)) {
      const cust = customers.find((c) => c.id === inv.customerId);
      const isCredit = inv.invoiceType === 'credit';
      const isCard = inv.paymentMethod === 'card';
      const lines: JournalLine[] = [];

      // Debit side
      if (isCredit && cust) {
        lines.push({
          accountId: cust.accountId,
          accountCode: cust.accountId,
          accountName: `العميل: ${cust.name}`,
          debit: inv.grandTotal,
          credit: 0,
          note: `استحقاق مبيعات آجلة فاتورة ${inv.invoiceNumber}`,
        });
      } else if (isCard) {
        lines.push({
          accountId: 'acc-1220002',
          accountCode: '1220002',
          accountName: 'الحساب البنكي الجاري (شبكة / نقاط بيع)',
          debit: inv.grandTotal,
          credit: 0,
          note: `تحصيل شبكة مبيعات فاتورة ${inv.invoiceNumber}`,
        });
      } else {
        lines.push({
          accountId: 'acc-1220001',
          accountCode: '1220001',
          accountName: 'صندوق الكاشير الرئيسي',
          debit: inv.grandTotal,
          credit: 0,
          note: `تحصيل نقدي مبيعات فاتورة ${inv.invoiceNumber}`,
        });
      }

      // Credit side: Sales Revenue
      lines.push({
        accountId: isCredit ? 'acc-4110002' : 'acc-4110001',
        accountCode: isCredit ? '4110002' : '4110001',
        accountName: isCredit ? 'إيراد مبيعات الأدوية الآجلة' : 'إيراد مبيعات الأدوية النقدية',
        debit: 0,
        credit: inv.grandTotal,
        note: `إثبات إيراد مبيعات فاتورة ${inv.invoiceNumber}`,
      });

      // COGS if cost is available
      const totalCost = inv.items.reduce((s, it) => s + (it.costPrice || 0) * it.quantity, 0);
      if (totalCost > 0) {
        lines.push({
          accountId: 'acc-5110001',
          accountCode: '5110001',
          accountName: 'تكلفة مبيعات الأدوية المصروفة',
          debit: totalCost,
          credit: 0,
          note: `تكلفة البضاعة المباعة لفاتورة ${inv.invoiceNumber}`,
        });
        lines.push({
          accountId: 'acc-1230001',
          accountCode: '1230001',
          accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
          debit: 0,
          credit: totalCost,
          note: `خصم مخزون فاتورة مبيعات ${inv.invoiceNumber}`,
        });
      }

      result.push({
        id: `synth-je-sal-${inv.id}`,
        entryNumber: `JE-SAL-${inv.invoiceNumber.replace(/[^0-9]/g, '').slice(-4) || 'AUTO'}`,
        date: inv.invoiceDate,
        description: `قيد مبيعات ${isCredit ? 'آجلة' : 'نقدية'} - فاتورة رقم ${inv.invoiceNumber} (${cust?.name || 'العميل النقدي'})`,
        referenceType: 'sales',
        referenceId: inv.id,
        lines,
        totalDebit: inv.grandTotal + totalCost,
        totalCredit: inv.grandTotal + totalCost,
        userId: inv.userId || 'system',
        createdAt: inv.createdAt || `${inv.invoiceDate}T12:00:00Z`,
      });
      existingRefIds.add(inv.id);
    }
  });

  // 2. Check Purchase Invoices
  purchaseInvoices.forEach((inv) => {
    if (!existingRefIds.has(inv.id)) {
      const sup = suppliers.find((s) => s.id === inv.supplierId);
      const isCredit = inv.invoiceType === 'credit';
      const lines: JournalLine[] = [];

      // Debit side: Inventory
      lines.push({
        accountId: 'acc-1230001',
        accountCode: '1230001',
        accountName: 'مخزون الأدوية والمستلزمات - الصيدلية',
        debit: inv.subtotal,
        credit: 0,
        note: `إثبات مخزون أدوية مشتريات فاتورة ${inv.invoiceNumber}`,
      });

      if ((inv.shippingCost || 0) > 0) {
        lines.push({
          accountId: 'acc-5210003',
          accountCode: '5210003',
          accountName: 'مصاريف نقل وشحن الأدوية',
          debit: inv.shippingCost,
          credit: 0,
          note: `مصاريف شحن فاتورة مشتريات ${inv.invoiceNumber}`,
        });
      }

      // Credit side: Supplier or Cash
      if (isCredit && sup) {
        lines.push({
          accountId: sup.accountId,
          accountCode: sup.accountId,
          accountName: `المورد: ${sup.name}`,
          debit: 0,
          credit: inv.grandTotal,
          note: `استحقاق مشتريات آجلة فاتورة ${inv.invoiceNumber}`,
        });
      } else {
        lines.push({
          accountId: 'acc-1220001',
          accountCode: '1220001',
          accountName: 'صندوق الكاشير الرئيسي',
          debit: 0,
          credit: inv.grandTotal,
          note: `سداد نقدي مباشر لمشتريات فاتورة ${inv.invoiceNumber}`,
        });
      }

      result.push({
        id: `synth-je-pur-${inv.id}`,
        entryNumber: `JE-PUR-${inv.invoiceNumber.replace(/[^0-9]/g, '').slice(-4) || 'AUTO'}`,
        date: inv.invoiceDate,
        description: `قيد فاتورة مشتريات أدوية رقم ${inv.invoiceNumber} - المورد: ${sup?.name || 'مورد عام'}`,
        referenceType: 'purchase',
        referenceId: inv.id,
        lines,
        totalDebit: inv.grandTotal,
        totalCredit: inv.grandTotal,
        userId: inv.userId || 'system',
        createdAt: inv.createdAt || `${inv.invoiceDate}T10:00:00Z`,
      });
      existingRefIds.add(inv.id);
    }
  });

  // 3. Check Vouchers
  vouchers.forEach((v) => {
    if (!existingRefIds.has(v.id)) {
      const partyAcc = accounts.find((a) => a.id === v.accountId);
      const isReceipt = v.type === 'receipt';
      const treasuryCode = v.paymentMethod === 'bank' ? '1220002' : '1220001';
      const treasuryName =
        v.paymentMethod === 'bank'
          ? 'الحساب البنكي الجاري (مصرف الراجحي)'
          : 'صندوق الكاشير الرئيسي';
      const lines: JournalLine[] = [];

      if (isReceipt) {
        lines.push({
          accountId: treasuryCode,
          accountCode: treasuryCode,
          accountName: treasuryName,
          debit: v.amount,
          credit: 0,
          note: `قبض بموجب ${v.voucherNumber}: ${v.description}`,
        });
        lines.push({
          accountId: v.accountId,
          accountCode: partyAcc?.code || v.accountId,
          accountName: partyAcc?.name || v.receivedFromOrPaidTo,
          debit: 0,
          credit: v.amount,
          note: `سداد من ${v.receivedFromOrPaidTo}`,
        });
      } else {
        lines.push({
          accountId: v.accountId,
          accountCode: partyAcc?.code || v.accountId,
          accountName: partyAcc?.name || v.receivedFromOrPaidTo,
          debit: v.amount,
          credit: 0,
          note: `صرف لصالح ${v.receivedFromOrPaidTo}`,
        });
        lines.push({
          accountId: treasuryCode,
          accountCode: treasuryCode,
          accountName: treasuryName,
          debit: 0,
          credit: v.amount,
          note: `صرف بموجب ${v.voucherNumber}: ${v.description}`,
        });
      }

      result.push({
        id: `synth-je-vouch-${v.id}`,
        entryNumber: `JE-VOUCH-${v.voucherNumber.replace(/[^0-9]/g, '').slice(-4) || 'AUTO'}`,
        date: v.date,
        description: `قيد ${isReceipt ? 'سند قبض' : 'سند صرف'} رقم ${v.voucherNumber} - ${v.description}`,
        referenceType: isReceipt ? 'receipt' : 'payment',
        referenceId: v.id,
        lines,
        totalDebit: v.amount,
        totalCredit: v.amount,
        userId: 'system',
        createdAt: v.createdAt || `${v.date}T09:00:00Z`,
      });
      existingRefIds.add(v.id);
    }
  });

  // Sort chronological
  return result.sort((a, b) => {
    const dDiff = new Date(a.date).getTime() - new Date(b.date).getTime();
    if (dDiff !== 0) return dDiff;
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });
}

/**
 * Calculates date range boundaries based on the user's selected period
 */
export function resolveDateRange(filter: StatementFilter): { startDate?: string; endDate?: string } {
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);

  if (filter.periodType === 'today') {
    return { startDate: todayStr, endDate: todayStr };
  }

  if (filter.periodType === 'this_month') {
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const lastDay = new Date(year, today.getMonth() + 1, 0).getDate();
    return {
      startDate: `${year}-${month}-01`,
      endDate: `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  if (filter.periodType === 'specific_day') {
    const d = filter.startDate || todayStr;
    return { startDate: d, endDate: d };
  }

  if (filter.periodType === 'specific_month') {
    // startDate expected as YYYY-MM
    const mStr = filter.startDate ? filter.startDate.slice(0, 7) : todayStr.slice(0, 7);
    const [y, m] = mStr.split('-').map(Number);
    const lastDay = new Date(y, m, 0).getDate();
    return {
      startDate: `${mStr}-01`,
      endDate: `${mStr}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  if (filter.periodType === 'custom') {
    return {
      startDate: filter.startDate || undefined,
      endDate: filter.endDate || undefined,
    };
  }

  // 'all'
  return { startDate: undefined, endDate: undefined };
}

/**
 * Generates the Detailed Account Statement (كشف الحساب التفصيلي)
 * Strictly for Level 4 accounts.
 */
export function generateAccountStatement(
  account: Account,
  allJournalEntries: JournalEntry[],
  filter: StatementFilter
): AccountStatementResult {
  const { startDate, endDate } = resolveDateRange(filter);

  let priorDebits = 0;
  let priorCredits = 0;

  const rows: StatementRow[] = [];
  const isNormalDebit = account.nature === 'debit';

  // Sort entries ascending by date
  const sortedEntries = [...allJournalEntries].sort((a, b) => {
    const comp = a.date.localeCompare(b.date);
    if (comp !== 0) return comp;
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });

  // 1. Separate prior transactions (before startDate) from period transactions
  sortedEntries.forEach((je) => {
    je.lines.forEach((line) => {
      const isThisAccount =
        line.accountId === account.id ||
        line.accountCode === account.code ||
        (account.id.startsWith('acc-') && line.accountId === account.id);

      if (!isThisAccount) return;

      const entryDate = je.date;

      if (startDate && entryDate < startDate) {
        // Prior transaction
        priorDebits += line.debit;
        priorCredits += line.credit;
      }
    });
  });

  // Calculate opening balance
  let openingBalance = 0;
  if (isNormalDebit) {
    openingBalance = priorDebits - priorCredits;
  } else {
    openingBalance = priorCredits - priorDebits;
  }

  const openingNature: 'debit' | 'credit' =
    openingBalance >= 0
      ? account.nature
      : isNormalDebit
      ? 'credit'
      : 'debit';

  // Running balance starts from opening balance
  let currentRunningBalance = isNormalDebit
    ? priorDebits - priorCredits
    : priorCredits - priorDebits;

  // Add opening balance row if period is bounded by startDate
  if (startDate) {
    const priorAbs = Math.abs(openingBalance);
    rows.push({
      id: 'row-opening-balance',
      date: `ما قبل ${startDate}`,
      entryNumber: '—',
      referenceType: 'manual',
      referenceNumber: 'رصيد سابق منقول',
      description: `رصيد ما قبل تاريخ ${startDate} (إجمالي الحركات السابقة المنقولة)`,
      contraAccountName: 'حسابات الفترات السابقة',
      debit: priorDebits > priorCredits ? priorDebits - priorCredits : 0,
      credit: priorCredits > priorDebits ? priorCredits - priorDebits : 0,
      runningBalance: priorAbs,
      runningNature: openingNature,
      isOpeningBalance: true,
    });
  }

  let totalPeriodDebit = 0;
  let totalPeriodCredit = 0;

  // 2. Process period transactions
  sortedEntries.forEach((je) => {
    const entryDate = je.date;

    // Date range check
    if (startDate && entryDate < startDate) return;
    if (endDate && entryDate > endDate) return;

    je.lines.forEach((line, lineIdx) => {
      const isThisAccount =
        line.accountId === account.id ||
        line.accountCode === account.code ||
        (account.id.startsWith('acc-') && line.accountId === account.id);

      if (!isThisAccount) return;

      totalPeriodDebit += line.debit;
      totalPeriodCredit += line.credit;

      // Update running balance
      if (isNormalDebit) {
        currentRunningBalance += line.debit - line.credit;
      } else {
        currentRunningBalance += line.credit - line.debit;
      }

      // Contra account: find the opposing line in the same entry
      const opposingLines = je.lines.filter((l) => l !== line);
      const contraAccountName =
        opposingLines.length === 1
          ? opposingLines[0].accountName
          : opposingLines.length > 1
          ? `${opposingLines[0].accountName} + ${opposingLines.length - 1} حسابات أخرى`
          : '—';

      const rowNature: 'debit' | 'credit' =
        currentRunningBalance >= 0
          ? account.nature
          : isNormalDebit
          ? 'credit'
          : 'debit';

      rows.push({
        id: `row-${je.id}-${lineIdx}`,
        date: entryDate,
        entryNumber: je.entryNumber,
        referenceType: je.referenceType,
        referenceNumber: je.referenceId || je.entryNumber,
        description: line.note || je.description,
        contraAccountName,
        debit: line.debit,
        credit: line.credit,
        runningBalance: Math.abs(currentRunningBalance),
        runningNature: rowNature,
      });
    });
  });

  const netPeriodMovement = isNormalDebit
    ? totalPeriodDebit - totalPeriodCredit
    : totalPeriodCredit - totalPeriodDebit;

  const closingBalance = Math.abs(currentRunningBalance);
  const closingNature: 'debit' | 'credit' =
    currentRunningBalance >= 0
      ? account.nature
      : isNormalDebit
      ? 'credit'
      : 'debit';

  return {
    account,
    filter,
    effectiveStartDate: startDate,
    effectiveEndDate: endDate,
    priorDebits,
    priorCredits,
    openingBalance: Math.abs(openingBalance),
    openingNature,
    rows,
    totalPeriodDebit,
    totalPeriodCredit,
    netPeriodMovement,
    closingBalance,
    closingNature,
  };
}

/**
 * Filter journal entries for the General Journal (دفتر اليومية العامة)
 */
export function filterGeneralJournalEntries(
  entries: JournalEntry[],
  filter: {
    periodType: 'all' | 'today' | 'this_month' | 'specific_day' | 'specific_month' | 'custom';
    startDate?: string;
    endDate?: string;
    referenceType?: string;
    searchQuery?: string;
  }
): {
  filteredEntries: JournalEntry[];
  totalDebit: number;
  totalCredit: number;
  isBalanced: boolean;
  effectiveStartDate?: string;
  effectiveEndDate?: string;
} {
  const { startDate, endDate } = resolveDateRange({
    periodType: filter.periodType,
    startDate: filter.startDate,
    endDate: filter.endDate,
  });

  const q = (filter.searchQuery || '').trim().toLowerCase();

  const filteredEntries = entries.filter((je) => {
    // Date filter
    if (startDate && je.date < startDate) return false;
    if (endDate && je.date > endDate) return false;

    // Reference Type filter
    if (filter.referenceType && filter.referenceType !== 'all') {
      if (je.referenceType !== filter.referenceType) return false;
    }

    // Search filter
    if (q) {
      const matchNum = je.entryNumber.toLowerCase().includes(q);
      const matchDesc = je.description.toLowerCase().includes(q);
      const matchLines = je.lines.some(
        (l) =>
          l.accountCode.toLowerCase().includes(q) ||
          l.accountName.toLowerCase().includes(q) ||
          (l.note && l.note.toLowerCase().includes(q))
      );
      if (!matchNum && !matchDesc && !matchLines) return false;
    }

    return true;
  });

  // Calculate totals
  let totalDebit = 0;
  let totalCredit = 0;

  filteredEntries.forEach((je) => {
    je.lines.forEach((l) => {
      totalDebit += l.debit;
      totalCredit += l.credit;
    });
  });

  // Journal is balanced if debits equal credits
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  return {
    filteredEntries,
    totalDebit,
    totalCredit,
    isBalanced,
    effectiveStartDate: startDate,
    effectiveEndDate: endDate,
  };
}
