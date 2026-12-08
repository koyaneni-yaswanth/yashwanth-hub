/**
 * Pure financial calculations, state transitions, and Google Sheets mapping
 * for Yashwanth Hub Expense & Reimbursement Management System.
 * Zero DOM/Dexie/Node imports so unit tests can run directly.
 */
import type {
  Expense,
  ExpenseAttachment,
  ExpensePaymentStatus,
} from '../types';

export const EXPENSE_SPREADSHEET_ID = '1SF_bnWY1OAGvk1repBSgp-4a1-4L7vegngjq-Q9B1p0';
export const EXPENSE_SHEET_GID = 584435399;

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Travel',
  'Food',
  'Stay',
  'Parcel Charges',
  'Tools in Blinkit',
  'Parts',
  'Equipment',
  'Bills',
  'Business',
  'Other',
] as const;

export const EXPENSE_PAYMENT_METHODS = ['UPI', 'Cash', 'Card', 'Bank Transfer', 'Other'] as const;

export const SHEET_CORE_HEADERS = [
  'Date',
  'Day',
  'Month',
  'Year',
  'Category',
  'Sub Category',
  'Description',
  'Amount (₹)',
  'Payment Method',
  'CHECK MARK',
  'PAYMENT STATUS',
  'Receipt Attached',
  'Receipt Link',
  'Verified',
] as const;

