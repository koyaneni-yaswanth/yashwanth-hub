import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildSheetRowValues,
  clearExpenseTransition,
  computeExpenseMetrics,
  deriveExpenseDateParts,
  expensesToCsv,
  formatInrExact,
  fromPaise,
  getEffectivePaymentStatus,
  parseSheetRowsForImport,
  reopenExpenseTransition,
  toPaise,
} from '../src/lib/expensesEngine.ts';
import {
  findHeaderRowAndColumns,
  resolveSheetsAuth,
  upsertExpenseToSpreadsheet,
} from '../api/_lib/googleSheetsExpenses.ts';

function makeExpense(overrides = {}) {
  return {
    id: 'exp-1',
    amount: 450.5,
    amount_paise: 45050,
    currency: 'INR',
    category: 'Travel',
    subcategory: 'Auto',
    area: 'PAWAN SHAKTI',
    description: 'Workshop transit',
    note: 'Workshop transit',
    date: '2026-12-08',
    payment_method: 'UPI',
    payment_status: 'PENDING',
    check_mark: false,
    receipt_attached: false,
    verified: false,
    created_at: '2026-12-08T10:00:00.000Z',
    updated_at: '2026-12-08T10:00:00.000Z',
    ...overrides,
  };
}

test('exact integer paise currency math and INR formatting', () => {
  assert.equal(toPaise(19.99), 1999);
  assert.equal(toPaise(0.1 + 0.2), 30);
  assert.equal(fromPaise(45050), 450.5);
  assert.match(formatInrExact(125000), /1,250/);
});

test('deriveExpenseDateParts computes Day, Month, Year accurately', () => {
  const parts = deriveExpenseDateParts('2026-12-08');
  assert.deepEqual(parts, { day: 'Tuesday', month: 'December', year: '2026' });
});

test('clearExpenseTransition marks CLEARED, CHECK MARK true, and prevents double clearance', () => {
  const pending = makeExpense();
  const cleared = clearExpenseTransition(pending, {
    clearedBy: 'yashwanth@example.com',
    clearanceNote: 'Reimbursed via UPI',
    nowIso: '2026-12-08T12:00:00.000Z',
  });
  assert.equal(cleared.payment_status, 'CLEARED');
  assert.equal(cleared.check_mark, true);
  assert.equal(cleared.cleared_by, 'yashwanth@example.com');
  assert.equal(cleared.cleared_at, '2026-12-08T12:00:00.000Z');
  assert.equal(cleared.google_sheet_sync_status, 'PENDING');

  assert.throws(() => {
    clearExpenseTransition(cleared, { clearedBy: 'yashwanth@example.com' });
  }, /already CLEARED/i);
});

test('reopenExpenseTransition requires an audit reason and restores PENDING state', () => {
  const cleared = clearExpenseTransition(makeExpense(), { clearedBy: 'Yashwanth' });
  assert.throws(() => reopenExpenseTransition(cleared, { reason: '   ' }), /audit reason is required/i);

  const reopened = reopenExpenseTransition(cleared, {
    reason: 'Duplicate UTR reference needed correction',
    nowIso: '2026-12-08T13:00:00.000Z',
  });
  assert.equal(reopened.payment_status, 'PENDING');
  assert.equal(reopened.check_mark, false);
  assert.equal(reopened.cleared_at, undefined);
});

test('attaching a receipt never auto-clears payment status', () => {
  const withReceipt = makeExpense({ receipt_attached: true, receipt_url: 'user-1/exp-1/bill.pdf' });
  assert.equal(getEffectivePaymentStatus(withReceipt), 'PENDING');
  assert.equal(withReceipt.check_mark, false);
});

test('computeExpenseMetrics calculates totals, receipt coverage, unverified, category, and payment method', () => {
  const e1 = makeExpense({ id: 'e1', amount: 100, amount_paise: 10000, payment_status: 'CLEARED', check_mark: true, receipt_attached: true, verified: true, category: 'Travel', payment_method: 'UPI' });
  const e2 = makeExpense({ id: 'e2', amount: 250, amount_paise: 25000, payment_status: 'PENDING', check_mark: false, receipt_attached: false, verified: false, category: 'Tools in Blinkit', payment_method: 'Cash', google_sheet_sync_status: 'FAILED' });
  const e3 = makeExpense({ id: 'e3', amount: 999, amount_paise: 99900, deleted_at: '2026-12-08T14:00:00.000Z' }); // archived/deleted excluded

  const metrics = computeExpenseMetrics([e1, e2, e3], {}, '2026-12');
  assert.equal(metrics.recordCount, 2);
  assert.equal(metrics.totalPaise, 35000);
  assert.equal(metrics.clearedPaise, 10000);
  assert.equal(metrics.pendingPaise, 25000);
  assert.equal(metrics.receiptCoveredCount, 1);
  assert.equal(metrics.receiptCoveragePct, 50);
  assert.equal(metrics.unverifiedCount, 1);
  assert.equal(metrics.syncFailedCount, 1);
  assert.equal(metrics.byCategory[0].category, 'Tools in Blinkit');
  assert.equal(metrics.byPaymentMethod.length, 2);
});

