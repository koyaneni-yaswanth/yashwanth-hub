import { google } from 'googleapis';
import {
  EXPENSE_SHEET_GID,
  EXPENSE_SPREADSHEET_ID,
  SHEET_META_HEADERS,
  buildSheetRowValues,
  parseSheetRowsForImport,
} from '../../src/lib/expensesEngine.ts';
import type { Expense } from '../../src/types/index.ts';

export interface SheetsAuthResolution {
  ok: boolean;
  auth?: any;
  authMethod: 'oauth' | 'service_account' | 'none';
  error?: string;
  setupInstructions?: string[];
}

export async function resolveSheetsAuth(
  userId: string,
  getOAuthClient: (uid: string) => Promise<{ oauth2Client: any; tokenRecord: any }>,
  env: Record<string, string | undefined> = process.env
): Promise<SheetsAuthResolution> {
  // 1. Preferred: User's Google OAuth token with spreadsheets scope
  try {
    const { oauth2Client, tokenRecord } = await getOAuthClient(userId);
    const scopes = String(tokenRecord?.scopes || tokenRecord?.scope || '');
    if (!scopes || scopes.includes('spreadsheets') || scopes.includes('drive')) {
      return { ok: true, auth: oauth2Client, authMethod: 'oauth' };
    }
  } catch {
    // Fall through to service account if configured
  }

  // 2. Alternative: Dedicated Google Service Account
  const saEmail = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
  const saKey = (env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();
  if (saEmail && saKey) {
    const jwt = new google.auth.JWT({
      email: saEmail,
      key: saKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    return { ok: true, auth: jwt, authMethod: 'service_account' };
  }

  return {
    ok: false,
    authMethod: 'none',
    error: 'Google Sheets authorization is not configured yet.',
    setupInstructions: [
      'Option A (Preferred): Connect Google Workspace under Integrations & Sync and grant https://www.googleapis.com/auth/spreadsheets scope.',
      'Option B (Service Account): Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY in Vercel, and share the spreadsheet with that service account email as Editor.',
    ],
  };
}

export async function resolveTargetSheetTab(sheetsApi: any, spreadsheetId: string, targetGid: number) {
  const meta = await sheetsApi.spreadsheets.get({
    spreadsheetId,
    fields: 'properties.title,sheets(properties(sheetId,title,index,gridProperties))',
  });
  const sheets = meta.data?.sheets || [];
  const matched = sheets.find((s: any) => Number(s.properties?.sheetId) === targetGid) || sheets[0];
  if (!matched?.properties?.title) {
    throw new Error(`Could not locate tab with gid=${targetGid} in spreadsheet ${spreadsheetId}.`);
  }
  return {
    spreadsheetTitle: String(meta.data?.properties?.title || ''),
    tabTitle: String(matched.properties.title),
    sheetId: Number(matched.properties.sheetId),
    rowCount: Number(matched.properties.gridProperties?.rowCount || 0),
  };
}

function quoteTab(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

export function findHeaderRowAndColumns(rows: unknown[][]): {
  headerRowNumber: number;
  headers: string[];
  expenseIdColIndex: number;
} {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const row = (rows[i] || []).map((c) => String(c || '').trim());
    const lower = row.map((c) => c.toLowerCase());
    if (lower.includes('date') && (lower.some((c) => c.includes('amount')) || lower.includes('category'))) {
      const idIdx = lower.indexOf('expense id');
      return { headerRowNumber: i + 1, headers: row, expenseIdColIndex: idIdx };
    }
  }
  return { headerRowNumber: 1, headers: [], expenseIdColIndex: -1 };
}

export async function ensureMetaColumnsOnHeader(
  sheetsApi: any,
  spreadsheetId: string,
  tabTitle: string,
  headerRowNumber: number,
  headers: string[]
): Promise<{ headers: string[]; expenseIdColIndex: number }> {
  const lower = headers.map((h) => h.toLowerCase());
  const missing = SHEET_META_HEADERS.filter((m) => !lower.includes(m.toLowerCase()));
  if (missing.length === 0) {
    return { headers, expenseIdColIndex: lower.indexOf('expense id') };
  }
  const updatedHeaders = [...headers, ...missing];
  await sheetsApi.spreadsheets.values.update({
    spreadsheetId,
    range: `${quoteTab(tabTitle)}!A${headerRowNumber}`,
    valueInputOption: 'RAW',
    requestBody: { values: [updatedHeaders] },
  });
  return {
    headers: updatedHeaders,
    expenseIdColIndex: updatedHeaders.map((h) => h.toLowerCase()).indexOf('expense id'),
  };
}

export async function inspectExpenseSpreadsheet(
  auth: any,
  spreadsheetId = EXPENSE_SPREADSHEET_ID,
  targetGid = EXPENSE_SHEET_GID
) {
  const sheetsApi = google.sheets({ version: 'v4', auth });
  const tab = await resolveTargetSheetTab(sheetsApi, spreadsheetId, targetGid);
  const valuesResp = await sheetsApi.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab.tabTitle)}!A1:R2000`,
    valueRenderOption: 'FORMULA',
  });
  const rows: unknown[][] = valuesResp.data?.values || [];
  const { headerRowNumber, headers, expenseIdColIndex } = findHeaderRowAndColumns(rows);
  return {
    ...tab,
    headerRowNumber,
    headers,
    hasMetaColumns: expenseIdColIndex >= 0,
    totalRowsRead: rows.length,
  };
}

export async function upsertExpenseToSpreadsheet(
  auth: any,
  expense: Expense,
  receiptLinkOverride?: string,
  spreadsheetId = EXPENSE_SPREADSHEET_ID,
  targetGid = EXPENSE_SHEET_GID
): Promise<{ rowNumber: number; tabTitle: string; syncedAt: string }> {
  const sheetsApi = google.sheets({ version: 'v4', auth });
  const tab = await resolveTargetSheetTab(sheetsApi, spreadsheetId, targetGid);
  const valuesResp = await sheetsApi.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab.tabTitle)}!A1:R2000`,
    valueRenderOption: 'UNFORMATTED_VALUE',
  });
  const rows: unknown[][] = valuesResp.data?.values || [];
  const parsedHeader = findHeaderRowAndColumns(rows);
  const { expenseIdColIndex } = await ensureMetaColumnsOnHeader(
    sheetsApi,
    spreadsheetId,
    tab.tabTitle,
    parsedHeader.headerRowNumber,
    parsedHeader.headers
  );

  // Locate existing row by Expense ID (idempotent duplicate prevention)
  let targetRowNumber: number | null = null;
  if (expenseIdColIndex >= 0) {
    for (let i = parsedHeader.headerRowNumber; i < rows.length; i++) {
      const cell = String((rows[i] || [])[expenseIdColIndex] || '').trim();
      if (cell === expense.id) {
        targetRowNumber = i + 1;
        break;
      }
    }
  }

  const syncedAt = new Date().toISOString();
  const rowValues = buildSheetRowValues({ ...expense, google_sheet_sync_status: 'SYNCED' }, receiptLinkOverride);

  if (targetRowNumber) {
    await sheetsApi.spreadsheets.values.update({
      spreadsheetId,
      range: `${quoteTab(tab.tabTitle)}!A${targetRowNumber}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowValues] },
    });
    return { rowNumber: targetRowNumber, tabTitle: tab.tabTitle, syncedAt };
  }

  const appendResp = await sheetsApi.spreadsheets.values.append({
    spreadsheetId,
    range: `${quoteTab(tab.tabTitle)}!A${parsedHeader.headerRowNumber}`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [rowValues] },
  });
  const updatedRange = String(appendResp.data?.updates?.updatedRange || '');
  const rowMatch = /![A-Z]+(\d+)/.exec(updatedRange);
  const appendedRow = rowMatch ? Number(rowMatch[1]) : rows.length + 1;
  return { rowNumber: appendedRow, tabTitle: tab.tabTitle, syncedAt };
}

export async function importExpenseSpreadsheetRows(
  auth: any,
  existingExpenses: Expense[],
  idFactory: () => string,
  spreadsheetId = EXPENSE_SPREADSHEET_ID,
  targetGid = EXPENSE_SHEET_GID
) {
  const sheetsApi = google.sheets({ version: 'v4', auth });
  const tab = await resolveTargetSheetTab(sheetsApi, spreadsheetId, targetGid);
  const valuesResp = await sheetsApi.spreadsheets.values.get({
    spreadsheetId,
    range: `${quoteTab(tab.tabTitle)}!A1:R2000`,
    valueRenderOption: 'FORMATTED_VALUE',
  });
  const rawRows: unknown[][] = valuesResp.data?.values || [];
  const { imported, report } = parseSheetRowsForImport(rawRows, existingExpenses, idFactory);
  return {
    tab,
    backupRows: rawRows,
    imported,
    report,
  };
}
