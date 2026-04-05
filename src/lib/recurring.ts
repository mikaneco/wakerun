/**
 * 定期取引の自動ポスト処理。
 *
 * 起動時 (または手動実行) に、各ルールの「前回反映日 → 今日」の間で
 * 該当する月の day_of_month に相当する日付があれば、その分の取引を挿入する。
 */

import {
  insertTransaction,
  listRecurringRules,
  markRecurringPosted,
} from "@/lib/db";
import type { RecurringRule } from "@/types";

/**
 * 2 つの日付の間（両端含む）で、指定日 day_of_month に該当する日付を全て列挙する。
 * day_of_month が月末を超える場合は月末日に丸める。
 */
function enumerateMonthlyOccurrences(
  fromDate: Date,
  toDate: Date,
  dayOfMonth: number,
): Date[] {
  const result: Date[] = [];
  const cursor = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    1,
  );
  const end = new Date(toDate.getFullYear(), toDate.getMonth(), 1);

  while (cursor.getTime() <= end.getTime()) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    // その月の月末日
    const lastDay = new Date(year, month + 1, 0).getDate();
    const day = Math.min(dayOfMonth, lastDay);
    const occurrence = new Date(year, month, day);

    if (
      occurrence.getTime() >= fromDate.getTime() &&
      occurrence.getTime() <= toDate.getTime()
    ) {
      result.push(occurrence);
    }

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return result;
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export interface PostRecurringResult {
  ruleId: number;
  ruleName: string;
  postedDates: string[];
}

/**
 * 期日が来ている定期取引を全て取引として挿入し、last_posted_date を更新する。
 * 戻り値は実際に挿入された取引の一覧。
 */
export async function postDueRecurringRules(
  today: Date = new Date(),
): Promise<PostRecurringResult[]> {
  const rules = await listRecurringRules();
  const activeRules = rules.filter((r) => r.is_active === 1);

  const todayNormalized = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const results: PostRecurringResult[] = [];

  for (const rule of activeRules) {
    const posted = await postOneRule(rule, todayNormalized);
    if (posted.length > 0) {
      results.push({
        ruleId: rule.id,
        ruleName: rule.name,
        postedDates: posted,
      });
    }
  }

  return results;
}

async function postOneRule(
  rule: RecurringRule,
  today: Date,
): Promise<string[]> {
  if (rule.frequency !== "monthly") return [];

  // 開始日より前には遡らない
  const startDate = parseIso(rule.start_date);
  // 終了日があればそこで打ち止め
  const effectiveEnd = rule.end_date ? parseIso(rule.end_date) : null;

  // from は「last_posted_date の翌日」 or 「start_date」
  let from: Date;
  if (rule.last_posted_date) {
    const lastPosted = parseIso(rule.last_posted_date);
    from = new Date(
      lastPosted.getFullYear(),
      lastPosted.getMonth(),
      lastPosted.getDate() + 1,
    );
  } else {
    from = startDate;
  }

  // to は「今日」or「終了日」のうち早い方
  const to = effectiveEnd && effectiveEnd < today ? effectiveEnd : today;

  if (from > to) return [];

  const occurrences = enumerateMonthlyOccurrences(from, to, rule.day_of_month);
  if (occurrences.length === 0) return [];

  const postedDates: string[] = [];

  for (const occ of occurrences) {
    if (rule.account_id === null) continue;
    try {
      await insertTransaction({
        date: formatIso(occ),
        type: rule.type,
        amount: rule.amount,
        category_id: rule.category_id,
        account_id: rule.account_id,
        to_account_id: rule.to_account_id,
        contact_id: rule.contact_id,
        memo: rule.memo
          ? `${rule.memo} (定期取引: ${rule.name})`
          : `定期取引: ${rule.name}`,
      });
      postedDates.push(formatIso(occ));
    } catch {
      // 1 件失敗しても続行
    }
  }

  if (postedDates.length > 0) {
    await markRecurringPosted(rule.id, postedDates[postedDates.length - 1]);
  }

  return postedDates;
}