test('buildSheetRowValues maps all 14 existing columns plus 4 metadata columns', () => {
  const row = buildSheetRowValues(makeExpense({ receipt_attached: true, verified: true }), 'https://signed.example/bill.jpg');
  assert.equal(row.length, 18);
  assert.equal(row[0], '2026-12-08');
  assert.equal(row[1], 'Tuesday');
  assert.equal(row[2], 'December');
  assert.equal(row[3], '2026');
  assert.equal(row[4], 'Travel');
  assert.equal(row[7], 450.5);
  assert.equal(row[9], false); // CHECK MARK
  assert.equal(row[10], 'PENDING'); // PAYMENT STATUS
  assert.equal(row[11], 'YES');
  assert.equal(row[12], 'https://signed.example/bill.jpg');
  assert.equal(row[13], 'YES');
  assert.equal(row[14], 'exp-1');
});

test('parseSheetRowsForImport skips summary rows, detects duplicates, and reconciles totals', () => {
  const rawRows = [
    ['Date', 'Day', 'Month', 'Year', 'Category', 'Sub Category', 'Description', 'Amount (₹)', 'Payment Method', 'CHECK MARK', 'PAYMENT STATUS', 'Receipt Attached', 'Receipt Link', 'Verified', 'Expense ID'],
    ['01/12/2026', 'Tuesday', 'December', '2026', 'Travel', 'Cab', 'Airport cab', '₹1,200', 'UPI', 'TRUE', 'CLEARED', 'YES', 'https://drive.google.com/cab', 'YES', ''],
    ['02/12/2026', 'Wednesday', 'December', '2026', 'Tools in Blinkit', 'Hardware', 'M4 bolts', '340', 'CASH', 'FALSE', 'PENDING', 'NO', '', 'NO', ''],
    ['02/12/2026', 'Wednesday', 'December', '2026', 'Tools in Blinkit', 'Hardware', 'M4 bolts', '340', 'CASH', 'FALSE', 'PENDING', 'NO', '', 'NO', ''], // duplicate
    ['BAD-DATE', '', '', '', 'Food', '', 'Broken row', '100', 'UPI', 'FALSE', 'PENDING', 'NO', '', 'NO', ''],
    ['TOTAL', '', '', '', '', '', '', '=SUM(H2:H5)', '', '', '', '', '', '', ''],
  ];

  let seq = 1;
  const { imported, report } = parseSheetRowsForImport(rawRows, [], () => `imp-${seq++}`, '2026-12-08T00:00:00.000Z');
  assert.equal(report.rowsDiscovered, 4);
  assert.equal(report.recordsImported, 2);
  assert.equal(report.duplicatesSkipped, 1);
  assert.equal(report.invalidRows.length, 1);
  assert.equal(report.clearedTotalPaise, 120000);
  assert.equal(report.pendingTotalPaise, 34000);
  assert.equal(report.withReceiptsCount, 1);
  assert.equal(report.withoutReceiptsCount, 1);
  assert.equal(imported[0].date, '2026-12-01');
  assert.equal(imported[0].payment_status, 'CLEARED');
  assert.equal(imported[1].payment_status, 'PENDING');
});

test('resolveSheetsAuth reports NOT_CONFIGURED honestly when neither OAuth nor Service Account is present', async () => {
  const res = await resolveSheetsAuth(
    'user-1',
    async () => {
      throw new Error('No Google token');
    },
    {}
  );
  assert.equal(res.ok, false);
  assert.equal(res.authMethod, 'none');
  assert.ok(Array.isArray(res.setupInstructions) && res.setupInstructions.length >= 2);
});

test('findHeaderRowAndColumns and CSV export work reliably', () => {
  const header = findHeaderRowAndColumns([
    ['PAWAN SHAKTI EXPENSE TRACKER'],
    ['Date', 'Day', 'Month', 'Year', 'Category', 'Sub Category', 'Description', 'Amount (₹)', 'Payment Method', 'CHECK MARK', 'PAYMENT STATUS', 'Receipt Attached', 'Receipt Link', 'Verified', 'Expense ID'],
  ]);
  assert.equal(header.headerRowNumber, 2);
  assert.equal(header.expenseIdColIndex, 14);

  const csv = expensesToCsv([makeExpense()]);
  assert.match(csv, /Date,Day,Month,Year,Category/);
  assert.match(csv, /Workshop transit/);
});

test('Supabase migration enforces private storage bucket and owner-only RLS policies', () => {
  const sql = fs.readFileSync(
    path.resolve('supabase/migrations/20261208_expense_reimbursement_system.sql'),
    'utf8'
  );
  assert.match(sql, /'expense-receipts'/);
  assert.match(sql, /public = false/);
  assert.match(sql, /expense_attachments enable row level security/i);
  assert.match(sql, /expense_audit_logs enable row level security/i);
  assert.match(sql, /auth\.uid\(\)/);
  assert.equal(typeof upsertExpenseToSpreadsheet, 'function');
});
