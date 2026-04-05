import { ArrowDownCircle, ArrowUpCircle, TrendingUp } from "lucide-react";
import { Card, CardBody } from "@/components/ui/Card";
import type { MonthlySummary } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

interface Props {
  summary: MonthlySummary | null;
  year: number;
  month: number;
}

export function MonthlySummaryCard({ summary, year, month }: Props) {
  const income = summary?.income ?? 0;
  const expense = summary?.expense ?? 0;
  const net = summary?.net ?? 0;

  return (
    <Card>
      <CardBody className="py-6">
        <div className="flex items-center justify-between mb-5">
          <div className="text-sm font-medium text-text-muted">
            {year}年 {month}月のまとめ
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <StatBlock
            icon={<ArrowDownCircle size={20} />}
            label="受け取ったお金"
            value={yen(income)}
            tone="positive"
          />
          <StatBlock
            icon={<ArrowUpCircle size={20} />}
            label="使ったお金"
            value={yen(expense)}
            tone="negative"
          />
          <StatBlock
            icon={<TrendingUp size={20} />}
            label="残ったお金"
            value={yen(net)}
            tone="primary"
            highlight
          />
        </div>
      </CardBody>
    </Card>
  );
}

function StatBlock({
  icon,
  label,
  value,
  tone,
  highlight,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  tone: "positive" | "negative" | "primary";
  highlight?: boolean;
}) {
  const toneBg = {
    positive: "bg-positive-soft text-positive",
    negative: "bg-negative-soft text-negative",
    primary: "bg-primary-soft text-primary",
  }[tone];

  return (
    <div
      className={
        highlight
          ? "rounded-lg border border-primary/20 bg-primary-soft/50 p-4"
          : "rounded-lg border border-border p-4"
      }
    >
      <div className="flex items-center gap-2 text-text-muted text-xs">
        <div
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${toneBg}`}
        >
          {icon}
        </div>
        <span>{label}</span>
      </div>
      <div className="mt-3 text-2xl font-bold tabular text-text">{value}</div>
    </div>
  );
}
