import { db } from '../db';
import { getSupabaseClient } from '../lib/supabase';
import { SupabaseAuthService } from './auth/supabaseAuthService';
import { generateId } from '../lib/utils';
import {
  clearExpenseTransition,
  fromPaise,
  reopenExpenseTransition,
  toPaise,
  type SheetImportReconciliation,
} from '../lib/expensesEngine';
import type {
  Expense,
  ExpenseAttachment,
  ExpenseAttachmentType,
  ExpenseAuditLog,
  PaymentMethod,
} from '../types';

export const EXPENSE_RECEIPTS_BUCKET = 'expense-receipts';
export const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
export const MAX_RECEIPT_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export interface GoogleSheetsStatusResult {
  success: boolean;
  configured: boolean;
  authMethod?: 'oauth' | 'service_account' | 'none';
  tabTitle?: string;
  spreadsheetTitle?: string;
  headerRowNumber?: number;
  totalRowsRead?: number;
  error?: string;
  setupInstructions?: string[];
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

async function writeAudit(
  expenseId: string,
  action: string,
  previousValue: Record<string, unknown> | null,
  newValue: Record<string, unknown> | null,
  reason?: string
): Promise<ExpenseAuditLog> {
  const entry: ExpenseAuditLog = {
    id: generateId(),
    expense_id: expenseId,
    action,
    previous_value: previousValue,
    new_value: newValue,
    reason,
    created_at: new Date().toISOString(),
  };
  await db.expense_audit_logs.put(entry);
  const client = getSupabaseClient();
  const userId = SupabaseAuthService.getState().user?.id;
  if (client && userId) {
    void client
      .from('expense_audit_logs')
      .insert({ ...entry, user_id: userId })
      .then(() => undefined, () => undefined);
  }
  return entry;
}

export async function validateReceiptFile(file: File): Promise<string | null> {
  if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.type)) {
    return `Unsupported file type "${file.type || file.name}". Allowed: JPG, JPEG, PNG, WEBP, PDF.`;
  }
  if (file.size > MAX_RECEIPT_FILE_BYTES) {
    return `"${file.name}" exceeds the 15 MB limit.`;
  }
  return null;
}

export async function getSignedAttachmentUrl(att: ExpenseAttachment): Promise<string | null> {
  if (att.storage_path && !att.storage_path.startsWith('local://')) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data } = await client.storage
          .from(EXPENSE_RECEIPTS_BUCKET)
          .createSignedUrl(att.storage_path, 3600);
        if (data?.signedUrl) return data.signedUrl;
      } catch {
        // fall back to local preview if offline
      }
    }
  }
  return att.local_data_url || null;
}

export class ExpenseService {
  public static async createExpense(input: {
    date: string;
    category: string;
    subcategory?: string;
    description: string;
    amountRupees: number;
    paymentMethod: PaymentMethod;
    transactionReference?: string;
    area: string;
    note?: string;
    files?: Array<{ file: File; type: ExpenseAttachmentType }>;
  }): Promise<{ expense: Expense; attachments: ExpenseAttachment[] }> {
    const now = new Date().toISOString();
    const paise = toPaise(input.amountRupees);
    if (paise <= 0) throw new Error('Amount must be greater than zero.');

    const desc = input.description.trim();
    if (!desc) throw new Error('Description is required.');

    const expenseId = generateId();
    const expense: Expense = {
      id: expenseId,
      amount: fromPaise(paise),
      amount_paise: paise,
      currency: 'INR',
      category: input.category.trim() || 'Other',
      subcategory: input.subcategory?.trim() || undefined,
      area: input.area || 'PAWAN SHAKTI',
      description: desc,
      note: input.note?.trim() ? `${desc}\n${input.note.trim()}` : desc,
      date: input.date,
      payment_method: input.paymentMethod,
      transaction_reference: input.transactionReference?.trim() || undefined,
      payment_status: 'PENDING',
      check_mark: false,
      receipt_attached: Boolean(input.files && input.files.length > 0),
      verified: false,
      source: 'USER_ENTERED',
      created_by: SupabaseAuthService.getState().user?.email || 'Local User',
      status: 'active',
      google_sheet_sync_status: 'PENDING',
      created_at: now,
      updated_at: now,
    };

    await db.expenses.put(expense);
    await writeAudit(expenseId, 'CREATED', null, {
      amount: expense.amount,
      category: expense.category,
      payment_status: 'PENDING',
      date: expense.date,
    });

    let attachments: ExpenseAttachment[] = [];
    if (input.files && input.files.length > 0) {
      attachments = await this.uploadAttachments(expenseId, input.files);
    }

    // Background non-blocking Google Sheets sync
    const refreshed = (await db.expenses.get(expenseId)) || expense;
    void this.syncExpenseToSheets(refreshed.id);

    return { expense: refreshed, attachments };
  }

