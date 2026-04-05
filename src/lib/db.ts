import Database from "@tauri-apps/plugin-sql";
import type {
  Account,
  AccountType,
  Category,
  Contact,
  ContactType,
  MonthlySummary,
  RecentEntry,
  Settings,
  TaxFilingType,
  Transaction,
  TransactionListItem,
  MonthlyBreakdownRow,
  CategoryBreakdownRow,
  AccountBalance,
  AllocationRule,
  AllocationRuleWithCategory,
  FixedAsset,
  DepreciationMethod,
  Deduction,
  DeductionType,
  RecurringRule,
  NewRecurringRuleInput,
  Invoice,
  InvoiceItem,
  InvoiceWithItems,
  InvoiceStatus,
  NewInvoiceInput,
} from "@/types";

let dbInstance: Database | null = null;

export async function getDb(): Promise<Database> {
  if (!dbInstance) {
    dbInstance = await Database.load("sqlite:wakerun.db");
  }
  return dbInstance;
}

// ===== settings =====

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select<Settings[]>("SELECT * FROM settings WHERE id = 1");
  return rows[0];
}

export async function updateSettings(input: {
  user_name: string;
  business_type: string;
  tax_filing_type: TaxFilingType;
  fiscal_year: number;
  postal_code?: string;
  address?: string;
  my_number?: string;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE settings
       SET user_name = $1,
           business_type = $2,
           tax_filing_type = $3,
           fiscal_year = $4,
           postal_code = $5,
           address = $6,
           my_number = $7,
           updated_at = CURRENT_TIMESTAMP
     WHERE id = 1`,
    [
      input.user_name,
      input.business_type,
      input.tax_filing_type,
      input.fiscal_year,
      input.postal_code ?? "",
      input.address ?? "",
      input.my_number ?? "",
    ],
  );
}

export async function isSetupCompleted(): Promise<boolean> {
  const settings = await getSettings();
  return settings.user_name.trim().length > 0;
}

// ===== categories =====

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.select<Category[]>(
    "SELECT * FROM categories ORDER BY sort_order ASC, id ASC",
  );
}

export async function listVisibleExpenseCategories(): Promise<Category[]> {
  const db = await getDb();
  return db.select<Category[]>(
    "SELECT * FROM categories WHERE type = 'expense' AND is_visible = 1 ORDER BY sort_order ASC",
  );
}

export async function setCategoryVisibility(
  categoryId: number,
  visible: boolean,
): Promise<void> {
  const db = await getDb();
  await db.execute("UPDATE categories SET is_visible = $1 WHERE id = $2", [
    visible ? 1 : 0,
    categoryId,
  ]);
}

// ===== contacts =====

export async function listContacts(): Promise<Contact[]> {
  const db = await getDb();
  return db.select<Contact[]>("SELECT * FROM contacts ORDER BY id ASC");
}

export async function insertContact(input: {
  name: string;
  type: ContactType;
  memo?: string;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    "INSERT INTO contacts (name, type, memo) VALUES ($1, $2, $3)",
    [input.name, input.type, input.memo ?? null],
  );
}

// ===== accounts =====

export async function listAccounts(): Promise<Account[]> {
  const db = await getDb();
  return db.select<Account[]>(
    "SELECT * FROM accounts ORDER BY sort_order ASC, id ASC",
  );
}

export async function insertAccount(input: {
  name: string;
  type: AccountType;
  friendly_name?: string;
  initial_balance?: number;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO accounts (name, type, friendly_name, initial_balance)
     VALUES ($1, $2, $3, $4)`,
    [
      input.name,
      input.type,
      input.friendly_name ?? null,
      input.initial_balance ?? 0,
    ],
  );
}

// ===== transactions (summary queries) =====

export async function getMonthlySummary(
  year: number,
  month: number,
): Promise<MonthlySummary> {
  const db = await getDb();
  const start = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;

  const rows = await db.select<Array<{ type: string; total: number }>>(
    `SELECT type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE date >= $1 AND date < $2
      GROUP BY type`,
    [start, end],
  );

  let income = 0;
  let expense = 0;
  for (const row of rows) {
    if (row.type === "income") income = row.total;
    else if (row.type === "expense") expense = row.total;
  }
  return { income, expense, net: income - expense };
}

