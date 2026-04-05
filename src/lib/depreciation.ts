import type { FixedAsset } from "@/types";

export interface DepreciationResult {
  year: number;
  annual_depreciation: number;
  accumulated: number;
  remaining_book_value: number;
  year_number: number; // 取得からの経過年（1〜）
}

/**
 * 指定年度の減価償却費を計算する。
 * - 定額法: 毎年 (purchase_amount / useful_life)
 * - 定率法: ここでは簡易版として「残存価額 * (2/耐用年数)」の倍額法近似
 *   （国税庁の正確な償却率テーブルではなく MVP 向け概算）
 *
 * 初年度は取得月に応じた月割りを行う。
 */
export function calculateDepreciationForYear(
  asset: FixedAsset,
  fiscalYear: number,
): DepreciationResult | null {
  const purchaseDate = new Date(asset.purchase_date);
  const purchaseYear = purchaseDate.getFullYear();
  const purchaseMonth = purchaseDate.getMonth() + 1; // 1-12

  if (fiscalYear < purchaseYear) return null;

  const yearNumber = fiscalYear - purchaseYear + 1;
  if (yearNumber > asset.useful_life) {
    // 償却済み
    return {
      year: fiscalYear,
      annual_depreciation: 0,
      accumulated: asset.purchase_amount - 1, // 残存簿価 1 円
      remaining_book_value: 1,
      year_number: yearNumber,
    };
  }

  let annual = 0;
  let accumulated = 0;

  if (asset.depreciation_method === "straight") {
    const fullYearly = Math.floor(asset.purchase_amount / asset.useful_life);
    for (let y = 1; y <= yearNumber; y++) {
      if (y === 1) {
        // 初年度は月割り（購入月から12月まで）
        const months = 12 - purchaseMonth + 1;
        annual = Math.floor((fullYearly * months) / 12);
      } else if (y === yearNumber) {
        annual = fullYearly;
      }
      if (y < yearNumber) {
        const prev =
          y === 1 ? Math.floor((fullYearly * (12 - purchaseMonth + 1)) / 12) : fullYearly;
        accumulated += prev;
      }
    }
  } else {
    // 定率法（倍額法近似）
    const rate = 2 / asset.useful_life;
    let bookValue = asset.purchase_amount;
    for (let y = 1; y <= yearNumber; y++) {
      let dep = Math.floor(bookValue * rate);
      if (y === 1) {
        const months = 12 - purchaseMonth + 1;
        dep = Math.floor((dep * months) / 12);
      }
      if (bookValue - dep < 1) dep = bookValue - 1; // 残存簿価 1 円
      if (y === yearNumber) annual = dep;
      else accumulated += dep;
      bookValue -= dep;
    }
  }

  const remaining = asset.purchase_amount - accumulated - annual;
  return {
    year: fiscalYear,
    annual_depreciation: annual,
    accumulated: accumulated + annual,
    remaining_book_value: Math.max(1, remaining),
    year_number: yearNumber,
  };
}

/**
 * 全資産の指定年度の合計減価償却費
 */
export function totalDepreciationForYear(
  assets: FixedAsset[],
  fiscalYear: number,
): number {
  return assets.reduce((sum, a) => {
    const r = calculateDepreciationForYear(a, fiscalYear);
    return sum + (r?.annual_depreciation ?? 0);
  }, 0);
}
