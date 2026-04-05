import { getDb } from "@/lib/db";
import type { Settings } from "@/types";

export type AdvicePriority = "low" | "medium" | "high";

export interface Advice {
  key: string;
  message: string;
  priority: AdvicePriority;
  action?: { label: string; link: string };
}

/**
 * アドバイスエンジンが評価に使うスナップショット。
 * DB から一度に集計してルールに渡す。
 */
export interface AdviceContext {
  settings: Settings;
  currentMonth: number; // 1-12
  monthlyEntryCount: number;
  totalIncomeThisYear: number;
  annualExpenseTotal: number;
  entertainmentExpense: number; // 接待交際費の年間合計
  hasHomeOfficeExpenses: boolean;
  allocationRulesCount: number;
  deductionTypes: Set<string>;
  dismissedKeys: Set<string>;
}

interface AdviceRule {
  key: string;
  priority: AdvicePriority;
  condition: (ctx: AdviceContext) => boolean;
  message: (ctx: AdviceContext) => string;
  action?: { label: string; link: string };
}

const ADVICE_RULES: AdviceRule[] = [
  {
    key: "suggest_blue_filing",
    priority: "high",
    condition: (ctx) =>
      ctx.settings.tax_filing_type === "white" && ctx.monthlyEntryCount >= 10,
    message: () =>
      "帳簿をしっかりつけていますね！青色申告に切り替えると、最大65万円の税金の割引が受けられます。",
    action: { label: "詳しく見る", link: "/settings/profile" },
  },
  {
    key: "high_entertainment_ratio",
    priority: "medium",
    condition: (ctx) =>
      ctx.totalIncomeThisYear > 0 &&
      ctx.entertainmentExpense / ctx.totalIncomeThisYear > 0.1,
    message: () =>
      "接待・飲食代の割合が売上の10%を超えています。税務調査で確認されやすいポイントなので、メモをしっかり残しておきましょう。",
  },
  {
    key: "remind_social_insurance",
    priority: "medium",
    condition: (ctx) =>
      ctx.currentMonth >= 1 && !ctx.deductionTypes.has("social_insurance"),
    message: () =>
      "国民健康保険や年金の支払い、記録していますか？確定申告で税金の割引になります。",
    action: { label: "控除を入力する", link: "/tax-return" },
  },
  {
    key: "approaching_tax_threshold",
    priority: "high",
    condition: (ctx) => ctx.totalIncomeThisYear > 9000000,
    message: () =>
      "売上が 1,000 万円に近づいています。超えると 2 年後から消費税の申告が必要になる可能性があります。",
  },
  {
    key: "year_end_reminder",
    priority: "high",
    condition: (ctx) => ctx.currentMonth === 12,
    message: () =>
      "年末です！確定申告の準備を始めましょう。「確定申告」メニューからスタートできます。",
    action: { label: "準備を始める", link: "/tax-return" },
  },
  {
    key: "no_allocation_rules",
    priority: "high",
    condition: (ctx) => ctx.hasHomeOfficeExpenses && ctx.allocationRulesCount === 0,
    message: () =>
      "自宅の家賃や光熱費を記録していますが、「プライベートと仕事の分け方」の設定がまだです。設定すると正しく経費にできます。",
    action: { label: "設定する", link: "/settings/allocation" },
  },
  {
    key: "suggest_ideco",
    priority: "low",
    condition: (ctx) =>
      ctx.totalIncomeThisYear > 3000000 && !ctx.deductionTypes.has("ideco"),
    message: () =>
      "iDeCo（個人型確定拠出年金）を使うと、掛け金が全額「税金の割引」になります。フリーランスは月額 6.8 万円まで加入できます。",
  },
  {
    key: "suggest_small_biz_mutual",
    priority: "low",
    condition: (ctx) =>
      ctx.totalIncomeThisYear > 5000000 &&
      !ctx.deductionTypes.has("small_biz_mutual"),
    message: () =>
      "小規模企業共済に加入すると、掛け金が全額「税金の割引」になり、将来は退職金として受け取れます。",
  },
  {
    key: "welcome",
    priority: "low",
    condition: (ctx) => ctx.monthlyEntryCount === 0,
    message: () =>
      "Wakerunへようこそ！ まずは「受け取ったお金」か「使ったお金」を 1 件記録してみましょう。",
  },
];

