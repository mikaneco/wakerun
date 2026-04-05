import { getDb, listTransactions } from "@/lib/db";

/**
 * Blob をダウンロードとして保存させる（Tauri WebView / ブラウザ共通）。
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function toCsv(rows: Array<Record<string, unknown>>, headers: string[]): string {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h] as never)).join(","));
  }
  return "\ufeff" + lines.join("\n"); // BOM 付きで Excel 互換
}

export async function exportTransactionsCsv(): Promise<void> {
  const items = await listTransactions({});
  const headers = [
    "日付",
    "種類",
    "金額",
    "カテゴリ",
    "口座",
    "移動先口座",
    "取引先",
    "メモ",
  ];
  const typeLabel = (t: string) =>
    t === "income" ? "受け取った" : t === "expense" ? "使った" : "移動";
  const rows = items.map((item) => ({
    日付: item.date,
    種類: typeLabel(item.type),
    金額: item.amount,
    カテゴリ: item.category_friendly_name ?? "",
    口座: item.account_name ?? "",
    移動先口座: item.to_account_name ?? "",
    取引先: item.contact_name ?? "",
    メモ: item.memo ?? "",
  }));
  const csv = toCsv(rows, headers);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const date = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `wakerun-transactions-${date}.csv`);
}

// ===== .wakerun (JSON) =====

interface WakerunExportFile {
  format: "wakerun";
  version: 1;
  created_at: string;
  tables: Record<string, unknown[]>;
}

const EXPORT_TABLES = [
  "settings",
  "categories",
  "contacts",
  "accounts",
  "transactions",
  "journal_entries",
  "allocation_rules",
  "fixed_assets",
  "deductions",
];

export async function exportWakerunFile(): Promise<void> {
  const db = await getDb();
  const tables: Record<string, unknown[]> = {};
  for (const name of EXPORT_TABLES) {
    tables[name] = await db.select<unknown[]>(`SELECT * FROM ${name}`);
  }
  const payload: WakerunExportFile = {
    format: "wakerun",
    version: 1,
    created_at: new Date().toISOString(),
    tables,
  };
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const date = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `wakerun-backup-${date}.wakerun`);
}

/**
 * .wakerun ファイルを読み込んで DB を復元する。
 * 既存データは全て削除される（ユーザー確認済み前提）。
 */
export async function importWakerunFile(jsonText: string): Promise<void> {
  const data = JSON.parse(jsonText) as WakerunExportFile;
  if (data.format !== "wakerun") {
    throw new Error("Wakerunのバックアップファイルではありません。");
  }
  const db = await getDb();
  await db.execute("BEGIN");
  try {
    // 削除は依存関係の逆順
    const deleteOrder = [
      "journal_entries",
      "transactions",
      "deductions",
      "allocation_rules",
      "fixed_assets",
      "contacts",
      "accounts",
      "categories",
    ];
    for (const name of deleteOrder) {
      await db.execute(`DELETE FROM ${name}`);
    }
    // settings は UPDATE で 1 レコードを維持

    // 投入順: categories → accounts → contacts → その他
    const insertOrder = [
      "categories",
      "accounts",
      "contacts",
      "fixed_assets",
      "allocation_rules",
      "deductions",
      "transactions",
      "journal_entries",
    ];
    for (const name of insertOrder) {
      const rows = data.tables[name] ?? [];
      for (const row of rows) {
        const r = row as Record<string, unknown>;
        const cols = Object.keys(r);
        const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
        const values = cols.map((k) => r[k] as unknown);
        await db.execute(
          `INSERT INTO ${name} (${cols.join(", ")}) VALUES (${placeholders})`,
          values,
        );
      }
    }

    // settings は 1 レコード想定。最初の 1 件を UPDATE
    const settingsRows = (data.tables["settings"] ?? []) as Array<
      Record<string, unknown>
    >;
    if (settingsRows.length > 0) {
      const s = settingsRows[0];
      await db.execute(
        `UPDATE settings
            SET user_name = $1,
                business_type = $2,
                tax_filing_type = $3,
                fiscal_year = $4,
                postal_code = $5,
                address = $6,
                my_number = $7,
                ai_provider = $8,
                ai_api_key = $9,
                updated_at = CURRENT_TIMESTAMP
          WHERE id = 1`,
        [
          s.user_name ?? "",
          s.business_type ?? "",
          s.tax_filing_type ?? "blue65",
          s.fiscal_year ?? new Date().getFullYear(),
          s.postal_code ?? "",
          s.address ?? "",
          s.my_number ?? "",
          s.ai_provider ?? null,
          s.ai_api_key ?? null,
        ],
      );
    }

    await db.execute("COMMIT");
  } catch (e) {
    await db.execute("ROLLBACK");
    throw e;
  }
}
