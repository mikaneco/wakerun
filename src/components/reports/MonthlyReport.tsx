import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { getYearlyBreakdown } from "@/lib/db";
import type { MonthlyBreakdownRow } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

export function MonthlyReport() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [rows, setRows] = useState<MonthlyBreakdownRow[] | null>(null);

  useEffect(() => {
    setRows(null);
    getYearlyBreakdown(year).then(setRows);
  }, [year]);

  const totals = rows
    ? rows.reduce(
        (acc, r) => ({
          income: acc.income + r.income,
          expense: acc.expense + r.expense,
        }),
        { income: 0, expense: 0 },
      )
    : { income: 0, expense: 0 };
  const net = totals.income - totals.expense;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setYear((y) => y - 1)}
            aria-label="前の年"
          >
            <ChevronLeft size={16} />
          </Button>
          <div className="text-lg font-bold text-text tabular">{year}年</div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setYear((y) => y + 1)}
            aria-label="次の年"
            disabled={year >= now.getFullYear()}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SummaryBox label="年間の受け取り" value={yen(totals.income)} tone="positive" />
        <SummaryBox label="年間の支払い" value={yen(totals.expense)} tone="negative" />
        <SummaryBox label="差し引き" value={yen(net)} tone="primary" highlight />
      </div>

      <Card>
        <CardBody>
          <div className="text-sm font-medium text-text mb-4">月ごとのグラフ</div>
          {rows ? <YearlyBarChart rows={rows} /> : (
            <div className="py-10 text-center text-sm text-text-muted">
              読み込み中...
            </div>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-text-muted border-b border-border">
                <th className="text-left px-5 py-3 font-medium">月</th>
                <th className="text-right px-5 py-3 font-medium">受け取ったお金</th>
                <th className="text-right px-5 py-3 font-medium">使ったお金</th>
                <th className="text-right px-5 py-3 font-medium">差し引き</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows?.map((r) => (
                <tr key={r.month} className="hover:bg-sidebar-hover">
                  <td className="px-5 py-3 font-medium text-text">{r.month}月</td>
                  <td className="px-5 py-3 text-right tabular text-positive">
                    {r.income > 0 ? yen(r.income) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right tabular text-negative">
                    {r.expense > 0 ? yen(r.expense) : "—"}
                  </td>
                  <td className="px-5 py-3 text-right tabular font-bold text-text">
                    {r.income === 0 && r.expense === 0 ? "—" : yen(r.net)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}

function SummaryBox({
  label,
  value,
  tone,
  highlight,
}: {
  label: string;
  value: string;
  tone: "positive" | "negative" | "primary";
  highlight?: boolean;
}) {
  const toneText = {
    positive: "text-positive",
    negative: "text-negative",
    primary: "text-primary",
  }[tone];
  return (
    <div
      className={
        highlight
          ? "rounded-lg border border-primary/20 bg-primary-soft/40 p-4"
          : "rounded-lg border border-border bg-surface p-4"
      }
    >
      <div className="text-xs text-text-muted">{label}</div>
      <div className={`mt-2 text-2xl font-bold tabular ${toneText}`}>{value}</div>
    </div>
  );
}

function YearlyBarChart({ rows }: { rows: MonthlyBreakdownRow[] }) {
  const max = Math.max(
    1,
    ...rows.map((r) => Math.max(r.income, r.expense)),
  );
  // SVG 寸法
  const width = 760;
  const height = 240;
  const padTop = 12;
  const padBottom = 28;
  const padLeft = 8;
  const padRight = 8;
  const chartH = height - padTop - padBottom;
  const slotW = (width - padLeft - padRight) / 12;
  const barGap = 4;
  const barW = (slotW - barGap * 3) / 2;

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[640px]"
        role="img"
        aria-label="月別の収支グラフ"
      >
        {/* ベースライン */}
        <line
          x1={padLeft}
          x2={width - padRight}
          y1={height - padBottom}
          y2={height - padBottom}
          stroke="var(--color-border)"
          strokeWidth={1}
        />
        {rows.map((r, i) => {
          const x = padLeft + i * slotW + barGap;
          const incomeH = (r.income / max) * chartH;
          const expenseH = (r.expense / max) * chartH;
          const baseY = height - padBottom;
          return (
            <g key={r.month}>
              <rect
                x={x}
                y={baseY - incomeH}
                width={barW}
                height={incomeH}
                fill="var(--color-positive)"
                rx={2}
              />
              <rect
                x={x + barW + barGap}
                y={baseY - expenseH}
                width={barW}
                height={expenseH}
                fill="var(--color-negative)"
                rx={2}
              />
              <text
                x={x + barW + barGap / 2}
                y={height - 8}
                textAnchor="middle"
                fontSize={11}
                fill="var(--color-text-muted)"
              >
                {r.month}月
              </text>
            </g>
          );
        })}
      </svg>
      <div className="flex items-center gap-4 mt-3 text-xs text-text-muted">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-positive" />
          受け取ったお金
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-negative" />
          使ったお金
        </div>
      </div>
    </div>
  );
}