export const SHEET_META_HEADERS = [
  'Expense ID',
  'Created At',
  'Updated At',
  'Sync Status',
] as const;

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Exact integer paise conversion (avoids IEEE-754 floating-point drift). */
export function toPaise(amountRupees: number): number {
  if (!Number.isFinite(amountRupees) || amountRupees < 0) return 0;
  return Math.round(amountRupees * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

export function expensePaise(exp: Pick<Expense, 'amount' | 'amount_paise'>): number {
  if (typeof exp.amount_paise === 'number' && Number.isFinite(exp.amount_paise)) {
    return Math.round(exp.amount_paise);
  }
  return toPaise(Number(exp.amount || 0));
}

export function formatInrExact(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(fromPaise(paise));
}

/** Derives Day, Month, and Year from YYYY-MM-DD in UTC-safe date arithmetic. */
export function deriveExpenseDateParts(isoDate: string): { day: string; month: string; year: string } {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec((isoDate || '').trim());
  if (!m) return { day: '', month: '', year: '' };
  const yearNum = Number(m[1]);
  const monthIdx = Number(m[2]) - 1;
  const dayNum = Number(m[3]);
  const dt = new Date(Date.UTC(yearNum, monthIdx, dayNum));
  if (Number.isNaN(dt.getTime())) return { day: '', month: '', year: m[1] };
  return {
    day: DAY_NAMES[dt.getUTCDay()] || '',
    month: MONTH_NAMES[dt.getUTCMonth()] || '',
    year: String(yearNum),
  };
}

export function getEffectivePaymentStatus(exp: Pick<Expense, 'payment_status' | 'check_mark'>): ExpensePaymentStatus {
  if (exp.payment_status === 'CLEARED') return 'CLEARED';
  if (exp.payment_status === 'PENDING') return 'PENDING';
  return exp.check_mark === true ? 'CLEARED' : 'PENDING';
}

export function isValidExpenseRecord(exp: Expense): boolean {
  return !exp.deleted_at && exp.status !== 'quarantined' && exp.status !== 'archived';
}

export function clearExpenseTransition(
  exp: Expense,
  opts: { clearedBy: string; clearanceNote?: string; nowIso?: string }
): Expense {
  if (getEffectivePaymentStatus(exp) === 'CLEARED') {
    throw new Error('Expense is already CLEARED. Reopen it with an audit reason if modification is required.');
  }
  const nowIso = opts.nowIso || new Date().toISOString();
  const noteExtra = opts.clearanceNote?.trim()
    ? `${exp.note ? `${exp.note}\n` : ''}[Cleared]: ${opts.clearanceNote.trim()}`
    : exp.note;
  return {
    ...exp,
    payment_status: 'CLEARED',
    check_mark: true,
    cleared_at: nowIso,
    cleared_by: opts.clearedBy.trim() || 'User',
    note: noteExtra,
    google_sheet_sync_status: 'PENDING',
    sync_error: undefined,
    updated_at: nowIso,
  };
}

export function reopenExpenseTransition(
  exp: Expense,
  opts: { reason: string; nowIso?: string }
): Expense {
  if (getEffectivePaymentStatus(exp) !== 'CLEARED') {
    throw new Error('Only CLEARED expenses can be reopened.');
  }
  const reason = (opts.reason || '').trim();
  if (!reason) {
    throw new Error('An audit reason is required to reopen a cleared expense.');
  }
  const nowIso = opts.nowIso || new Date().toISOString();
  return {
    ...exp,
    payment_status: 'PENDING',
    check_mark: false,
    cleared_at: undefined,
    cleared_by: undefined,
    note: `${exp.note ? `${exp.note}\n` : ''}[Reopened]: ${reason}`,
    google_sheet_sync_status: 'PENDING',
    sync_error: undefined,
    updated_at: nowIso,
  };
}

export interface ExpenseDashboardMetrics {
  totalPaise: number;
  clearedPaise: number;
  pendingPaise: number;
  monthlyPaise: number;
  recordCount: number;
  clearedCount: number;
  pendingCount: number;
  receiptCoveredCount: number;
  receiptCoveragePct: number;
  unverifiedCount: number;
  syncFailedCount: number;
  byCategory: Array<{ category: string; paise: number; count: number }>;
  byPaymentMethod: Array<{ method: string; paise: number; count: number }>;
  byMonth: Array<{ month: string; paise: number; count: number }>;
}

export function computeExpenseMetrics(
  allExpenses: Expense[],
  attachmentsByExpenseId: Record<string, ExpenseAttachment[]> = {},
  selectedMonthPrefix?: string
): ExpenseDashboardMetrics {
  const valid = allExpenses.filter(isValidExpenseRecord);
  let totalPaise = 0;
  let clearedPaise = 0;
  let pendingPaise = 0;
  let monthlyPaise = 0;
  let clearedCount = 0;
  let pendingCount = 0;
  let receiptCoveredCount = 0;
  let unverifiedCount = 0;
  let syncFailedCount = 0;

  const catMap = new Map<string, { paise: number; count: number }>();
  const pmMap = new Map<string, { paise: number; count: number }>();
  const monthMap = new Map<string, { paise: number; count: number }>();

  for (const exp of valid) {
    const p = expensePaise(exp);
    totalPaise += p;

    const status = getEffectivePaymentStatus(exp);
    if (status === 'CLEARED') {
      clearedPaise += p;
      clearedCount += 1;
    } else {
      pendingPaise += p;
      pendingCount += 1;
    }

    if (selectedMonthPrefix && exp.date.startsWith(selectedMonthPrefix)) {
      monthlyPaise += p;
    }

    const hasAtt =
      Boolean(exp.receipt_attached) ||
      Boolean(exp.receipt_url) ||
      Boolean(exp.receipt_doc_id) ||
      (attachmentsByExpenseId[exp.id]?.length || 0) > 0;
    if (hasAtt) receiptCoveredCount += 1;

    if (!exp.verified) unverifiedCount += 1;
    if (exp.google_sheet_sync_status === 'FAILED') syncFailedCount += 1;

    const cat = String(exp.category || 'Other').trim() || 'Other';
    const curCat = catMap.get(cat) || { paise: 0, count: 0 };
    curCat.paise += p;
    curCat.count += 1;
    catMap.set(cat, curCat);

    const pm = String(exp.payment_method || 'Other').trim() || 'Other';
    const curPm = pmMap.get(pm) || { paise: 0, count: 0 };
    curPm.paise += p;
    curPm.count += 1;
    pmMap.set(pm, curPm);

    const ym = (exp.date || '').slice(0, 7) || 'Unknown';
    const curMo = monthMap.get(ym) || { paise: 0, count: 0 };
    curMo.paise += p;
    curMo.count += 1;
    monthMap.set(ym, curMo);
  }

  const recordCount = valid.length;
  const receiptCoveragePct = recordCount > 0 ? Math.round((receiptCoveredCount / recordCount) * 100) : 0;

  return {
    totalPaise,
    clearedPaise,
    pendingPaise,
    monthlyPaise: selectedMonthPrefix ? monthlyPaise : totalPaise,
    recordCount,
    clearedCount,
    pendingCount,
    receiptCoveredCount,
    receiptCoveragePct,
    unverifiedCount,
    syncFailedCount,
    byCategory: [...catMap.entries()]
      .map(([category, v]) => ({ category, ...v }))
      .sort((a, b) => b.paise - a.paise),
    byPaymentMethod: [...pmMap.entries()]
      .map(([method, v]) => ({ method, ...v }))
      .sort((a, b) => b.paise - a.paise),
    byMonth: [...monthMap.entries()]
      .map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => b.month.localeCompare(a.month)),
  };
}

/** Maps an Expense record into the exact Google Sheet row columns (core 14 + 4 metadata cols). */
export function buildSheetRowValues(
  exp: Expense,
  receiptLinkOverride?: string
): Array<string | number | boolean> {
  const parts = deriveExpenseDateParts(exp.date);
  const status = getEffectivePaymentStatus(exp);
  const checkMark = status === 'CLEARED';
  const desc = (exp.description || exp.note || '').trim();
  const receiptLink = receiptLinkOverride ?? exp.receipt_url ?? '';
  const hasReceipt = Boolean(exp.receipt_attached || receiptLink || exp.receipt_doc_id);

  return [
    exp.date,
    parts.day,
    parts.month,
    parts.year,
    exp.category || 'Other',
    exp.subcategory || '',
    desc,
    fromPaise(expensePaise(exp)),
    exp.payment_method || 'UPI',
    checkMark,
    status,
    hasReceipt ? 'YES' : 'NO',
    receiptLink,
    exp.verified ? 'YES' : 'NO',
    exp.id,
    exp.created_at,
    exp.updated_at,
    exp.google_sheet_sync_status || 'SYNCED',
  ];
}

export function parseSheetDateToIso(raw: unknown): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(s);
  if (dmy) {
    const d = dmy[1].padStart(2, '0');
    const m = dmy[2].padStart(2, '0');
    const y = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    if (Number(m) >= 1 && Number(m) <= 12 && Number(d) >= 1 && Number(d) <= 31) {
      return `${y}-${m}-${d}`;
    }
  }
  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function normalizeCategoryText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'Other';
  const found = DEFAULT_EXPENSE_CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return found || trimmed;
}