export async function updateAccount(input: {
  id: number;
  name: string;
  type: AccountType;
  friendly_name?: string | null;
  initial_balance?: number;
  is_default?: boolean;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE accounts
        SET name = $1,
            type = $2,
            friendly_name = $3,
            initial_balance = $4
      WHERE id = $5`,
    [
      input.name,
      input.type,
      input.friendly_name ?? null,
      input.initial_balance ?? 0,
      input.id,
    ],
  );
  if (input.is_default) {
    await db.execute("UPDATE accounts SET is_default = 0 WHERE id != $1", [input.id]);
    await db.execute("UPDATE accounts SET is_default = 1 WHERE id = $1", [input.id]);
  }
}

export async function deleteAccount(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM accounts WHERE id = $1", [id]);
}

export async function isAccountInUse(id: number): Promise<boolean> {
  const db = await getDb();
  const rows = await db.select<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM transactions WHERE account_id = $1",
    [id],
  );
  return (rows[0]?.n ?? 0) > 0;
}

export async function updateContact(input: {
  id: number;
  name: string;
  type: ContactType;
  memo?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    "UPDATE contacts SET name = $1, type = $2, memo = $3 WHERE id = $4",
    [input.name, input.type, input.memo ?? null, input.id],
  );
}

export async function deleteContact(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM contacts WHERE id = $1", [id]);
}

export async function isContactInUse(id: number): Promise<boolean> {
  const db = await getDb();
  const rows = await db.select<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM transactions WHERE contact_id = $1",
    [id],
  );
  return (rows[0]?.n ?? 0) > 0;
}

export async function insertCategory(input: {
  code: string;
  official_name: string;
  friendly_name: string;
  description?: string | null;
  type: "income" | "expense";
  icon?: string | null;
}): Promise<void> {
  const db = await getDb();
  // sort_order はカスタム扱いで 500 番台に配置
  await db.execute(
    `INSERT INTO categories
       (code, official_name, friendly_name, description, type, is_default, is_visible, sort_order, icon)
     VALUES ($1, $2, $3, $4, $5, 0, 1, 500, $6)`,
    [
      input.code,
      input.official_name,
      input.friendly_name,
      input.description ?? null,
      input.type,
      input.icon ?? null,
    ],
  );
}

export async function updateCategory(input: {
  id: number;
  friendly_name: string;
  description?: string | null;
  icon?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE categories
        SET friendly_name = $1,
            description = $2,
            icon = $3
      WHERE id = $4`,
    [input.friendly_name, input.description ?? null, input.icon ?? null, input.id],
  );
}

export async function deleteCategory(id: number): Promise<void> {
  const db = await getDb();
  await db.execute("DELETE FROM categories WHERE id = $1 AND is_default = 0", [id]);
}

export async function isCategoryInUse(id: number): Promise<boolean> {
  const db = await getDb();
  const rows = await db.select<Array<{ n: number }>>(
    "SELECT COUNT(*) AS n FROM transactions WHERE category_id = $1",
    [id],
  );
  return (rows[0]?.n ?? 0) > 0;
}

// ===== transactions (write) =====

/**
 * 取引を1件登録する。
 * 同時に複式簿記の journal_entries も自動生成する（ユーザーには見せない）。
 *
 * income:   借方=account(資産)  / 貸方=category(収益)
 * expense:  借方=category(費用) / 貸方=account(資産)
 * transfer: 借方=to_account(資産)/ 貸方=account(資産)  ※ category_id は使わない
 */
