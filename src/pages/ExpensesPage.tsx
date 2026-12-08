import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  IndianRupee,
  Plus,
  Search,
  Calendar,
  PieChart,
  Edit2,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Clock,
  Upload,
  Camera,
  FileText,
  RefreshCw,
  Download,
  Printer,
  RotateCcw,
  ExternalLink,
  Trash2,
  X,
  AlertTriangle,
  Sheet,
  Eye,
} from 'lucide-react';
import { db } from '../db';
import type {
  Area,
  Expense,
  ExpenseAttachment,
  ExpenseAttachmentType,
  PaymentMethod,
} from '../types';
import { formatShortDate, getTodayISO } from '../lib/utils';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  EXPENSE_PAYMENT_METHODS,
  EXPENSE_SPREADSHEET_ID,
  computeExpenseMetrics,
  deriveExpenseDateParts,
  expensePaise,
  expensesToCsv,
  formatInrExact,
  getEffectivePaymentStatus,
  isValidExpenseRecord,
  type SheetImportReconciliation,
} from '../lib/expensesEngine';
import {
  ExpenseService,
  getSignedAttachmentUrl,
  validateReceiptFile,
  type GoogleSheetsStatusResult,
} from '../services/expenseService';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Badge, Button, Panel, SectionHeader } from '../components/ui/primitives';
import { toast } from '../lib/toast';

interface ExpensesPageProps {
  currentArea: string;
  areas: Area[];
}