/**
 * DB から集計して AdviceContext を構築する。
 */
export async function buildAdviceContext(
  settings: Settings,
): Promise<AdviceContext> {
  const db = await getDb();
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const nm = month === 12 ? 1 : month + 1;
  const ny = month === 12 ? year + 1 : year;
  const monthEnd = `${ny}-${String(nm).padStart(2, "0")}-01`;
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year + 1}-01-01`;

  const [{ n: monthlyEntryCount }] = await db.select<Array<{ n: number }>>(
    `SELECT COUNT(*) AS n FROM transactions WHERE date >= $1 AND date < $2`,
    [monthStart, monthEnd],
  );

  const incomeRows = await db.select<Array<{ total: number }>>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
      WHERE type = 'income' AND date >= $1 AND date < $2`,
    [yearStart, yearEnd],
  );
  const totalIncomeThisYear = incomeRows[0]?.total ?? 0;

  const expenseRows = await db.select<Array<{ total: number }>>(
    `SELECT COALESCE(SUM(amount), 0) AS total FROM transactions
      WHERE type = 'expense' AND date >= $1 AND date < $2`,
    [yearStart, yearEnd],
  );
  const annualExpenseTotal = expenseRows[0]?.total ?? 0;

  const entRows = await db.select<Array<{ total: number }>>(
    `SELECT COALESCE(SUM(t.amount), 0) AS total
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
      WHERE t.type = 'expense'
        AND c.code = 'entertainment'
        AND t.date >= $1 AND t.date < $2`,
    [yearStart, yearEnd],
  );
  const entertainmentExpense = entRows[0]?.total ?? 0;

  const homeRows = await db.select<Array<{ n: number }>>(
    `SELECT COUNT(*) AS n
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
      WHERE c.code IN ('rent', 'utilities')
        AND t.date >= $1 AND t.date < $2`,
    [yearStart, yearEnd],
  );
  const hasHomeOfficeExpenses = (homeRows[0]?.n ?? 0) > 0;

  const allocRows = await db.select<Array<{ n: number }>>(
    `SELECT COUNT(*) AS n FROM allocation_rules`,
  );
  const allocationRulesCount = allocRows[0]?.n ?? 0;

  const dedRows = await db.select<Array<{ type: string }>>(
    `SELECT DISTINCT type FROM deductions WHERE fiscal_year = $1`,
    [year],
  );
  const deductionTypes = new Set(dedRows.map((r) => r.type));

  const dismissedRows = await db.select<Array<{ advice_key: string }>>(
    `SELECT advice_key FROM advice_log WHERE dismissed = 1`,
  );
  const dismissedKeys = new Set(dismissedRows.map((r) => r.advice_key));

  return {
    settings,
    currentMonth: month,
    monthlyEntryCount,
    totalIncomeThisYear,
    annualExpenseTotal,
    entertainmentExpense,
    hasHomeOfficeExpenses,
    allocationRulesCount,
    deductionTypes,
    dismissedKeys,
  };
}

export function evaluateAdvice(ctx: AdviceContext): Advice[] {
  const priorityOrder: Record<AdvicePriority, number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  return ADVICE_RULES.filter(
    (r) => !ctx.dismissedKeys.has(r.key) && r.condition(ctx),
  )
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
    .map((r) => ({
      key: r.key,
      priority: r.priority,
      message: r.message(ctx),
      action: r.action,
    }));
}

/**
 * 閉じる（もう出さない）
 */
export async function dismissAdvice(key: string): Promise<void> {
  const db = await getDb();
  await db.execute(
    `INSERT INTO advice_log (advice_key, dismissed) VALUES ($1, 1)`,
    [key],
  );
}
