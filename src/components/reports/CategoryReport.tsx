import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Icon } from "@/lib/icon";
import { cn } from "@/lib/cn";
import { getCategoryBreakdown } from "@/lib/db";
import type { CategoryBreakdownRow } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

type Scope = "month" | "year";
type Kind = "expense" | "income";

export function CategoryReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [scope, setScope] = useState<Scope>("month");
  const [kind, setKind] = useState<Kind>("expense");
  const [rows, setRows] = useState<CategoryBreakdownRow[] | null>(null);

  useEffect(() => {
    setRows(null);
    getCategoryBreakdown(year, scope === "month" ? month : null, kind).then(
      setRows,
    );
  }, [year, month, scope, kind]);

  const total = rows?.reduce((s, r) => s + r.total, 0) ?? 0;

  function shiftMonth(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {scope === "month" ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => shiftMonth(-1)}
                aria-label="前の月"
              >
                <ChevronLeft size={16} />
              </Button>
              <div className="text-lg font-bold text-text tabular">
                {year}年 {month}月
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => shiftMonth(1)}
                aria-label="次の月"
                disabled={
                  year >= now.getFullYear() && month >= now.getMonth() + 1
                }
              >
                <ChevronRight size={16} />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setYear((y) => y - 1)}
              >
                <ChevronLeft size={16} />
              </Button>
              <div className="text-lg font-bold text-text tabular">{year}年</div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setYear((y) => y + 1)}
                disabled={year >= now.getFullYear()}
              >
                <ChevronRight size={16} />
              </Button>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setScope("month")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium",
                scope === "month"
                  ? "bg-primary-soft text-primary"
                  : "text-text-muted",
              )}
            >
              月単位
            </button>
            <button
              type="button"
              onClick={() => setScope("year")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium",
                scope === "year"
                  ? "bg-primary-soft text-primary"
                  : "text-text-muted",
              )}
            >
              年単位
            </button>
          </div>
          <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => setKind("expense")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium",
                kind === "expense"
                  ? "bg-negative-soft text-negative"
                  : "text-text-muted",
              )}
            >
              使ったお金
            </button>
            <button
              type="button"
              onClick={() => setKind("income")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-medium",
                kind === "income"
                  ? "bg-positive-soft text-positive"
                  : "text-text-muted",
              )}
            >
              受け取ったお金
            </button>
          </div>
        </div>
      </div>

      <Card>
        <CardBody>
          <div className="flex items-baseline justify-between mb-4">
            <div className="text-sm font-medium text-text">
              {kind === "expense" ? "使ったお金" : "受け取ったお金"}の合計
            </div>
            <div
              className={`text-2xl font-bold tabular ${
                kind === "expense" ? "text-negative" : "text-positive"
              }`}
            >
              {yen(total)}
            </div>
          </div>

          {rows === null ? (
            <div className="py-10 text-center text-sm text-text-muted">
              読み込み中...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">
              この期間の記録はありません。
            </div>
          ) : (
            <ul className="space-y-3">
              {rows.map((r) => {
                const pct = total > 0 ? (r.total / total) * 100 : 0;
                return (
                  <li key={r.category_id}>
                    <div className="flex items-center gap-3 mb-1.5">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                        <Icon name={r.category_icon} size={16} />
                      </div>
                      <div className="flex-1 min-w-0 flex items-baseline justify-between gap-3">
                        <div className="font-medium text-text truncate">
                          {r.category_friendly_name}
                        </div>
                        <div className="flex items-baseline gap-2 shrink-0">
                          <span className="text-xs text-text-muted tabular">
                            {pct.toFixed(1)}%
                          </span>
                          <span className="tabular font-bold text-text">
                            {yen(r.total)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-sidebar-hover overflow-hidden ml-11">
                      <div
                        className={
                          kind === "expense" ? "h-full bg-negative" : "h-full bg-positive"
                        }
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
