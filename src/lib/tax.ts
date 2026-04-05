/**
 * 税額計算ロジック（2024 年度基準・参考値）
 *
 * ⚠️ 免責: あくまで概算です。実際の申告は税理士や国税庁の公式計算に従ってください。
 */

import {
  getDb,
  listAccounts,
  listCategories,
  listFixedAssets,
  listAllocationRules,
  listDeductions,
} from "@/lib/db";
import {
  calculateDepreciationForYear,
  totalDepreciationForYear,
} from "@/lib/depreciation";
import type {
  AccountType,
  DepreciationMethod,
  FixedAsset,
  TaxFilingType,
} from "@/types";

const TAX_BRACKETS = [
  { min: 0, max: 1_950_000, rate: 0.05, deduction: 0 },
  { min: 1_950_000, max: 3_300_000, rate: 0.1, deduction: 97_500 },
  { min: 3_300_000, max: 6_950_000, rate: 0.2, deduction: 427_500 },
  { min: 6_950_000, max: 9_000_000, rate: 0.23, deduction: 636_000 },
  { min: 9_000_000, max: 18_000_000, rate: 0.33, deduction: 1_536_000 },
  { min: 18_000_000, max: 40_000_000, rate: 0.4, deduction: 2_796_000 },
  { min: 40_000_000, max: Infinity, rate: 0.45, deduction: 4_796_000 },
];

export const BASIC_DEDUCTION = 480_000; // 基礎控除
export const BLUE_65_DEDUCTION = 650_000;
export const BLUE_10_DEDUCTION = 100_000;

export function calculateIncomeTax(taxableIncome: number): number {
  if (taxableIncome <= 0) return 0;
  const bracket = TAX_BRACKETS.find(
    (b) => taxableIncome > b.min && taxableIncome <= b.max,
  );
  if (!bracket) return 0;
  return Math.max(0, Math.floor(taxableIncome * bracket.rate - bracket.deduction));
}

// ===== 貸借対照表 =====

export interface BalanceSheetRow {
  id: number;
  name: string;
  type: AccountType;
  opening: number; // 期首残高
  closing: number; // 期末残高
}

export interface BalanceSheet {
  assets: BalanceSheetRow[];
  liabilities: BalanceSheetRow[];
  assetsOpeningTotal: number;
  assetsClosingTotal: number;
  liabilitiesOpeningTotal: number;
  liabilitiesClosingTotal: number;
  netWorthOpening: number; // 資本（元入金 + 当期純利益）= 資産 - 負債
  netWorthClosing: number;
}

/**
 * 指定年度の貸借対照表（簡易版）を構築する。
 *
 * - cash / bank / epay 口座は資産側
 * - credit_card 口座は利用残高を未払金（負債）として扱う
 * - 期首 = account.initial_balance + 前年末までの取引の累計
 * - 期末 = 期首 + 本年の取引
 */