export async function insertTransaction(
  input: import("@/types").NewTransactionInput,
): Promise<number> {
  const db = await getDb();

  // journal_entries 生成用の参照データは BEGIN の前に取得する。
  // tauri-plugin-sql はコネクションプールを使うため、
  // 書き込み用トランザクション中に別コネクションで SELECT すると
  // "database is locked" になる。
  const accountAssetCodeMap: Record<string, string> = {
    cash: "cash",
    bank: "bank",
    credit_card: "accounts_payable",
    epay: "bank",
  };

  async function assetCategoryIdForAccount(
    accountId: number,
  ): Promise<number | null> {
    const accs = await db.select<Account[]>(
      "SELECT * FROM accounts WHERE id = $1",
      [accountId],
    );
    if (accs.length === 0) return null;
    const code = accountAssetCodeMap[accs[0].type] ?? "cash";
    const cats = await db.select<{ id: number }[]>(
      "SELECT id FROM categories WHERE code = $1",
      [code],
    );
    return cats[0]?.id ?? null;
  }

  let debitForJournal: number | null = null;
  let creditForJournal: number | null = null;
  if (input.type === "income") {
    debitForJournal = await assetCategoryIdForAccount(input.account_id);
    creditForJournal = input.category_id;
  } else if (input.type === "expense") {
    debitForJournal = input.category_id;
    creditForJournal = await assetCategoryIdForAccount(input.account_id);
  } else if (input.type === "transfer" && input.to_account_id) {
    debitForJournal = await assetCategoryIdForAccount(input.to_account_id);
    creditForJournal = await assetCategoryIdForAccount(input.account_id);
  }

  // ここから書き込みのみ。シーケンシャルに行う（BEGIN は張らない）。
  const result = await db.execute(
    `INSERT INTO transactions (date, type, amount, tax_amount, category_id, account_id, to_account_id, contact_id, memo, receipt_path)
     VALUES ($1, $2, $3, 0, $4, $5, $6, $7, $8, $9)`,
    [
      input.date,
      input.type,
      input.amount,
      input.type === "transfer" ? null : input.category_id,
      input.account_id,
      input.type === "transfer" ? (input.to_account_id ?? null) : null,
      input.contact_id ?? null,
      input.memo ?? null,
      input.receipt_data ?? null,
    ],
  );
  const txId = Number(result.lastInsertId);

  if (debitForJournal !== null || creditForJournal !== null) {
    await db.execute(
      `INSERT INTO journal_entries (transaction_id, date, debit_category_id, credit_category_id, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [txId, input.date, debitForJournal, creditForJournal, input.amount],
    );
  }

  return txId;
}

/**
 * 既存取引を更新する。journal_entries を作り直す。
 */
export async function updateTransaction(
  id: number,
  input: import("@/types").NewTransactionInput,
): Promise<void> {
  const db = await getDb();

  // journal_entries 生成用の参照データを事前取得
  const accountAssetCodeMap: Record<string, string> = {
    cash: "cash",
    bank: "bank",
    credit_card: "accounts_payable",
    epay: "bank",
  };
  async function assetCategoryIdForAccount(
    accountId: number,
  ): Promise<number | null> {
    const accs = await db.select<Account[]>(
      "SELECT * FROM accounts WHERE id = $1",
      [accountId],
    );
    if (accs.length === 0) return null;
    const code = accountAssetCodeMap[accs[0].type] ?? "cash";
    const cats = await db.select<{ id: number }[]>(
      "SELECT id FROM categories WHERE code = $1",
      [code],
    );
    return cats[0]?.id ?? null;
  }

  let debitForJournal: number | null = null;
  let creditForJournal: number | null = null;
  if (input.type === "income") {
    debitForJournal = await assetCategoryIdForAccount(input.account_id);
    creditForJournal = input.category_id;
  } else if (input.type === "expense") {
    debitForJournal = input.category_id;
    creditForJournal = await assetCategoryIdForAccount(input.account_id);
  } else if (input.type === "transfer" && input.to_account_id) {
    debitForJournal = await assetCategoryIdForAccount(input.to_account_id);
    creditForJournal = await assetCategoryIdForAccount(input.account_id);
  }

  // UPDATE transactions
  await db.execute(
    `UPDATE transactions
        SET date = $1,
            type = $2,
            amount = $3,
            category_id = $4,
            account_id = $5,
            to_account_id = $6,
            contact_id = $7,
            memo = $8,
            receipt_path = $9,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $10`,
    [
      input.date,
      input.type,
      input.amount,
      input.type === "transfer" ? null : input.category_id,
      input.account_id,
      input.type === "transfer" ? (input.to_account_id ?? null) : null,
      input.contact_id ?? null,
      input.memo ?? null,
      input.receipt_data ?? null,
      id,
    ],
  );

  // 既存の journal_entries を削除して作り直す
  await db.execute("DELETE FROM journal_entries WHERE transaction_id = $1", [id]);

  if (debitForJournal !== null || creditForJournal !== null) {
    await db.execute(
      `INSERT INTO journal_entries (transaction_id, date, debit_category_id, credit_category_id, amount)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, input.date, debitForJournal, creditForJournal, input.amount],
    );
  }
}

export async function deleteTransaction(id: number): Promise<void> {
  const db = await getDb();
  // journal_entries は ON DELETE CASCADE で自動削除
  await db.execute("DELETE FROM transactions WHERE id = $1", [id]);
}