export function parseAmountRupees(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isFinite(raw) && raw > 0 ? raw : null;
  const cleaned = String(raw || '').replace(/[₹,\s]/g, '').trim();
  if (!cleaned || cleaned.startsWith('=')) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export interface SheetImportReconciliation {
  rowsDiscovered: number;
  recordsImported: number;
  duplicatesSkipped: number;
  invalidRows: Array<{ rowNumber: number; reason: string }>;
  clearedTotalPaise: number;
  pendingTotalPaise: number;
  withReceiptsCount: number;
  withoutReceiptsCount: number;
}

export function parseSheetRowsForImport(
  rawRows: unknown[][],
  existingExpenses: Expense[],
  idFactory: () => string,
  nowIso: string = new Date().toISOString()
): { imported: Expense[]; report: SheetImportReconciliation } {
  const existingIds = new Set(existingExpenses.map((e) => e.id));
  const existingFingerprints = new Set(
    existingExpenses.map(
      (e) => `${e.date}|${expensePaise(e)}|${(e.description || e.note || '').trim().toLowerCase()}`
    )
  );

  // Locate header row dynamically
  let headerIdx = -1;
  let colMap: Record<string, number> = {};
  for (let r = 0; r < Math.min(rawRows.length, 20); r++) {
    const row = (rawRows[r] || []).map((c) => String(c || '').trim().toLowerCase());
    if (row.includes('date') && (row.some((c) => c.includes('amount')) || row.includes('category'))) {
      headerIdx = r;
      row.forEach((h, idx) => {
        if (h) colMap[h] = idx;
      });
      break;
    }
  }

  if (headerIdx === -1) {
    return {
      imported: [],
      report: {
        rowsDiscovered: 0,
        recordsImported: 0,
        duplicatesSkipped: 0,
        invalidRows: [{ rowNumber: 1, reason: 'Could not locate Date / Amount / Category header row.' }],
        clearedTotalPaise: 0,
        pendingTotalPaise: 0,
        withReceiptsCount: 0,
        withoutReceiptsCount: 0,
      },
    };
  }

  const col = (names: string[]): number => {
    for (const n of names) {
      const idx = colMap[n.toLowerCase()];
      if (idx !== undefined) return idx;
    }
    return -1;
  };

  const cDate = col(['date']);
  const cCat = col(['category']);
  const cSub = col(['sub category', 'subcategory']);
  const cDesc = col(['description', 'note']);
  const cAmt = col(['amount (₹)', 'amount']);
  const cPm = col(['payment method', 'payment_method']);
  const cCheck = col(['check mark', 'check_mark']);
  const cStatus = col(['payment status', 'payment_status']);
  const cRecAtt = col(['receipt attached', 'receipt_attached']);
  const cRecLink = col(['receipt link', 'receipt_link']);
  const cVer = col(['verified']);
  const cId = col(['expense id', 'id']);

  const imported: Expense[] = [];
  const invalidRows: Array<{ rowNumber: number; reason: string }> = [];
  let rowsDiscovered = 0;
  let duplicatesSkipped = 0;
  let clearedTotalPaise = 0;
  let pendingTotalPaise = 0;
  let withReceiptsCount = 0;
  let withoutReceiptsCount = 0;

  for (let r = headerIdx + 1; r < rawRows.length; r++) {
    const row = rawRows[r] || [];
    const sheetRowNum = r + 1;
    const joined = row.map((v) => String(v || '').trim()).join('');
    if (!joined) continue;

    const rawDate = cDate >= 0 ? row[cDate] : '';
    const rawDesc = cDesc >= 0 ? String(row[cDesc] || '').trim() : '';
    const rawAmt = cAmt >= 0 ? row[cAmt] : '';
    const rawCat = cCat >= 0 ? String(row[cCat] || '').trim() : '';

    // Skip summary / formula rows (e.g. TOTAL, SUBTOTAL, =SUM(...))
    if (
      /^(total|grand total|subtotal|summary|cleared|pending)\b/i.test(String(rawDate || '')) ||
      /^(total|grand total|subtotal)\b/i.test(rawCat) ||
      String(rawAmt || '').trim().startsWith('=')
    ) {
      continue;
    }

    rowsDiscovered += 1;
    const isoDate = parseSheetDateToIso(rawDate);
    const amount = parseAmountRupees(rawAmt);
    if (!isoDate || amount === null) {
      invalidRows.push({
        rowNumber: sheetRowNum,
        reason: !isoDate ? `Invalid date "${String(rawDate)}"` : `Invalid amount "${String(rawAmt)}"`,
      });
      continue;
    }

    const paise = toPaise(amount);
    const existingId = cId >= 0 ? String(row[cId] || '').trim() : '';
    const fingerprint = `${isoDate}|${paise}|${rawDesc.toLowerCase()}`;
    if ((existingId && existingIds.has(existingId)) || existingFingerprints.has(fingerprint)) {
      duplicatesSkipped += 1;
      continue;
    }

    const rawStatus = cStatus >= 0 ? String(row[cStatus] || '').trim().toUpperCase() : '';
    const rawCheck = cCheck >= 0 ? String(row[cCheck] || '').trim().toUpperCase() : '';
    const isCleared = rawStatus === 'CLEARED' || rawCheck === 'TRUE' || rawCheck === 'YES' || rawCheck === '✓';
    const paymentStatus: ExpensePaymentStatus = isCleared ? 'CLEARED' : 'PENDING';

    const recLink = cRecLink >= 0 ? String(row[cRecLink] || '').trim() : '';
    const recAttRaw = cRecAtt >= 0 ? String(row[cRecAtt] || '').trim().toUpperCase() : '';
    const receiptAttached = Boolean(recLink) || recAttRaw === 'YES' || recAttRaw === 'TRUE';

    const verRaw = cVer >= 0 ? String(row[cVer] || '').trim().toUpperCase() : '';
    const verified = verRaw === 'YES' || verRaw === 'TRUE';

    const id = existingId || idFactory();
    existingIds.add(id);
    existingFingerprints.add(fingerprint);

    if (paymentStatus === 'CLEARED') clearedTotalPaise += paise;
    else pendingTotalPaise += paise;

    if (receiptAttached) withReceiptsCount += 1;
    else withoutReceiptsCount += 1;

    imported.push({
      id,
      amount: fromPaise(paise),
      amount_paise: paise,
      currency: 'INR',
      category: normalizeCategoryText(rawCat),
      subcategory: cSub >= 0 ? String(row[cSub] || '').trim() || undefined : undefined,
      area: 'PAWAN SHAKTI',
      note: rawDesc || normalizeCategoryText(rawCat),
      description: rawDesc || normalizeCategoryText(rawCat),
      date: isoDate,
      payment_method: ((cPm >= 0 ? String(row[cPm] || '').trim() : '') || 'UPI') as Expense['payment_method'],
      payment_status: paymentStatus,
      check_mark: isCleared,
      receipt_attached: receiptAttached,
      receipt_url: recLink || undefined,
      verified,
      last_verified_at: verified ? nowIso : undefined,
      cleared_at: isCleared ? nowIso : undefined,
      cleared_by: isCleared ? 'Google Sheet Import' : undefined,
      source: 'GOOGLE_SHEETS_IMPORT',
      google_sheet_row: sheetRowNum,
      google_sheet_sync_status: 'SYNCED',
      google_sheet_synced_at: nowIso,
      status: 'active',
      created_at: nowIso,
      updated_at: nowIso,
    });
  }

  return {
    imported,
    report: {
      rowsDiscovered,
      recordsImported: imported.length,
      duplicatesSkipped,
      invalidRows,
      clearedTotalPaise,
      pendingTotalPaise,
      withReceiptsCount,
      withoutReceiptsCount,
    },
  };
}

export function expensesToCsv(expenses: Expense[]): string {
  const headers = [...SHEET_CORE_HEADERS, ...SHEET_META_HEADERS];
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(escape).join(',')];
  for (const exp of expenses.filter(isValidExpenseRecord)) {
    lines.push(buildSheetRowValues(exp).map(escape).join(','));
  }
  return lines.join('\n');
}
