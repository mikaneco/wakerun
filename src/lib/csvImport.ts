/**
 * 銀行・カード明細 CSV の取り込み機能。
 *
 * 依存ライブラリなしで動くシンプルな CSV パーサ + カラムマッピング + 重複検出。
 * - 引用符で囲まれたフィールド対応
 * - カンマ区切り・タブ区切りを自動検出
 * - Shift_JIS は事前に UTF-8 変換してから渡す想定（ブラウザの TextDecoder で対応）
 */

import { insertTransaction, listTransactions } from "@/lib/db";
import type { TransactionType } from "@/types";

export interface CsvParseResult {
  headers: string[];
  rows: string[][];
}

/**
 * 簡易 CSV パーサ。ダブルクォートで囲まれたフィールドとエスケープ（""）に対応。
 */
export function parseCsv(text: string): CsvParseResult {
  // BOM 除去
  let content = text;
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);

  // 区切り文字を自動検出 (最初の行でカンマ vs タブ)
  const firstLine = content.split(/\r?\n/)[0] ?? "";
  const delimiter = firstLine.split("\t").length > firstLine.split(",").length ? "\t" : ",";

  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];

    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        if (row.some((c) => c !== "")) rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\r") {
        // 次の文字が \n なら一緒に扱う
      } else {
        field += ch;
      }
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    if (row.some((c) => c !== "")) rows.push(row);
  }

  if (rows.length === 0) return { headers: [], rows: [] };

  const headers = rows[0];
  return { headers, rows: rows.slice(1) };
}

/**
 * 様々な日付フォーマットを YYYY-MM-DD に正規化する。
 * 対応: YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD / YY/MM/DD / MM/DD/YYYY など。
 */
export function normalizeDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // YYYY-MM-DD or YYYY/MM/DD or YYYY.MM.DD
  let m = trimmed.match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  // YY/MM/DD (20xx 扱い)
  m = trimmed.match(/^(\d{2})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const y = 2000 + Number(m[1]);
    const mo = Number(m[2]);
    const d = Number(m[3]);
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  // Date 組み込みパーサにフォールバック
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const mo = parsed.getMonth() + 1;
    const d = parsed.getDate();
    return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }

  return null;
}

/**
 * 金額文字列を整数円に正規化する。
 * - カンマ除去
 * - 「¥」「\」「円」などの通貨記号除去
 * - マイナス記号・括弧括り（(1,000) → -1000）に対応
 * 戻り値は絶対値。正負は呼び出し側で判断する。
 */
export function normalizeAmount(raw: string): number | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!s) return null;

  // 括弧括りは負の数
  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1);
  }

  // マイナス記号
  if (s.startsWith("-") || s.startsWith("△") || s.startsWith("▲")) {
    negative = true;
    s = s.slice(1);
  }

  // 通貨記号・カンマ・空白を除去
  s = s.replace(/[¥\\円,\s]/g, "");

  const n = parseInt(s, 10);
  if (!Number.isFinite(n)) return null;
  return negative ? -n : n;
}

// ============================================================
// カラムマッピング
// ============================================================

export interface ColumnMapping {
  dateColumn: number;
  /** 入出金金額が同じ列にある場合（符号付き） */
  amountColumn?: number;
  /** 入金・出金が別列の場合 */
  incomeColumn?: number;
  expenseColumn?: number;
  memoColumn?: number;
  merchantColumn?: number;
}

export interface ImportConfig {
  mapping: ColumnMapping;
  accountId: number;
  defaultCategoryId: number | null;
  /** 金額列が正の値なら income として扱う (銀行の預金口座) か、expense として扱う (クレカ) か */
  positiveMeansIncome: boolean;
}

export interface PreviewRow {
  date: string | null;
  amount: number | null;
  memo: string;
  type: TransactionType;
  isDuplicate: boolean;
  error?: string;
}

/**
 * CSV の行をプレビュー用にマッピング + 重複チェックする。
 */
export async function buildPreview(
  rows: string[][],
  config: ImportConfig,
): Promise<PreviewRow[]> {
  const { mapping, positiveMeansIncome } = config;

  // 既存取引を一度だけ取得し、Set で重複判定
  const existingTxs = await listTransactions({});
  const existingKeys = new Set(
    existingTxs.map(
      (t) => `${t.date}|${t.amount}|${t.account_id ?? ""}|${t.type}`,
    ),
  );

  const preview: PreviewRow[] = [];

  for (const row of rows) {
    const dateRaw = row[mapping.dateColumn] ?? "";
    const date = normalizeDate(dateRaw);

    let amount: number | null = null;
    let type: TransactionType = "expense";

    if (mapping.amountColumn !== undefined) {
      const raw = row[mapping.amountColumn] ?? "";
      const n = normalizeAmount(raw);
      if (n !== null) {
        if (n === 0) {
          amount = null;
        } else if (n > 0) {
          amount = n;
          type = positiveMeansIncome ? "income" : "expense";
        } else {
          amount = Math.abs(n);
          type = positiveMeansIncome ? "expense" : "income";
        }
      }
    } else {
      const incomeRaw = row[mapping.incomeColumn ?? -1] ?? "";
      const expenseRaw = row[mapping.expenseColumn ?? -1] ?? "";
      const incomeN = normalizeAmount(incomeRaw);
      const expenseN = normalizeAmount(expenseRaw);
      if (incomeN && incomeN > 0) {
        amount = incomeN;
        type = "income";
      } else if (expenseN && expenseN > 0) {
        amount = expenseN;
        type = "expense";
      }
    }

    const memoParts: string[] = [];
    if (mapping.merchantColumn !== undefined) {
      const s = (row[mapping.merchantColumn] ?? "").trim();
      if (s) memoParts.push(s);
    }
    if (mapping.memoColumn !== undefined) {
      const s = (row[mapping.memoColumn] ?? "").trim();
      if (s) memoParts.push(s);
    }
    const memo = memoParts.join(" / ");

    let error: string | undefined;
    if (!date) error = "日付が読み取れません";
    else if (amount === null || amount <= 0)
      error = "金額が読み取れません";

    const dupKey =
      date && amount !== null
        ? `${date}|${amount}|${config.accountId}|${type}`
        : null;
    const isDuplicate = dupKey ? existingKeys.has(dupKey) : false;

    preview.push({
      date,
      amount,
      memo,
      type,
      isDuplicate,
      error,
    });
  }

  return preview;
}

/**
 * プレビューから選択された行を実際に取引として挿入する。
 */
export async function importPreviewRows(
  preview: PreviewRow[],
  selected: boolean[],
  config: ImportConfig,
): Promise<{ inserted: number; skipped: number }> {
  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < preview.length; i++) {
    if (!selected[i]) {
      skipped++;
      continue;
    }
    const row = preview[i];
    if (row.error || !row.date || row.amount === null || row.amount <= 0) {
      skipped++;
      continue;
    }

    try {
      await insertTransaction({
        date: row.date,
        type: row.type,
        amount: row.amount,
        category_id: row.type === "transfer" ? null : config.defaultCategoryId,
        account_id: config.accountId,
        memo: row.memo || null,
      });
      inserted++;
    } catch {
      skipped++;
    }
  }

  return { inserted, skipped };
}