export async function buildBalanceSheet(year: number): Promise<BalanceSheet> {
  const db = await getDb();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year + 1}-01-01`;

  const accounts = await listAccounts();
  const assets: BalanceSheetRow[] = [];
  const liabilities: BalanceSheetRow[] = [];

  for (const a of accounts) {
    // account_id 側から見た流出・流入
    const outRows = await db.select<
      Array<{
        prior_in: number;
        prior_out: number;
        prior_trans_out: number;
        curr_in: number;
        curr_out: number;
        curr_trans_out: number;
      }>
    >(
      `SELECT
          COALESCE(SUM(CASE WHEN type='income'   AND date < $1 THEN amount END), 0) AS prior_in,
          COALESCE(SUM(CASE WHEN type='expense'  AND date < $1 THEN amount END), 0) AS prior_out,
          COALESCE(SUM(CASE WHEN type='transfer' AND date < $1 THEN amount END), 0) AS prior_trans_out,
          COALESCE(SUM(CASE WHEN type='income'   AND date >= $1 AND date < $2 THEN amount END), 0) AS curr_in,
          COALESCE(SUM(CASE WHEN type='expense'  AND date >= $1 AND date < $2 THEN amount END), 0) AS curr_out,
          COALESCE(SUM(CASE WHEN type='transfer' AND date >= $1 AND date < $2 THEN amount END), 0) AS curr_trans_out
       FROM transactions
       WHERE account_id = $3`,
      [yearStart, yearEnd, a.id],
    );
    const o = outRows[0] ?? {
      prior_in: 0,
      prior_out: 0,
      prior_trans_out: 0,
      curr_in: 0,
      curr_out: 0,
      curr_trans_out: 0,
    };

    // to_account_id 側（移動受取）
    const inRows = await db.select<
      Array<{ prior_trans_in: number; curr_trans_in: number }>
    >(
      `SELECT
          COALESCE(SUM(CASE WHEN date < $1 THEN amount END), 0) AS prior_trans_in,
          COALESCE(SUM(CASE WHEN date >= $1 AND date < $2 THEN amount END), 0) AS curr_trans_in
       FROM transactions
       WHERE type = 'transfer' AND to_account_id = $3`,
      [yearStart, yearEnd, a.id],
    );
    const i = inRows[0] ?? { prior_trans_in: 0, curr_trans_in: 0 };

    const opening =
      a.initial_balance +
      o.prior_in -
      o.prior_out -
      o.prior_trans_out +
      i.prior_trans_in;
    const closing =
      opening + o.curr_in - o.curr_out - o.curr_trans_out + i.curr_trans_in;

    if (a.type === "credit_card") {
      // 負債側: クレジットカードは「引き落とし前の未払金」として絶対値で計上
      liabilities.push({
        id: a.id,
        name: a.name,
        type: a.type,
        opening: Math.abs(opening < 0 ? opening : 0),
        closing: Math.abs(closing < 0 ? closing : 0),
      });
    } else {
      assets.push({
        id: a.id,
        name: a.name,
        type: a.type,
        opening,
        closing,
      });
    }
  }

  const assetsOpeningTotal = assets.reduce((s, r) => s + r.opening, 0);
  const assetsClosingTotal = assets.reduce((s, r) => s + r.closing, 0);
  const liabilitiesOpeningTotal = liabilities.reduce(
    (s, r) => s + r.opening,
    0,
  );
  const liabilitiesClosingTotal = liabilities.reduce(
    (s, r) => s + r.closing,
    0,
  );

  return {
    assets,
    liabilities,
    assetsOpeningTotal,
    assetsClosingTotal,
    liabilitiesOpeningTotal,
    liabilitiesClosingTotal,
    netWorthOpening: assetsOpeningTotal - liabilitiesOpeningTotal,
    netWorthClosing: assetsClosingTotal - liabilitiesClosingTotal,
  };
}

// ===== 減価償却明細 =====

export interface DepreciationScheduleRow {
  asset: FixedAsset;
  year_number: number;
  annual_depreciation: number;
  accumulated: number;
  remaining_book_value: number;
  method: DepreciationMethod;
}

export function buildDepreciationSchedule(
  assets: FixedAsset[],
  fiscalYear: number,
): DepreciationScheduleRow[] {
  const rows: DepreciationScheduleRow[] = [];
  for (const a of assets) {
    const r = calculateDepreciationForYear(a, fiscalYear);
    if (!r) continue;
    rows.push({
      asset: a,
      year_number: r.year_number,
      annual_depreciation: r.annual_depreciation,
      accumulated: r.accumulated,
      remaining_book_value: r.remaining_book_value,
      method: a.depreciation_method,
    });
  }
  return rows;
}

export interface CategorySubtotal {
  code: string;
  friendly_name: string;
  official_name: string;
  icon: string | null;
  raw_total: number; // 帳簿上の合計
  allocation_percent: number; // 家事按分の事業使用率（按分ルールなければ 100）
  deductible: number; // 経費計上される金額
}

export interface TaxReturnData {
  year: number;
  filingType: TaxFilingType;
  // P/L
  incomeSubtotals: CategorySubtotal[];
  expenseSubtotals: CategorySubtotal[];
  totalIncome: number;
  totalExpense: number; // 家事按分後
  depreciation: number; // 減価償却費
  grossProfit: number; // 所得金額（青色申告控除前）
  // 控除
  blueDeduction: number;
  socialInsurance: number;
  lifeInsurance: number;
  earthquakeInsurance: number;
  ideco: number;
  smallBizMutual: number;
  medical: number;
  donation: number;
  spouse: number;
  dependent: number;
  otherDeductions: number;
  totalDeductions: number;
  basicDeduction: number;
  // 課税所得と税額
  taxableIncome: number;
  incomeTax: number;
  // 月別
  monthlySalesRows: Array<{ month: number; sales: number; purchases: number }>;
}

/**
 * 確定申告に必要な全数値を集計する。
 */
export async function buildTaxReturnData(
  year: number,
  filingType: TaxFilingType,
): Promise<TaxReturnData> {
  const db = await getDb();
  const yearStart = `${year}-01-01`;
  const yearEnd = `${year + 1}-01-01`;

  const categories = await listCategories();
  const allocations = await listAllocationRules();
  const allocMap = new Map<number, number>();
  for (const a of allocations) allocMap.set(a.category_id, a.business_percent);

  // カテゴリ別集計
  const rows = await db.select<
    Array<{ category_id: number; type: string; total: number }>
  >(
    `SELECT category_id, type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE date >= $1 AND date < $2
        AND category_id IS NOT NULL
      GROUP BY category_id, type`,
    [yearStart, yearEnd],
  );

  const catMap = new Map(categories.map((c) => [c.id, c]));

  const incomeSubtotals: CategorySubtotal[] = [];
  const expenseSubtotals: CategorySubtotal[] = [];

  for (const row of rows) {
    const c = catMap.get(row.category_id);
    if (!c) continue;
    const pct = allocMap.get(c.id) ?? 100;
    const deductible =
      c.type === "expense" ? Math.floor((row.total * pct) / 100) : row.total;
    const entry: CategorySubtotal = {
      code: c.code,
      friendly_name: c.friendly_name,
      official_name: c.official_name,
      icon: c.icon,
      raw_total: row.total,
      allocation_percent: pct,
      deductible,
    };
    if (row.type === "income") incomeSubtotals.push(entry);
    else if (row.type === "expense") expenseSubtotals.push(entry);
  }

  incomeSubtotals.sort((a, b) => b.raw_total - a.raw_total);
  expenseSubtotals.sort((a, b) => b.deductible - a.deductible);

  const totalIncome = incomeSubtotals.reduce((s, r) => s + r.raw_total, 0);
  const totalExpense = expenseSubtotals.reduce((s, r) => s + r.deductible, 0);

  // 減価償却
  const assets = await listFixedAssets();
  const depreciation = totalDepreciationForYear(assets, year);

  const grossProfit = totalIncome - totalExpense - depreciation;

  // 青色申告特別控除（所得の範囲内で）
  const blueCap =
    filingType === "blue65"
      ? BLUE_65_DEDUCTION
      : filingType === "blue10"
        ? BLUE_10_DEDUCTION
        : 0;
  const blueDeduction = Math.max(0, Math.min(blueCap, grossProfit));

  // 控除
  const deductions = await listDeductions(year);
  const byType = new Map<string, number>();
  for (const d of deductions) {
    byType.set(d.type, (byType.get(d.type) ?? 0) + d.amount);
  }

  const socialInsurance = byType.get("social_insurance") ?? 0;
  const lifeInsurance = Math.min(120_000, byType.get("life_insurance") ?? 0);
  const earthquakeInsurance = Math.min(50_000, byType.get("earthquake_insurance") ?? 0);
  const ideco = byType.get("ideco") ?? 0;
  const smallBizMutual = byType.get("small_biz_mutual") ?? 0;
  // 医療費控除: 年間 10 万円超過分
  const medicalRaw = byType.get("medical") ?? 0;
  const medical = Math.max(0, medicalRaw - 100_000);
  const donation = byType.get("donation") ?? 0;
  const spouse = byType.get("spouse") ?? 0;
  const dependent = byType.get("dependent") ?? 0;

  const otherDeductions =
    socialInsurance +
    lifeInsurance +
    earthquakeInsurance +
    ideco +
    smallBizMutual +
    medical +
    donation +
    spouse +
    dependent;

  const totalDeductions = BASIC_DEDUCTION + blueDeduction + otherDeductions;
  const taxableIncome = Math.max(
    0,
    Math.floor((grossProfit - blueDeduction - otherDeductions - BASIC_DEDUCTION) / 1000) * 1000,
  );
  const incomeTax = calculateIncomeTax(taxableIncome);

  // 月別売上
  const monthlyRows = await db.select<
    Array<{ month: string; type: string; total: number }>
  >(
    `SELECT strftime('%m', date) AS month, type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
      WHERE date >= $1 AND date < $2
        AND type IN ('income', 'expense')
      GROUP BY month, type`,
    [yearStart, yearEnd],
  );
  const monthlySalesRows = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    sales: 0,
    purchases: 0,
  }));
  for (const r of monthlyRows) {
    const m = Number(r.month);
    if (m < 1 || m > 12) continue;
    if (r.type === "income") monthlySalesRows[m - 1].sales = r.total;
    else if (r.type === "expense") monthlySalesRows[m - 1].purchases = r.total;
  }

  return {
    year,
    filingType,
    incomeSubtotals,
    expenseSubtotals,
    totalIncome,
    totalExpense,
    depreciation,
    grossProfit,
    blueDeduction,
    socialInsurance,
    lifeInsurance,
    earthquakeInsurance,
    ideco,
    smallBizMutual,
    medical,
    donation,
    spouse,
    dependent,
    otherDeductions,
    totalDeductions,
    basicDeduction: BASIC_DEDUCTION,
    taxableIncome,
    incomeTax,
    monthlySalesRows,
  };
}

/**
 * 提出書類をまとめて出力するために必要な全データをまとめて取得する。
 */
export interface SubmissionBundle {
  data: TaxReturnData;
  balanceSheet: BalanceSheet;
  depreciationSchedule: DepreciationScheduleRow[];
  fixedAssets: FixedAsset[];
}

export async function buildSubmissionBundle(
  year: number,
  filingType: TaxFilingType,
): Promise<SubmissionBundle> {
  const [data, balanceSheet, fixedAssets] = await Promise.all([
    buildTaxReturnData(year, filingType),
    buildBalanceSheet(year),
    listFixedAssets(),
  ]);
  const depreciationSchedule = buildDepreciationSchedule(fixedAssets, year);
  return { data, balanceSheet, depreciationSchedule, fixedAssets };
}