export async function listTransactions(
  filter: import("@/types").TransactionFilter = {},
): Promise<TransactionListItem[]> {
  const db = await getDb();
  const clauses: string[] = [];
  const params: unknown[] = [];

  if (filter.type && filter.type !== "all") {
    params.push(filter.type);
    clauses.push(`t.type = $${params.length}`);
  }

  if (filter.keyword && filter.keyword.trim().length > 0) {
    const kw = `%${filter.keyword.trim()}%`;
    params.push(kw, kw, kw, kw);
    const n = params.length;
    clauses.push(
      `(COALESCE(t.memo, '') LIKE $${n - 3}
         OR COALESCE(c.friendly_name, '') LIKE $${n - 2}
         OR COALESCE(ct.name, '') LIKE $${n - 1}
         OR CAST(t.amount AS TEXT) LIKE $${n})`,
    );
  }

  if (filter.year && filter.month) {
    const start = `${filter.year}-${String(filter.month).padStart(2, "0")}-01`;
    const nm = filter.month === 12 ? 1 : filter.month + 1;
    const ny = filter.month === 12 ? filter.year + 1 : filter.year;
    const end = `${ny}-${String(nm).padStart(2, "0")}-01`;
    params.push(start, end);
    clauses.push(
      `t.date >= $${params.length - 1} AND t.date < $${params.length}`,
    );
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  return db.select<TransactionListItem[]>(
    `SELECT t.id,
            t.date,
            t.type,
            t.amount,
            t.memo,
            t.category_id,
            c.friendly_name AS category_friendly_name,
            c.icon          AS category_icon,
            t.account_id,
            a.name          AS account_name,
            t.to_account_id,
            a2.name         AS to_account_name,
            t.contact_id,
            ct.name         AS contact_name,
            CASE WHEN t.receipt_path IS NOT NULL AND t.receipt_path != ''
                 THEN 1 ELSE 0 END AS has_receipt
       FROM transactions t
  LEFT JOIN categories c  ON c.id = t.category_id
  LEFT JOIN accounts   a  ON a.id = t.account_id
  LEFT JOIN accounts   a2 ON a2.id = t.to_account_id
  LEFT JOIN contacts   ct ON ct.id = t.contact_id
       ${where}
   ORDER BY t.date DESC, t.id DESC`,
    params,
  );
}

// ===== データ初期化 =====

/**
 * デフォルトカテゴリ (is_default=1) の初期 is_visible 値。
 * マイグレーション 002_seed_categories.sql と必ず揃えること。
 */
const DEFAULT_CATEGORY_VISIBILITY: Record<string, boolean> = {
  sales: true,
  other_income: true,
  travel: true,
  communication: true,
  rent: true,
  utilities: true,
  supplies: true,
  books: true,
  entertainment: false,
  outsourcing: false,
  postage: false,
  welfare: false,
  advertising: false,
  misc: true,
  cash: false,
  bank: false,
  accounts_receivable: false,
  accounts_payable: false,
};

/**
 * すべてのユーザーデータを削除し、アプリを初期状態に戻す。
 * - 取引・仕訳・控除・家事按分・固定資産・取引先・口座・アドバイス履歴をすべて削除
 * - カスタム追加されたカテゴリ (is_default=0) を削除
 * - デフォルトカテゴリの is_visible を seed の初期値に戻す
 * - settings を初期状態に戻す（user_name 空 → セットアップウィザードが再表示される）
 * - 現金口座 1 件をデフォルトとして再作成
 *
 * React 側で sessionStore.loadSettings() を呼び、wizardStore.reset() することで完了する。
 */
export async function resetAllData(): Promise<void> {
  const db = await getDb();

  // 依存関係の逆順に削除
  await db.execute("DELETE FROM journal_entries");
  await db.execute("DELETE FROM transactions");
  await db.execute("DELETE FROM deductions");
  await db.execute("DELETE FROM allocation_rules");
  await db.execute("DELETE FROM fixed_assets");
  await db.execute("DELETE FROM contacts");
  await db.execute("DELETE FROM accounts");
  await db.execute("DELETE FROM advice_log");

  // カスタムカテゴリのみ削除（デフォルトは残す）
  await db.execute("DELETE FROM categories WHERE is_default = 0");

  // デフォルトカテゴリの表示状態を初期値に戻す
  for (const [code, visible] of Object.entries(DEFAULT_CATEGORY_VISIBILITY)) {
    await db.execute(
      "UPDATE categories SET is_visible = $1 WHERE code = $2 AND is_default = 1",
      [visible ? 1 : 0, code],
    );
  }

  // settings を初期状態に戻す
  await db.execute(
    `UPDATE settings
        SET user_name = '',
            business_type = '',
            tax_filing_type = 'blue65',
            fiscal_year = $1,
            postal_code = '',
            address = '',
            my_number = '',
            ai_provider = NULL,
            ai_api_key = NULL,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = 1`,
    [new Date().getFullYear()],
  );

  // 現金口座を再作成（migration 001 と同じ初期値）
  await db.execute(
    `INSERT INTO accounts (name, type, friendly_name, initial_balance, is_default, sort_order)
     VALUES ('現金', 'cash', '手持ちの現金', 0, 1, 0)`,
  );
}

export async function getTransaction(id: number): Promise<Transaction | null> {
  const db = await getDb();
  const rows = await db.select<Transaction[]>(
    "SELECT * FROM transactions WHERE id = $1",
    [id],
  );
  return rows[0] ?? null;
}

// ===== allocation_rules =====

export async function listAllocationRules(): Promise<AllocationRuleWithCategory[]> {
  const db = await getDb();
  return db.select<AllocationRuleWithCategory[]>(
    `SELECT ar.*,
            c.friendly_name AS category_friendly_name,
            c.icon          AS category_icon
       FROM allocation_rules ar
       JOIN categories c ON c.id = ar.category_id
      ORDER BY c.sort_order ASC`,
  );
}

export async function upsertAllocationRule(input: {
  category_id: number;
  business_percent: number;
  reason?: string | null;
}): Promise<void> {
  const db = await getDb();
  const existing = await db.select<AllocationRule[]>(
    `SELECT * FROM allocation_rules WHERE category_id = $1`,
    [input.category_id],
  );
  if (existing.length > 0) {
    await db.execute(
      `UPDATE allocation_rules
          SET business_percent = $1, reason = $2
        WHERE category_id = $3`,
      [input.business_percent, input.reason ?? null, input.category_id],
    );
  } else {
    await db.execute(
      `INSERT INTO allocation_rules (category_id, business_percent, reason)
       VALUES ($1, $2, $3)`,
      [input.category_id, input.business_percent, input.reason ?? null],
    );
  }
}

export async function deleteAllocationRule(categoryId: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM allocation_rules WHERE category_id = $1`, [
    categoryId,
  ]);
}

// ===== fixed_assets =====

export async function listFixedAssets(): Promise<FixedAsset[]> {
  const db = await getDb();
  return db.select<FixedAsset[]>(
    `SELECT * FROM fixed_assets ORDER BY purchase_date DESC`,
  );
}

export async function insertFixedAsset(input: {
  name: string;
  purchase_date: string;
  purchase_amount: number;
  useful_life: number;
  depreciation_method: DepreciationMethod;
  memo?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO fixed_assets
       (name, purchase_date, purchase_amount, useful_life, depreciation_method, memo)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      input.name,
      input.purchase_date,
      input.purchase_amount,
      input.useful_life,
      input.depreciation_method,
      input.memo ?? null,
    ],
  );
}

export async function updateFixedAsset(input: {
  id: number;
  name: string;
  purchase_date: string;
  purchase_amount: number;
  useful_life: number;
  depreciation_method: DepreciationMethod;
  memo?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE fixed_assets
        SET name = $1,
            purchase_date = $2,
            purchase_amount = $3,
            useful_life = $4,
            depreciation_method = $5,
            memo = $6
      WHERE id = $7`,
    [
      input.name,
      input.purchase_date,
      input.purchase_amount,
      input.useful_life,
      input.depreciation_method,
      input.memo ?? null,
      input.id,
    ],
  );
}