export const ExpensesPage: React.FC<ExpensesPageProps> = ({ currentArea, areas }) => {
  const today = getTodayISO();
  const currentMonth = today.slice(0, 7);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'CLEARED'>('ALL');
  const [receiptFilter, setReceiptFilter] = useState<'ALL' | 'ATTACHED' | 'MISSING'>('ALL');
  const [verifiedFilter, setVerifiedFilter] = useState<'ALL' | 'VERIFIED' | 'UNVERIFIED'>('ALL');
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc'>('date_desc');

  // Google Sheets status & import state
  const [sheetsStatus, setSheetsStatus] = useState<GoogleSheetsStatusResult | null>(null);
  const [checkingSheets, setCheckingSheets] = useState(false);
  const [retryingSync, setRetryingSync] = useState(false);
  const [importingSheet, setImportingSheet] = useState(false);
  const [importReport, setImportReport] = useState<SheetImportReconciliation | null>(null);

  // Add/Edit Expense Modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [formDate, setFormDate] = useState(today);
  const [formCategory, setFormCategory] = useState('Travel');
  const [customCategory, setCustomCategory] = useState('');
  const [formSubcategory, setFormSubcategory] = useState('');
  const [customSubcategory, setCustomSubcategory] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formPaymentMethod, setFormPaymentMethod] = useState<PaymentMethod>('UPI');
  const [formTxRef, setFormTxRef] = useState('');
  const [formArea, setFormArea] = useState(currentArea !== 'All' ? currentArea : 'PAWAN SHAKTI');
  const [formNote, setFormNote] = useState('');
  const [pendingFiles, setPendingFiles] = useState<
    Array<{ id: string; file: File; type: ExpenseAttachmentType; previewUrl?: string }>
  >([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  // Clear / Reopen / Archive / Detail Modals
  const [clearingTarget, setClearingTarget] = useState<Expense | null>(null);
  const [clearNote, setClearNote] = useState('');
  const [clearProofFiles, setClearProofFiles] = useState<File[]>([]);
  const [clearingBusy, setClearingBusy] = useState(false);

  const [reopenTarget, setReopenTarget] = useState<Expense | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenBusy, setReopenBusy] = useState(false);

  const [archiveTarget, setArchiveTarget] = useState<Expense | null>(null);
  const [detailExpenseId, setDetailExpenseId] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const detailUploadRef = useRef<HTMLInputElement | null>(null);
  const [detailUploadType, setDetailUploadType] = useState<ExpenseAttachmentType>('RECEIPT');

  // Live Dexie Queries
  const rawExpenses = useLiveQuery(() => db.expenses.toArray(), []);
  const allExpenses = useMemo(() => rawExpenses || [], [rawExpenses]);
  const isLoading = rawExpenses === undefined;

  const rawAttachments = useLiveQuery(() => db.expense_attachments.toArray(), []) || [];
  const allAuditLogs = useLiveQuery(() => db.expense_audit_logs.reverse().toArray(), []) || [];

  const attachmentsByExpense = useMemo(() => {
    const map: Record<string, ExpenseAttachment[]> = {};
    for (const att of rawAttachments) {
      if (!map[att.expense_id]) map[att.expense_id] = [];
      map[att.expense_id].push(att);
    }
    return map;
  }, [rawAttachments]);

  const validExpenses = useMemo(() => allExpenses.filter(isValidExpenseRecord), [allExpenses]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>([...DEFAULT_EXPENSE_CATEGORIES]);
    validExpenses.forEach((e) => {
      if (e.category) set.add(String(e.category));
    });
    return [...set];
  }, [validExpenses]);

  const availableSubcategories = useMemo(() => {
    const set = new Set<string>();
    validExpenses.forEach((e) => {
      if (e.subcategory) set.add(e.subcategory);
    });
    return [...set].sort();
  }, [validExpenses]);

  const metrics = useMemo(
    () => computeExpenseMetrics(validExpenses, attachmentsByExpense, selectedMonth || currentMonth),
    [validExpenses, attachmentsByExpense, selectedMonth, currentMonth]
  );

  // Filtered + Sorted List
  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = validExpenses.filter((e) => {
      if (currentArea !== 'All' && e.area !== currentArea) return false;
      if (selectedMonth && !e.date.startsWith(selectedMonth)) return false;
      if (fromDate && e.date < fromDate) return false;
      if (toDate && e.date > toDate) return false;
      if (selectedCategory !== 'All' && e.category !== selectedCategory) return false;
      if (selectedPaymentMethod !== 'All' && (e.payment_method || 'Other') !== selectedPaymentMethod) return false;

      const st = getEffectivePaymentStatus(e);
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;

      const hasReceipt =
        Boolean(e.receipt_attached) ||
        Boolean(e.receipt_url) ||
        Boolean(e.receipt_doc_id) ||
        (attachmentsByExpense[e.id]?.length || 0) > 0;
      if (receiptFilter === 'ATTACHED' && !hasReceipt) return false;
      if (receiptFilter === 'MISSING' && hasReceipt) return false;

      if (verifiedFilter === 'VERIFIED' && !e.verified) return false;
      if (verifiedFilter === 'UNVERIFIED' && e.verified) return false;

      if (q) {
        const hay = `${e.description || ''} ${e.note || ''} ${e.category || ''} ${e.subcategory || ''} ${e.transaction_reference || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'date_asc') return a.date.localeCompare(b.date);
      if (sortBy === 'amount_desc') return expensePaise(b) - expensePaise(a);
      if (sortBy === 'amount_asc') return expensePaise(a) - expensePaise(b);
      return b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);
    });
  }, [
    validExpenses,
    currentArea,
    selectedMonth,
    fromDate,
    toDate,
    selectedCategory,
    selectedPaymentMethod,
    statusFilter,
    receiptFilter,
    verifiedFilter,
    searchQuery,
    attachmentsByExpense,
    sortBy,
  ]);

  const detailExpense = useMemo(
    () => (detailExpenseId ? validExpenses.find((e) => e.id === detailExpenseId) || null : null),
    [detailExpenseId, validExpenses]
  );

  const detailAttachments = useMemo(
    () => (detailExpenseId ? attachmentsByExpense[detailExpenseId] || [] : []),
    [detailExpenseId, attachmentsByExpense]
  );

  const detailAuditLogs = useMemo(
    () => (detailExpenseId ? allAuditLogs.filter((l) => l.expense_id === detailExpenseId) : []),
    [detailExpenseId, allAuditLogs]
  );

  useEffect(() => {
    void checkSheets();
  }, []);

  // Resolve signed URLs when detail modal opens
  useEffect(() => {
    if (!detailExpenseId || detailAttachments.length === 0) return;
    let active = true;
    Promise.all(
      detailAttachments.map(async (att) => [att.id, await getSignedAttachmentUrl(att)] as const)
    ).then((pairs) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [id, url] of pairs) {
        if (url) next[id] = url;
      }
      setSignedUrls(next);
    });
    return () => {
      active = false;
    };
  }, [detailExpenseId, detailAttachments]);

  const checkSheets = async () => {
    setCheckingSheets(true);
    try {
      const res = await ExpenseService.checkGoogleSheetsStatus();
      setSheetsStatus(res);
    } finally {
      setCheckingSheets(false);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null, type: ExpenseAttachmentType = 'RECEIPT') => {
    if (!fileList) return;
    const added: typeof pendingFiles = [];
    for (const file of Array.from(fileList)) {
      const err = await validateReceiptFile(file);
      if (err) {
        toast(err, 'error');
        continue;
      }
      const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        type,
        previewUrl,
      });
    }
    if (added.length > 0) setPendingFiles((prev) => [...prev, ...added]);
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const openCreateModal = () => {
    setEditingExpense(null);
    setFormError(null);
    setUploadProgress(null);
    setFormDate(today);
    setFormCategory('Travel');
    setCustomCategory('');
    setFormSubcategory('');
    setCustomSubcategory('');
    setFormDescription('');
    setFormAmount('');
    setFormPaymentMethod('UPI');
    setFormTxRef('');
    setFormArea(currentArea !== 'All' ? currentArea : areas[0]?.name || 'PAWAN SHAKTI');
    setFormNote('');
    setPendingFiles([]);
    setIsFormOpen(true);
  };

  const openEditModal = (exp: Expense) => {
    setEditingExpense(exp);
    setFormError(null);
    setUploadProgress(null);
    setFormDate(exp.date);
    setFormCategory(String(exp.category));
    setCustomCategory('');
    setFormSubcategory(exp.subcategory || '');
    setCustomSubcategory('');
    setFormDescription(exp.description || exp.note || '');
    setFormAmount(String(exp.amount));
    setFormPaymentMethod((exp.payment_method as PaymentMethod) || 'UPI');
    setFormTxRef(exp.transaction_reference || '');
    setFormArea(exp.area || 'PAWAN SHAKTI');
    setFormNote(exp.note || '');
    setPendingFiles([]);
    setIsFormOpen(true);
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    const parsedAmt = Number(formAmount);
    if (!Number.isFinite(parsedAmt) || parsedAmt <= 0) {
      setFormError('Enter a valid amount in INR greater than 0.');
      return;
    }
    if (!formDescription.trim()) {
      setFormError('Enter an expense description.');
      return;
    }

    const finalCategory = formCategory === '__custom__' ? customCategory.trim() : formCategory;
    if (!finalCategory) {
      setFormError('Enter a category name.');
      return;
    }
    const finalSubcategory =
      formSubcategory === '__custom__' ? customSubcategory.trim() : formSubcategory.trim();

    setIsSubmitting(true);
    try {
      if (pendingFiles.length > 0) {
        setUploadProgress(`Uploading ${pendingFiles.length} attachment(s)...`);
      }

      if (editingExpense) {
        await ExpenseService.updateExpense(editingExpense.id, {
          date: formDate,
          category: finalCategory,
          subcategory: finalSubcategory || undefined,
          description: formDescription.trim(),
          amountRupees: parsedAmt,
          paymentMethod: formPaymentMethod,
          transactionReference: formTxRef.trim() || undefined,
          area: formArea,
          note: formNote.trim() || formDescription.trim(),
        });
        if (pendingFiles.length > 0) {
          await ExpenseService.uploadAttachments(
            editingExpense.id,
            pendingFiles.map((p) => ({ file: p.file, type: p.type }))
          );
        }
        toast('Expense updated.', 'success');
      } else {
        await ExpenseService.createExpense({
          date: formDate,
          category: finalCategory,
          subcategory: finalSubcategory || undefined,
          description: formDescription.trim(),
          amountRupees: parsedAmt,
          paymentMethod: formPaymentMethod,
          transactionReference: formTxRef.trim() || undefined,
          area: formArea,
          note: formNote.trim() || undefined,
          files: pendingFiles.map((p) => ({ file: p.file, type: p.type })),
        });
        toast('Expense saved as PENDING.', 'success');
      }

      pendingFiles.forEach((p) => p.previewUrl && URL.revokeObjectURL(p.previewUrl));
      setPendingFiles([]);
      setIsFormOpen(false);
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save expense.');
    } finally {
      setUploadProgress(null);
      setIsSubmitting(false);
    }
  };

  const handleConfirmClear = async () => {
    if (!clearingTarget || clearingBusy) return;
    setClearingBusy(true);
    try {
      await ExpenseService.clearExpense(clearingTarget.id, {
        clearanceNote: clearNote.trim() || undefined,
        proofFiles: clearProofFiles,
      });
      toast(`Cleared ${formatInrExact(expensePaise(clearingTarget))}.`, 'success');
      setClearingTarget(null);
      setClearNote('');
      setClearProofFiles([]);
    } catch (err: any) {
      toast(err?.message || 'Could not clear expense.', 'error');
    } finally {
      setClearingBusy(false);
    }
  };

  const handleConfirmReopen = async () => {
    if (!reopenTarget || reopenBusy) return;
    if (!reopenReason.trim()) {
      toast('Audit reason is required to reopen a cleared expense.', 'error');
      return;
    }
    setReopenBusy(true);
    try {
      await ExpenseService.reopenExpense(reopenTarget.id, reopenReason.trim());
      toast('Expense reopened to PENDING with audit entry.', 'info');
      setReopenTarget(null);
      setReopenReason('');
    } catch (err: any) {
      toast(err?.message || 'Could not reopen expense.', 'error');
    } finally {
      setReopenBusy(false);
    }
  };

  const handleRetryAllSheets = async () => {
    setRetryingSync(true);
    try {
      const res = await ExpenseService.retryPendingSheetSyncs();
      if (res.attempted === 0) toast('All expenses are already synced.', 'info');
      else if (res.failed === 0) toast(`Synced ${res.synced} expense(s) to Google Sheets.`, 'success');
      else toast(`Synced ${res.synced}, ${res.failed} failed — check Google Sheets connection.`, 'error');
    } finally {
      setRetryingSync(false);
    }
  };

  const handleImportSheet = async () => {
    setImportingSheet(true);
    try {
      const res = await ExpenseService.importFromGoogleSheets();
      if (!res.success) {
        toast(res.error || 'Google Sheets import unavailable.', 'error');
        return;
      }
      if (res.backupRows) {
        const blob = new Blob([JSON.stringify(res.backupRows, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pawan-expenses-sheet-backup-${today}.json`;
        a.click();
        URL.revokeObjectURL(url);
      }
      if (res.report) {
        setImportReport(res.report);
        toast(`Imported ${res.report.recordsImported} records from Google Sheets.`, 'success');
      }
    } finally {
      setImportingSheet(false);
    }
  };

  const handleExportCsv = () => {
    const csv = expensesToCsv(filteredExpenses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `yashwanth-hub-expenses-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const derivedParts = deriveExpenseDateParts(formDate);

  return (
    <div className="space-y-6 pb-12 print:space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 print:hidden">
        <SectionHeader
          index="05"
          eyebrow="Finance & Reimbursements"
          title="Expense Manager"
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print Report</span>
          </Button>
          <Button variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add Expense</span>
          </Button>
        </div>
      </div>

      {/* Google Sheets Synchronization Banner */}
      <Panel className="space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Sheet className="w-4 h-4 text-[var(--hub-accent)] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-[var(--hub-ink)]">Google Sheets Sync</span>
                {sheetsStatus?.success ? (
                  <Badge tone="success">
                    Connected · {sheetsStatus.tabTitle} ({sheetsStatus.authMethod})
                  </Badge>
                ) : (
                  <Badge tone="warning">
                    {checkingSheets ? 'Checking…' : 'Not Connected'}
                  </Badge>
                )}
                {metrics.syncFailedCount > 0 && (
                  <Badge tone="danger">{metrics.syncFailedCount} Sync Failed</Badge>
                )}
              </div>
              <p className="text-xs text-[var(--hub-muted)] mt-0.5 break-all">
                Target Sheet: <span className="font-mono">{EXPENSE_SPREADSHEET_ID}</span> (gid=584435399)
                {sheetsStatus?.error ? ` — ${sheetsStatus.error}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => void checkSheets()} disabled={checkingSheets}>
              <RefreshCw className={`w-3.5 h-3.5 ${checkingSheets ? 'animate-spin' : ''}`} />
              <span>Check Connection</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleRetryAllSheets()} disabled={retryingSync}>
              <RefreshCw className={`w-3.5 h-3.5 ${retryingSync ? 'animate-spin' : ''}`} />
              <span>Sync / Retry</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={() => void handleImportSheet()} disabled={importingSheet}>
              <Download className="w-3.5 h-3.5" />
              <span>{importingSheet ? 'Importing…' : 'Import Sheet'}</span>
            </Button>
          </div>
        </div>

        {sheetsStatus && !sheetsStatus.success && sheetsStatus.setupInstructions && (
          <ul className="text-xs text-[var(--hub-muted)] list-disc pl-5 space-y-0.5 border-t border-[var(--hub-line)] pt-2">
            {sheetsStatus.setupInstructions.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}

        {importReport && (
          <div className="rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[var(--hub-ink)]">Historical Import Reconciliation Report</span>
              <button type="button" onClick={() => setImportReport(null)} className="text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="font-mono text-[11px] text-[var(--hub-muted)]">
              Discovered: {importReport.rowsDiscovered} · Imported: {importReport.recordsImported} · Duplicates skipped: {importReport.duplicatesSkipped} · Invalid: {importReport.invalidRows.length} · Cleared: {formatInrExact(importReport.clearedTotalPaise)} · Pending: {formatInrExact(importReport.pendingTotalPaise)} · Receipts: {importReport.withReceiptsCount}/{importReport.withReceiptsCount + importReport.withoutReceiptsCount}
            </p>
          </div>
        )}
      </Panel>

      {/* Dashboard KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--hub-muted)]">Total Expenses</div>
          <div className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">
            {formatInrExact(metrics.totalPaise)}
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">{metrics.recordCount} records</div>
        </Panel>

        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300">Cleared</div>
          <div className="mt-1 font-display text-xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
            {formatInrExact(metrics.clearedPaise)}
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">{metrics.clearedCount} bills</div>
        </Panel>

        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--hub-amber)]">Pending</div>
          <div className="mt-1 font-display text-xl font-bold text-[var(--hub-amber)] tabular-nums">
            {formatInrExact(metrics.pendingPaise)}
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">{metrics.pendingCount} awaiting clear</div>
        </Panel>

        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--hub-muted)]">
            {selectedMonth || currentMonth} Spend
          </div>
          <div className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">
            {formatInrExact(metrics.monthlyPaise)}
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">Monthly total</div>
        </Panel>

        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--hub-muted)]">Receipt Coverage</div>
          <div className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">
            {metrics.receiptCoveragePct}%
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">
            {metrics.receiptCoveredCount} / {metrics.recordCount} attached
          </div>
        </Panel>

        <Panel className="p-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--hub-muted)]">Unverified</div>
          <div className="mt-1 font-display text-xl font-bold text-[var(--hub-ink)] tabular-nums">
            {metrics.unverifiedCount}
          </div>
          <div className="text-[11px] text-[var(--hub-muted)] mt-0.5">Need review</div>
        </Panel>
      </div>

      {/* Category & Payment Method Breakdown */}
      {metrics.recordCount > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel className="lg:col-span-7 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--hub-muted)]">
              <PieChart className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
              <span>Category-wise Expenditure</span>
            </div>
            <div className="space-y-2">
              {metrics.byCategory.slice(0, 6).map((cat) => {
                const pct = metrics.totalPaise > 0 ? Math.round((cat.paise / metrics.totalPaise) * 100) : 0;
                return (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-[var(--hub-ink)]">
                        {cat.category} <span className="text-[var(--hub-muted)]">({cat.count})</span>
                      </span>
                      <span className="font-mono font-semibold text-[var(--hub-ink)]">
                        {formatInrExact(cat.paise)} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--hub-line)] overflow-hidden">
                      <div className="h-full bg-[var(--hub-accent)]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel className="lg:col-span-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[var(--hub-muted)]">
              <IndianRupee className="w-3.5 h-3.5 text-[var(--hub-accent)]" />
              <span>Payment Method Breakdown</span>
            </div>
            <dl className="divide-y divide-[var(--hub-line)] text-xs">
              {metrics.byPaymentMethod.map((pm) => (
                <div key={pm.method} className="py-2 flex items-center justify-between gap-2">
                  <dt className="font-medium text-[var(--hub-ink)]">
                    {pm.method} <span className="text-[var(--hub-muted)]">({pm.count})</span>
                  </dt>
                  <dd className="font-mono font-semibold text-[var(--hub-ink)]">{formatInrExact(pm.paise)}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      )}

      {/* Search & Filters */}
      <Panel className="space-y-3 print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--hub-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search description, category, tx ref…"
              aria-label="Search expenses"
              className="w-full pl-8 pr-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-[var(--hub-muted)] shrink-0" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              aria-label="Filter by month"
              className="flex-1 px-2.5 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
            />
            {selectedMonth && (
              <button
                type="button"
                onClick={() => setSelectedMonth('')}
                className="text-xs text-[var(--hub-muted)] hover:text-[var(--hub-ink)] px-1.5 cursor-pointer"
                title="Show all months"
              >
                All
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="w-full px-2 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
            />
            <span className="text-xs text-[var(--hub-muted)]">–</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="w-full px-2 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            aria-label="Sort expenses"
            className="px-2.5 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="date_desc">Sort: Newest Date</option>
            <option value="date_asc">Sort: Oldest Date</option>
            <option value="amount_desc">Sort: Highest Amount</option>
            <option value="amount_asc">Sort: Lowest Amount</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by category"
            className="px-2.5 py-1.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="All">All Categories</option>
            {availableCategories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={selectedPaymentMethod}
            onChange={(e) => setSelectedPaymentMethod(e.target.value)}
            aria-label="Filter by payment method"
            className="px-2.5 py-1.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="All">All Payment Methods</option>
            {EXPENSE_PAYMENT_METHODS.map((pm) => (
              <option key={pm} value={pm}>{pm}</option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            aria-label="Filter by payment status"
            className="px-2.5 py-1.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="ALL">All Statuses (Pending + Cleared)</option>
            <option value="PENDING">PENDING only</option>
            <option value="CLEARED">CLEARED only</option>
          </select>

          <select
            value={receiptFilter}
            onChange={(e) => setReceiptFilter(e.target.value as any)}
            aria-label="Filter by receipt"
            className="px-2.5 py-1.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="ALL">All Receipts</option>
            <option value="ATTACHED">Receipt Attached</option>
            <option value="MISSING">Needs Receipt</option>
          </select>

          <select
            value={verifiedFilter}
            onChange={(e) => setVerifiedFilter(e.target.value as any)}
            aria-label="Filter by verification"
            className="px-2.5 py-1.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-xs text-[var(--hub-ink)]"
          >
            <option value="ALL">All Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="UNVERIFIED">Unverified</option>
          </select>
        </div>
      </Panel>

      {/* Expense List Table */}
      <Panel className="p-0 overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3" aria-hidden="true">
            <div className="hub-skeleton h-10 rounded" />
            <div className="hub-skeleton h-10 rounded" />
            <div className="hub-skeleton h-10 rounded" />
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <IndianRupee className="w-8 h-8 text-[var(--hub-muted)] mx-auto opacity-60" />
            <h3 className="font-display text-base font-semibold text-[var(--hub-ink)]">No expense records match</h3>
            <p className="text-xs text-[var(--hub-muted)] max-w-md mx-auto">
              Add a new expense with a bill or receipt, or import your existing Google Sheet records.
            </p>
            <Button variant="primary" size="sm" onClick={openCreateModal}>
              <Plus className="w-4 h-4" />
              <span>Add Expense</span>
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--hub-line)] bg-[var(--hub-bg)] font-mono text-[10px] uppercase tracking-wider text-[var(--hub-muted)]">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Description</th>
                  <th className="py-3 px-3 text-right">Amount</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-3">Receipt</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Verified</th>
                  <th className="py-3 px-4 text-right print:hidden">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--hub-line)]">
                {filteredExpenses.map((exp) => {
                  const st = getEffectivePaymentStatus(exp);
                  const atts = attachmentsByExpense[exp.id] || [];
                  const hasReceipt = Boolean(exp.receipt_attached || exp.receipt_url || atts.length > 0);
                  return (
                    <tr key={exp.id} className="hover:bg-[var(--hub-bg)]/60 transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap font-mono text-[var(--hub-ink)]">
                        {formatShortDate(exp.date)}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="font-medium text-[var(--hub-ink)]">{exp.category}</div>
                        {exp.subcategory && (
                          <div className="text-[10px] text-[var(--hub-muted)]">{exp.subcategory}</div>
                        )}
                      </td>
                      <td className="py-3 px-3 max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => setDetailExpenseId(exp.id)}
                          className="text-left font-medium text-[var(--hub-ink)] hover:text-[var(--hub-accent)] hover:underline cursor-pointer line-clamp-2"
                        >
                          {exp.description || exp.note}
                        </button>
                        {exp.google_sheet_sync_status === 'FAILED' && (
                          <div className="mt-1">
                            <Badge tone="danger">SYNC FAILED</Badge>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap font-mono font-semibold text-[var(--hub-ink)]">
                        {formatInrExact(expensePaise(exp))}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap font-mono text-[var(--hub-muted)]">
                        {exp.payment_method || 'UPI'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {hasReceipt ? (
                          <button
                            type="button"
                            onClick={() => setDetailExpenseId(exp.id)}
                            className="inline-flex items-center gap-1 text-[var(--hub-accent)] hover:underline cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{atts.length > 0 ? `${atts.length} file${atts.length > 1 ? 's' : ''}` : 'Attached'}</span>
                          </button>
                        ) : (
                          <Badge tone="warning">NEEDS RECEIPT</Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {st === 'CLEARED' ? (
                          <Badge tone="success">
                            <CheckCircle2 className="w-3 h-3" />
                            CLEARED
                          </Badge>
                        ) : (
                          <Badge tone="warning">
                            <Clock className="w-3 h-3" />
                            PENDING
                          </Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void ExpenseService.toggleVerified(exp.id)}
                          className="cursor-pointer"
                          title="Toggle verification status"
                        >
                          {exp.verified ? (
                            <Badge tone="accent">
                              <ShieldCheck className="w-3 h-3" />
                              VERIFIED
                            </Badge>
                          ) : (
                            <Badge tone="neutral">
                              <ShieldAlert className="w-3 h-3" />
                              UNVERIFIED
                            </Badge>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right print:hidden">
                        <div className="inline-flex items-center gap-1">
                          {st === 'PENDING' ? (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => {
                                setClearingTarget(exp);
                                setClearNote('');
                                setClearProofFiles([]);
                              }}
                            >
                              Clear
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setReopenTarget(exp);
                                setReopenReason('');
                              }}
                              title="Reopen cleared expense with audit reason"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </Button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDetailExpenseId(exp.id)}
                            className="p-1.5 rounded text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
                            aria-label="Inspect expense details and proofs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            className="p-1.5 rounded text-[var(--hub-muted)] hover:text-[var(--hub-ink)] cursor-pointer"
                            aria-label="Edit expense"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setArchiveTarget(exp)}
                            className="p-1.5 rounded text-[var(--hub-muted)] hover:text-[var(--hub-red)] cursor-pointer"
                            aria-label="Archive expense"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {/* Add / Edit Expense Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => !isSubmitting && setIsFormOpen(false)}
        title={editingExpense ? 'Edit Expense' : 'Add Expense'}
      >
        <form onSubmit={handleSaveExpense} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-[var(--hub-radius-sm)] border border-[var(--hub-red)]/40 bg-[var(--hub-red)]/10 text-[var(--hub-red)] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Date</span>
              <input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              />
              {derivedParts.day && (
                <span className="font-mono text-[10px] text-[var(--hub-muted)] block">
                  Derived: {derivedParts.day}, {derivedParts.month} {derivedParts.year}
                </span>
              )}
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Amount (₹ INR)</span>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="0.00"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)] font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Category</span>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                {availableCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
                <option value="__custom__">+ Create new category…</option>
              </select>
              {formCategory === '__custom__' && (
                <input
                  type="text"
                  placeholder="Enter new category"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
                />
              )}
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Subcategory (Optional)</span>
              <select
                value={formSubcategory}
                onChange={(e) => setFormSubcategory(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                <option value="">None</option>
                {availableSubcategories.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
                <option value="__custom__">+ Create new subcategory…</option>
              </select>
              {formSubcategory === '__custom__' && (
                <input
                  type="text"
                  placeholder="Enter new subcategory"
                  value={customSubcategory}
                  onChange={(e) => setCustomSubcategory(e.target.value)}
                  className="mt-1.5 w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
                />
              )}
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold text-[var(--hub-muted)]">Description</span>
            <input
              type="text"
              required
              placeholder="e.g. Auto fare to workshop / N52 magnets parcel"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Payment Method</span>
              <select
                value={formPaymentMethod}
                onChange={(e) => setFormPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                {EXPENSE_PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>{pm}</option>
                ))}
              </select>
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Transaction Ref (Optional)</span>
              <input
                type="text"
                placeholder="UPI / UTR / Invoice #"
                value={formTxRef}
                onChange={(e) => setFormTxRef(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)] font-mono"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Workspace</span>
              <select
                value={formArea}
                onChange={(e) => setFormArea(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              >
                {areas.map((a) => (
                  <option key={a.id} value={a.name}>{a.name}</option>
                ))}
                <option value="Personal">Personal</option>
              </select>
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold text-[var(--hub-muted)]">Additional Notes (Optional)</span>
            <textarea
              rows={2}
              placeholder="Optional reimbursement context..."
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
            />
          </label>

          {/* Drag-and-drop & Mobile Camera Upload */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesSelected(e.dataTransfer.files, 'RECEIPT');
            }}
            className={`rounded-[var(--hub-radius)] border-2 border-dashed p-4 text-center space-y-2 transition-colors ${
              isDragging
                ? 'border-[var(--hub-accent)] bg-[var(--hub-accent)]/10'
                : 'border-[var(--hub-line)] bg-[var(--hub-bg)]'
            }`}
          >
            <p className="text-[var(--hub-ink)] font-medium">
              Drag &amp; drop bills, invoices, or payment screenshots (JPG, PNG, WEBP, PDF)
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-3.5 h-3.5" />
                <span>Choose Files</span>
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => cameraInputRef.current?.click()}>
                <Camera className="w-3.5 h-3.5" />
                <span>Camera Photo</span>
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files, 'RECEIPT')}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleFilesSelected(e.target.files, 'RECEIPT')}
            />

            {pendingFiles.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-left">
                {pendingFiles.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 p-2 rounded border border-[var(--hub-line)] bg-[var(--hub-surface)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {item.previewUrl ? (
                        <img src={item.previewUrl} alt="" className="w-8 h-8 rounded object-cover shrink-0" />
                      ) : (
                        <FileText className="w-5 h-5 text-[var(--hub-accent)] shrink-0" />
                      )}
                      <span className="truncate text-[var(--hub-ink)]">{item.file.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <select
                        value={item.type}
                        onChange={(e) =>
                          setPendingFiles((prev) =>
                            prev.map((p) => (p.id === item.id ? { ...p, type: e.target.value as ExpenseAttachmentType } : p))
                          )
                        }
                        aria-label="Attachment type"
                        className="px-1.5 py-1 rounded border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[10px]"
                      >
                        <option value="RECEIPT">RECEIPT</option>
                        <option value="INVOICE">INVOICE</option>
                        <option value="PAYMENT_PROOF">PAYMENT PROOF</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => removePendingFile(item.id)}
                        className="p-1 text-[var(--hub-muted)] hover:text-[var(--hub-red)] cursor-pointer"
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {uploadProgress && (
            <p className="font-mono text-[11px] text-[var(--hub-accent)]">{uploadProgress}</p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hub-line)]">
            <Button type="button" variant="ghost" size="sm" onClick={() => setIsFormOpen(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : editingExpense ? 'Update Expense' : 'Save Expense'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clear Bill / Payment Modal */}
      <Modal
        isOpen={Boolean(clearingTarget)}
        onClose={() => !clearingBusy && setClearingTarget(null)}
        title="Confirm Bill / Reimbursement Clearance"
      >
        {clearingTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] space-y-1">
              <div className="font-display text-lg font-bold text-[var(--hub-ink)]">
                {formatInrExact(expensePaise(clearingTarget))}
              </div>
              <div className="text-[var(--hub-ink)] font-medium">{clearingTarget.description || clearingTarget.note}</div>
              <div className="font-mono text-[11px] text-[var(--hub-muted)]">
                {clearingTarget.date} · {clearingTarget.category} · {clearingTarget.payment_method || 'UPI'}
              </div>
            </div>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Clearance Reference / Note (Optional)</span>
              <input
                type="text"
                placeholder="e.g. Reimbursed via NEFT / UTR #..."
                value={clearNote}
                onChange={(e) => setClearNote(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              />
            </label>

            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Upload Payment / Clearance Proof (Optional)</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => setClearProofFiles(Array.from(e.target.files || []))}
                className="w-full text-[var(--hub-muted)]"
              />
            </label>

            <p className="text-[11px] text-[var(--hub-muted)]">
              This will set <span className="font-mono">PAYMENT STATUS = CLEARED</span>,{' '}
              <span className="font-mono">CHECK MARK = TRUE</span>, record timestamp &amp; actor, and sync to Google Sheets.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hub-line)]">
              <Button variant="ghost" size="sm" onClick={() => setClearingTarget(null)} disabled={clearingBusy}>
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={() => void handleConfirmClear()} disabled={clearingBusy}>
                {clearingBusy ? 'Clearing…' : 'Confirm & Mark CLEARED'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reopen Cleared Expense Modal */}
      <Modal
        isOpen={Boolean(reopenTarget)}
        onClose={() => !reopenBusy && setReopenTarget(null)}
        title="Reopen Cleared Expense"
      >
        {reopenTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[var(--hub-ink)]">
              Reopening <strong>{reopenTarget.description || reopenTarget.note}</strong> ({formatInrExact(expensePaise(reopenTarget))}) will set{' '}
              <span className="font-mono">PAYMENT STATUS = PENDING</span> and <span className="font-mono">CHECK MARK = FALSE</span>.
            </p>
            <label className="space-y-1 block">
              <span className="font-semibold text-[var(--hub-muted)]">Audit Reason (Required)</span>
              <textarea
                rows={2}
                required
                placeholder="Explain why this cleared payment is being reopened..."
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                className="w-full px-3 py-2 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[var(--hub-ink)]"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hub-line)]">
              <Button variant="ghost" size="sm" onClick={() => setReopenTarget(null)} disabled={reopenBusy}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleConfirmReopen()} disabled={reopenBusy}>
                {reopenBusy ? 'Reopening…' : 'Reopen & Log Audit'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Detail, Evidence & Audit Modal */}
      <Modal
        isOpen={Boolean(detailExpense)}
        onClose={() => setDetailExpenseId(null)}
        title="Expense Details, Evidence & Audit Trail"
      >
        {detailExpense && (
          <div className="space-y-4 text-xs max-h-[75vh] overflow-y-auto pr-1">
            <div className="p-3 rounded-[var(--hub-radius-sm)] border border-[var(--hub-line)] bg-[var(--hub-bg)] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg font-bold text-[var(--hub-ink)]">
                  {formatInrExact(expensePaise(detailExpense))}
                </span>
                <Badge tone={getEffectivePaymentStatus(detailExpense) === 'CLEARED' ? 'success' : 'warning'}>
                  {getEffectivePaymentStatus(detailExpense)}
                </Badge>
              </div>
              <div className="font-medium text-[var(--hub-ink)]">{detailExpense.description || detailExpense.note}</div>
              <div className="font-mono text-[11px] text-[var(--hub-muted)]">
                ID: {detailExpense.id} · Date: {detailExpense.date} · {detailExpense.category}
                {detailExpense.subcategory ? ` / ${detailExpense.subcategory}` : ''} · {detailExpense.payment_method || 'UPI'}
              </div>
              {detailExpense.cleared_at && (
                <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  Cleared at {detailExpense.cleared_at} by {detailExpense.cleared_by}
                </div>
              )}
              {detailExpense.google_sheet_row && (
                <div className="font-mono text-[11px] text-[var(--hub-muted)]">
                  Google Sheet Row #{detailExpense.google_sheet_row} · Sync: {detailExpense.google_sheet_sync_status}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--hub-ink)]">Uploaded Evidence ({detailAttachments.length})</span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={detailUploadType}
                    onChange={(e) => setDetailUploadType(e.target.value as ExpenseAttachmentType)}
                    className="px-2 py-1 rounded border border-[var(--hub-line)] bg-[var(--hub-bg)] text-[10px]"
                  >
                    <option value="RECEIPT">Bill / Receipt</option>
                    <option value="INVOICE">Invoice</option>
                    <option value="PAYMENT_PROOF">Payment Proof</option>
                    <option value="CLEARANCE_PROOF">Clearance Proof</option>
                  </select>
                  <Button type="button" variant="secondary" size="sm" onClick={() => detailUploadRef.current?.click()}>
                    <Upload className="w-3 h-3" />
                    <span>Add Proof</span>
                  </Button>
                  <input
                    ref={detailUploadRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      if (files.length === 0) return;
                      try {
                        await ExpenseService.uploadAttachments(
                          detailExpense.id,
                          files.map((file) => ({ file, type: detailUploadType }))
                        );
                        toast('Attachment added.', 'success');
                      } catch (err: any) {
                        toast(err?.message || 'Upload failed.', 'error');
                      }
                    }}
                  />
                </div>
              </div>

              {detailAttachments.length === 0 ? (
                <p className="text-[var(--hub-muted)]">No attachments uploaded yet.</p>
              ) : (
                <ul className="space-y-2">
                  {detailAttachments.map((att) => {
                    const url = signedUrls[att.id];
                    return (
                      <li
                        key={att.id}
                        className="p-2.5 rounded border border-[var(--hub-line)] bg-[var(--hub-surface)] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <Badge tone={att.attachment_type === 'CLEARANCE_PROOF' || att.attachment_type === 'PAYMENT_PROOF' ? 'success' : 'neutral'}>
                              {att.attachment_type}
                            </Badge>
                            <span className="font-medium text-[var(--hub-ink)] truncate">{att.original_filename}</span>
                          </div>
                          <div className="font-mono text-[10px] text-[var(--hub-muted)] mt-0.5">
                            {Math.round(att.file_size / 1024)} KB · {att.uploaded_at.slice(0, 10)}
                          </div>
                        </div>
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--hub-accent)] hover:underline shrink-0"
                          >
                            <span>Preview</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-[var(--hub-ink)] block">Audit History ({detailAuditLogs.length})</span>
              {detailAuditLogs.length === 0 ? (
                <p className="text-[var(--hub-muted)]">No audit events yet.</p>
              ) : (
                <ul className="divide-y divide-[var(--hub-line)] border border-[var(--hub-line)] rounded">
                  {detailAuditLogs.map((log) => (
                    <li key={log.id} className="p-2 space-y-0.5">
                      <div className="flex justify-between font-mono text-[10px]">
                        <span className="font-semibold text-[var(--hub-ink)]">{log.action}</span>
                        <span className="text-[var(--hub-muted)]">{log.created_at.slice(0, 19).replace('T', ' ')}</span>
                      </div>
                      {log.reason && <p className="text-[11px] text-[var(--hub-muted)]">{log.reason}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Archive Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (!archiveTarget) return;
          await ExpenseService.archiveExpense(archiveTarget.id);
          toast('Expense archived (historical record preserved).', 'info');
          setArchiveTarget(null);
        }}
        title="Archive Expense?"
        message="This archives the expense from active totals while preserving historical audit logs and avoiding permanent Google Sheet deletion."
        confirmLabel="Archive"
      />
    </div>
  );
};