  public static async updateExpense(
    expenseId: string,
    patch: {
      date?: string;
      category?: string;
      subcategory?: string;
      description?: string;
      amountRupees?: number;
      paymentMethod?: PaymentMethod;
      transactionReference?: string;
      area?: string;
      note?: string;
    }
  ): Promise<Expense> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) throw new Error('Expense not found.');

    const now = new Date().toISOString();
    const nextPaise =
      typeof patch.amountRupees === 'number' ? toPaise(patch.amountRupees) : existing.amount_paise ?? toPaise(existing.amount);
    if (nextPaise <= 0) throw new Error('Amount must be greater than zero.');

    const nextDesc = patch.description !== undefined ? patch.description.trim() : existing.description || existing.note;
    const updated: Expense = {
      ...existing,
      date: patch.date ?? existing.date,
      category: patch.category?.trim() || existing.category,
      subcategory: patch.subcategory !== undefined ? patch.subcategory.trim() || undefined : existing.subcategory,
      description: nextDesc,
      note: patch.note !== undefined ? patch.note.trim() || nextDesc : nextDesc,
      amount: fromPaise(nextPaise),
      amount_paise: nextPaise,
      payment_method: patch.paymentMethod ?? existing.payment_method,
      transaction_reference:
        patch.transactionReference !== undefined ? patch.transactionReference.trim() || undefined : existing.transaction_reference,
      area: patch.area ?? existing.area,
      google_sheet_sync_status: 'PENDING',
      sync_error: undefined,
      updated_at: now,
    };

    await db.expenses.put(updated);
    await writeAudit(
      expenseId,
      'UPDATED',
      { amount: existing.amount, category: existing.category, description: existing.description || existing.note },
      { amount: updated.amount, category: updated.category, description: updated.description }
    );
    void this.syncExpenseToSheets(expenseId);
    return updated;
  }

  public static async uploadAttachments(
    expenseId: string,
    items: Array<{ file: File; type: ExpenseAttachmentType }>
  ): Promise<ExpenseAttachment[]> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) throw new Error('Expense not found.');

    const client = getSupabaseClient();
    const userId = SupabaseAuthService.getState().user?.id;
    const saved: ExpenseAttachment[] = [];

    for (const item of items) {
      const err = await validateReceiptFile(item.file);
      if (err) throw new Error(err);

      const attId = generateId();
      const safeName = item.file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      let storagePath = `local://${expenseId}/${attId}-${safeName}`;
      let localDataUrl: string | undefined;

      // Always keep a compact local preview for images when small, or read when offline
      if (item.file.type.startsWith('image/') && item.file.size <= 3_500_000) {
        localDataUrl = await fileToDataUrl(item.file).catch(() => undefined);
      }

      if (client && userId) {
        const cloudPath = `${userId}/${expenseId}/${attId}-${safeName}`;
        const { error } = await client.storage
          .from(EXPENSE_RECEIPTS_BUCKET)
          .upload(cloudPath, item.file, { contentType: item.file.type, upsert: false });
        if (!error) {
          storagePath = cloudPath;
          await client
            .from('expense_attachments')
            .insert({
              id: attId,
              expense_id: expenseId,
              user_id: userId,
              storage_path: storagePath,
              original_filename: item.file.name,
              mime_type: item.file.type,
              file_size: item.file.size,
              attachment_type: item.type,
              uploaded_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .then(() => undefined, () => undefined);
        } else if (!localDataUrl) {
          localDataUrl = await fileToDataUrl(item.file).catch(() => undefined);
        }
      } else if (!localDataUrl) {
        localDataUrl = await fileToDataUrl(item.file).catch(() => undefined);
      }

      const now = new Date().toISOString();
      const record: ExpenseAttachment = {
        id: attId,
        expense_id: expenseId,
        storage_path: storagePath,
        original_filename: item.file.name,
        mime_type: item.file.type,
        file_size: item.file.size,
        attachment_type: item.type,
        local_data_url: localDataUrl,
        uploaded_at: now,
        updated_at: now,
      };
      await db.expense_attachments.put(record);
      saved.push(record);
    }

    const receiptRef = saved[0]?.storage_path || existing.receipt_url;
    await db.expenses.update(expenseId, {
      receipt_attached: true,
      receipt_url: existing.receipt_url || receiptRef,
      receipt_doc_id: existing.receipt_doc_id || saved[0]?.id,
      google_sheet_sync_status: 'PENDING',
      updated_at: new Date().toISOString(),
    });

    await writeAudit(expenseId, 'ATTACHMENT_ADDED', null, {
      count: saved.length,
      types: saved.map((s) => s.attachment_type),
      filenames: saved.map((s) => s.original_filename),
    });

    void this.syncExpenseToSheets(expenseId);
    return saved;
  }

  public static async clearExpense(
    expenseId: string,
    opts: {
      clearanceNote?: string;
      proofFiles?: File[];
    } = {}
  ): Promise<Expense> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) throw new Error('Expense not found.');

    const actor = SupabaseAuthService.getState().user?.email || 'Yashwanth (Local)';
    const cleared = clearExpenseTransition(existing, {
      clearedBy: actor,
      clearanceNote: opts.clearanceNote,
    });

    await db.expenses.put(cleared);
    if (opts.proofFiles && opts.proofFiles.length > 0) {
      await this.uploadAttachments(
        expenseId,
        opts.proofFiles.map((file) => ({ file, type: 'CLEARANCE_PROOF' as const }))
      );
    }

    await writeAudit(
      expenseId,
      'CLEARED',
      { payment_status: existing.payment_status || 'PENDING', check_mark: Boolean(existing.check_mark) },
      { payment_status: 'CLEARED', check_mark: true, cleared_by: actor, cleared_at: cleared.cleared_at },
      opts.clearanceNote
    );

    const latest = (await db.expenses.get(expenseId)) || cleared;
    void this.syncExpenseToSheets(expenseId);
    return latest;
  }

  public static async reopenExpense(expenseId: string, reason: string): Promise<Expense> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) throw new Error('Expense not found.');

    const reopened = reopenExpenseTransition(existing, { reason });
    await db.expenses.put(reopened);

    await writeAudit(
      expenseId,
      'REOPENED',
      { payment_status: 'CLEARED', check_mark: true },
      { payment_status: 'PENDING', check_mark: false },
      reason
    );

    void this.syncExpenseToSheets(expenseId);
    return reopened;
  }

  public static async toggleVerified(expenseId: string): Promise<Expense> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) throw new Error('Expense not found.');

    const nextVerified = !existing.verified;
    const now = new Date().toISOString();
    const updated: Expense = {
      ...existing,
      verified: nextVerified,
      last_verified_at: nextVerified ? now : existing.last_verified_at,
      google_sheet_sync_status: 'PENDING',
      updated_at: now,
    };
    await db.expenses.put(updated);
    await writeAudit(expenseId, nextVerified ? 'VERIFIED' : 'UNVERIFIED', { verified: !nextVerified }, { verified: nextVerified });
    void this.syncExpenseToSheets(expenseId);
    return updated;
  }

  public static async archiveExpense(expenseId: string, reason = 'Archived by user'): Promise<void> {
    const existing = await db.expenses.get(expenseId);
    if (!existing) return;
    const now = new Date().toISOString();
    await db.expenses.update(expenseId, {
      deleted_at: now,
      status: 'archived',
      updated_at: now,
    });
    await writeAudit(expenseId, 'ARCHIVED', { status: existing.status || 'active' }, { status: 'archived', deleted_at: now }, reason);
  }

  public static async checkGoogleSheetsStatus(): Promise<GoogleSheetsStatusResult> {
    const jwt = await SupabaseAuthService.getAccessToken();
    if (!jwt) {
      return {
        success: false,
        configured: false,
        authMethod: 'none',
        error: 'Sign in with Supabase Auth first to inspect Google Sheets connectivity.',
      };
    }
    try {
      const resp = await fetch('/api/integrations/sync?action=expense_sheets_status', {
        headers: { Authorization: `Bearer ${jwt}` },
      });
      return await resp.json();
    } catch (err: any) {
      return {
        success: false,
        configured: false,
        error: err?.message || 'Unable to reach /api/integrations/sync.',
      };
    }
  }

  public static async syncExpenseToSheets(expenseId: string): Promise<{ ok: boolean; error?: string }> {
    const expense = await db.expenses.get(expenseId);
    if (!expense) return { ok: false, error: 'Expense not found.' };

    const jwt = await SupabaseAuthService.getAccessToken();
    if (!jwt) {
      await db.expenses.update(expenseId, {
        google_sheet_sync_status: 'NOT_CONFIGURED',
        sync_error: 'Sign in required for Google Sheets sync.',
      });
      return { ok: false, error: 'Sign in required for Google Sheets sync.' };
    }

    const atts = await db.expense_attachments.where('expense_id').equals(expenseId).toArray();
    let receiptLink = expense.receipt_url || '';
    if (atts[0]) {
      const signed = await getSignedAttachmentUrl(atts[0]);
      if (signed && !signed.startsWith('data:')) {
        receiptLink = signed;
      } else {
        receiptLink = atts[0].storage_path;
      }
    }

    try {
      const resp = await fetch('/api/integrations/sync?action=expense_sheets_sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({ expense, receiptLink }),
      });
      const data = await resp.json();
      if (data.success) {
        await db.expenses.update(expenseId, {
          google_sheet_row: data.rowNumber,
          google_sheet_sync_status: 'SYNCED',
          google_sheet_synced_at: data.syncedAt || new Date().toISOString(),
          sync_error: undefined,
        });
        return { ok: true };
      }
      await db.expenses.update(expenseId, {
        google_sheet_sync_status: data.syncStatus === 'NOT_CONFIGURED' ? 'NOT_CONFIGURED' : 'FAILED',
        sync_error: data.error || 'Google Sheets sync failed.',
      });
      return { ok: false, error: data.error };
    } catch (err: any) {
      await db.expenses.update(expenseId, {
        google_sheet_sync_status: 'FAILED',
        sync_error: err?.message || 'Network error during Google Sheets sync.',
      });
      return { ok: false, error: err?.message };
    }
  }

  public static async retryPendingSheetSyncs(): Promise<{ attempted: number; synced: number; failed: number }> {
    const all = await db.expenses.toArray();
    const pending = all.filter(
      (e) =>
        !e.deleted_at &&
        e.status !== 'archived' &&
        (e.google_sheet_sync_status === 'PENDING' || e.google_sheet_sync_status === 'FAILED' || e.google_sheet_sync_status === 'NOT_CONFIGURED')
    );
    let synced = 0;
    let failed = 0;
    for (const exp of pending) {
      const r = await this.syncExpenseToSheets(exp.id);
      if (r.ok) synced += 1;
      else failed += 1;
    }
    return { attempted: pending.length, synced, failed };
  }

  public static async importFromGoogleSheets(): Promise<{
    success: boolean;
    report?: SheetImportReconciliation;
    backupRows?: unknown[][];
    error?: string;
    setupInstructions?: string[];
  }> {
    const jwt = await SupabaseAuthService.getAccessToken();
    if (!jwt) {
      return { success: false, error: 'Sign in required to import from Google Sheets.' };
    }
    const existing = await db.expenses.toArray();
    const resp = await fetch('/api/integrations/sync?action=expense_sheets_import', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${jwt}`,
      },
      body: JSON.stringify({ existingExpenses: existing }),
    });
    const data = await resp.json();
    if (!data.success) {
      return { success: false, error: data.error, setupInstructions: data.setupInstructions };
    }

    const imported: Expense[] = Array.isArray(data.imported) ? data.imported : [];
    if (imported.length > 0) {
      await db.expenses.bulkPut(imported);
    }
    return {
      success: true,
      report: data.report,
      backupRows: data.backupRows,
    };
  }
}