export async function deleteFixedAsset(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM fixed_assets WHERE id = $1`, [id]);
}

// ===== deductions =====

export async function listDeductions(year: number): Promise<Deduction[]> {
  const db = await getDb();
  return db.select<Deduction[]>(
    `SELECT * FROM deductions WHERE fiscal_year = $1 ORDER BY id ASC`,
    [year],
  );
}

export async function insertDeduction(input: {
  fiscal_year: number;
  type: DeductionType;
  amount: number;
  memo?: string | null;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO deductions (fiscal_year, type, amount, memo)
     VALUES ($1, $2, $3, $4)`,
    [input.fiscal_year, input.type, input.amount, input.memo ?? null],
  );
}

export async function deleteDeduction(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM deductions WHERE id = $1`, [id]);
}

// ===== reports =====

/**
 * 指定年の 1〜12 月の income/expense 合計を返す。
 * データがない月も 0 埋めで 12 件返す。
 */
export async function getYearlyBreakdown(
  year: number,
): Promise<MonthlyBreakdownRow[]> {
  const db = await getDb();
  const start = `${year}-01-01`;
  const end = `${year + 1}-01-01`;
  const rows = await db.select<
    Array<{ month: string; type: string; total: number }>
  >(
    `SELECT strftime('%m', date) AS month,
            type,
            COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE date >= $1 AND date < $2
        AND type IN ('income', 'expense')
      GROUP BY month, type`,
    [start, end],
  );

  const result: MonthlyBreakdownRow[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    income: 0,
    expense: 0,
    net: 0,
  }));
  for (const row of rows) {
    const m = Number(row.month);
    if (m < 1 || m > 12) continue;
    if (row.type === "income") result[m - 1].income = row.total;
    else if (row.type === "expense") result[m - 1].expense = row.total;
  }
  for (const r of result) r.net = r.income - r.expense;
  return result;
}

/**
 * 指定期間のカテゴリ別集計。
 * month が指定された場合はその月だけ、それ以外は年間。
 * type は 'income' | 'expense'。
 */
export async function getCategoryBreakdown(
  year: number,
  month: number | null,
  type: "income" | "expense",
): Promise<CategoryBreakdownRow[]> {
  const db = await getDb();
  let start: string;
  let end: string;
  if (month) {
    start = `${year}-${String(month).padStart(2, "0")}-01`;
    const nm = month === 12 ? 1 : month + 1;
    const ny = month === 12 ? year + 1 : year;
    end = `${ny}-${String(nm).padStart(2, "0")}-01`;
  } else {
    start = `${year}-01-01`;
    end = `${year + 1}-01-01`;
  }

  return db.select<CategoryBreakdownRow[]>(
    `SELECT c.id                AS category_id,
            c.friendly_name     AS category_friendly_name,
            c.icon              AS category_icon,
            COALESCE(SUM(t.amount), 0) AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
      WHERE t.date >= $1 AND t.date < $2
        AND t.type = $3
      GROUP BY c.id, c.friendly_name, c.icon
      HAVING total > 0
      ORDER BY total DESC`,
    [start, end, type],
  );
}

/**
 * すべての口座について、現在残高（初期残高 + 収入 - 支出 + 移動受取 - 移動支払）を返す。
 */
export async function getAccountBalances(): Promise<AccountBalance[]> {
  const db = await getDb();
  const accounts = await listAccounts();

  // income/expense/transfer(out) は account_id 側で集計
  const outRows = await db.select<
    Array<{ account_id: number; type: string; total: number }>
  >(
    `SELECT account_id, type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE account_id IS NOT NULL
      GROUP BY account_id, type`,
  );

  // transfer(in) は to_account_id 側で集計
  const inRows = await db.select<
    Array<{ to_account_id: number; total: number }>
  >(
    `SELECT to_account_id, COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE type = 'transfer' AND to_account_id IS NOT NULL
      GROUP BY to_account_id`,
  );

  const map = new Map<number, AccountBalance>();
  for (const a of accounts) {
    map.set(a.id, {
      id: a.id,
      name: a.name,
      type: a.type,
      initial_balance: a.initial_balance,
      income_total: 0,
      expense_total: 0,
      transfer_in: 0,
      transfer_out: 0,
      balance: a.initial_balance,
    });
  }
  for (const row of outRows) {
    const b = map.get(row.account_id);
    if (!b) continue;
    if (row.type === "income") b.income_total = row.total;
    else if (row.type === "expense") b.expense_total = row.total;
    else if (row.type === "transfer") b.transfer_out = row.total;
  }
  for (const row of inRows) {
    const b = map.get(row.to_account_id);
    if (!b) continue;
    b.transfer_in = row.total;
  }
  for (const b of map.values()) {
    b.balance =
      b.initial_balance +
      b.income_total -
      b.expense_total +
      b.transfer_in -
      b.transfer_out;
  }

  return Array.from(map.values());
}

export async function listRecentEntries(limit = 10): Promise<RecentEntry[]> {
  const db = await getDb();
  return db.select<RecentEntry[]>(
    `SELECT t.id,
            t.date,
            t.type,
            t.amount,
            t.memo,
            c.friendly_name AS category_friendly_name,
            c.icon          AS category_icon,
            ct.name         AS contact_name
       FROM transactions t
  LEFT JOIN categories c  ON c.id = t.category_id
  LEFT JOIN contacts   ct ON ct.id = t.contact_id
   ORDER BY t.date DESC, t.id DESC
      LIMIT $1`,
    [limit],
  );
}

// ============================================================
// 定期取引 (recurring_rules)
// ============================================================

export async function listRecurringRules(): Promise<RecurringRule[]> {
  const db = await getDb();
  return db.select<RecurringRule[]>(
    `SELECT * FROM recurring_rules ORDER BY is_active DESC, name ASC`,
  );
}

export async function insertRecurringRule(
  input: NewRecurringRuleInput,
): Promise<number> {
  const db = await getDb();
  const result = await db.execute(
    `INSERT INTO recurring_rules
       (name, type, amount, category_id, account_id, to_account_id, contact_id,
        memo, frequency, day_of_month, start_date, end_date, is_active)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      input.name,
      input.type,
      input.amount,
      input.category_id,
      input.account_id,
      input.to_account_id ?? null,
      input.contact_id ?? null,
      input.memo ?? null,
      input.frequency ?? "monthly",
      input.day_of_month,
      input.start_date,
      input.end_date ?? null,
      input.is_active === false ? 0 : 1,
    ],
  );
  return Number(result.lastInsertId);
}

export async function updateRecurringRule(
  id: number,
  input: NewRecurringRuleInput,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE recurring_rules
        SET name = $1, type = $2, amount = $3, category_id = $4, account_id = $5,
            to_account_id = $6, contact_id = $7, memo = $8, frequency = $9,
            day_of_month = $10, start_date = $11, end_date = $12, is_active = $13,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $14`,
    [
      input.name,
      input.type,
      input.amount,
      input.category_id,
      input.account_id,
      input.to_account_id ?? null,
      input.contact_id ?? null,
      input.memo ?? null,
      input.frequency ?? "monthly",
      input.day_of_month,
      input.start_date,
      input.end_date ?? null,
      input.is_active === false ? 0 : 1,
      id,
    ],
  );
}

export async function deleteRecurringRule(id: number): Promise<void> {
  const db = await getDb();
  await db.execute(`DELETE FROM recurring_rules WHERE id = $1`, [id]);
}

export async function markRecurringPosted(
  id: number,
  date: string,
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE recurring_rules SET last_posted_date = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
    [date, id],
  );
}

// ============================================================
// 請求書 (invoices / invoice_items)
// ============================================================

export async function listInvoices(): Promise<
  Array<Invoice & { contact_name: string | null }>
> {
  const db = await getDb();
  return db.select<Array<Invoice & { contact_name: string | null }>>(
    `SELECT i.*, c.name AS contact_name
       FROM invoices i
  LEFT JOIN contacts c ON c.id = i.contact_id
   ORDER BY i.issue_date DESC, i.id DESC`,
  );
}

export async function getInvoice(id: number): Promise<InvoiceWithItems | null> {
  const db = await getDb();
  const invoices = await db.select<
    Array<Invoice & { contact_name: string | null }>
  >(
    `SELECT i.*, c.name AS contact_name
       FROM invoices i
  LEFT JOIN contacts c ON c.id = i.contact_id
      WHERE i.id = $1`,
    [id],
  );
  if (invoices.length === 0) return null;
  const items = await db.select<InvoiceItem[]>(
    `SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY sort_order ASC, id ASC`,
    [id],
  );
  return { ...invoices[0], items };
}

/**
 * 次の請求書番号を生成する。settings.invoice_prefix + invoice_next_number。
 */
export async function generateNextInvoiceNumber(): Promise<string> {
  const s = await getSettings();
  const prefix = s.invoice_prefix || "INV-";
  const next = s.invoice_next_number || 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

/**
 * 請求書の明細から集計して subtotal / tax / total を計算する。
 */
export function calculateInvoiceTotals(
  items: Array<{ quantity: number; unit_price: number; tax_rate: number }>,
): { subtotal: number; tax_amount: number; total: number } {
  let subtotal = 0;
  let taxAmount = 0;
  for (const item of items) {
    const amount = Math.round(item.quantity * item.unit_price);
    subtotal += amount;
    taxAmount += Math.floor((amount * item.tax_rate) / 100);
  }
  return { subtotal, tax_amount: taxAmount, total: subtotal + taxAmount };
}

export async function insertInvoice(input: NewInvoiceInput): Promise<number> {
  const db = await getDb();
  const totals = calculateInvoiceTotals(input.items);
  const invoiceNumber = input.invoice_number || (await generateNextInvoiceNumber());

  const result = await db.execute(
    `INSERT INTO invoices
       (invoice_number, issue_date, due_date, contact_id, status, subject,
        subtotal, tax_amount, total, memo)
     VALUES ($1, $2, $3, $4, 'draft', $5, $6, $7, $8, $9)`,
    [
      invoiceNumber,
      input.issue_date,
      input.due_date ?? null,
      input.contact_id,
      input.subject ?? null,
      totals.subtotal,
      totals.tax_amount,
      totals.total,
      input.memo ?? null,
    ],
  );
  const invoiceId = Number(result.lastInsertId);

  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    const amount = Math.round(item.quantity * item.unit_price);
    await db.execute(
      `INSERT INTO invoice_items
         (invoice_id, description, quantity, unit_price, tax_rate, amount, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        invoiceId,
        item.description,
        item.quantity,
        item.unit_price,
        item.tax_rate,
        amount,
        i,
      ],
    );
  }

  // settings.invoice_next_number をインクリメント
  if (!input.invoice_number) {
    const s = await getSettings();
    await db.execute(
      `UPDATE settings SET invoice_next_number = $1 WHERE id = 1`,
      [(s.invoice_next_number || 1) + 1],
    );
  }

  return invoiceId;
}

export async function updateInvoice(
  id: number,
  input: NewInvoiceInput,
): Promise<void> {
  const db = await getDb();
  const totals = calculateInvoiceTotals(input.items);

  await db.execute(
    `UPDATE invoices
        SET issue_date = $1, due_date = $2, contact_id = $3, subject = $4,
            subtotal = $5, tax_amount = $6, total = $7, memo = $8,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $9`,
    [
      input.issue_date,
      input.due_date ?? null,
      input.contact_id,
      input.subject ?? null,
      totals.subtotal,
      totals.tax_amount,
      totals.total,
      input.memo ?? null,
      id,
    ],
  );

  // 明細を作り直す
  await db.execute(`DELETE FROM invoice_items WHERE invoice_id = $1`, [id]);
  for (let i = 0; i < input.items.length; i++) {
    const item = input.items[i];
    const amount = Math.round(item.quantity * item.unit_price);
    await db.execute(
      `INSERT INTO invoice_items
         (invoice_id, description, quantity, unit_price, tax_rate, amount, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [id, item.description, item.quantity, item.unit_price, item.tax_rate, amount, i],
    );
  }
}

export async function updateInvoiceStatus(
  id: number,
  status: InvoiceStatus,
  options: { paid_date?: string | null; linked_transaction_id?: number | null } = {},
): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE invoices
        SET status = $1,
            paid_date = $2,
            linked_transaction_id = $3,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = $4`,
    [
      status,
      options.paid_date ?? null,
      options.linked_transaction_id ?? null,
      id,
    ],
  );
}

export async function deleteInvoice(id: number): Promise<void> {
  const db = await getDb();
  // invoice_items は ON DELETE CASCADE
  await db.execute(`DELETE FROM invoices WHERE id = $1`, [id]);
}

export async function updateInvoiceIssuerSettings(input: {
  invoice_registration_number: string;
  invoice_bank_info: string;
  invoice_prefix: string;
  invoice_next_number: number;
}): Promise<void> {
  const db = await getDb();
  await db.execute(
    `UPDATE settings
        SET invoice_registration_number = $1,
            invoice_bank_info = $2,
            invoice_prefix = $3,
            invoice_next_number = $4,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = 1`,
    [
      input.invoice_registration_number,
      input.invoice_bank_info,
      input.invoice_prefix,
      input.invoice_next_number,
    ],
  );
}
