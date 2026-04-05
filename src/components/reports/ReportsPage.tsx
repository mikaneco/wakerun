import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import { BarChart3, PieChart, Wallet } from "lucide-react";
import { cn } from "@/lib/cn";
import { MonthlyReport } from "./MonthlyReport";
import { CategoryReport } from "./CategoryReport";
import { BalanceReport } from "./BalanceReport";

const TABS = [
  { to: "monthly", label: "月ごとのまとめ", icon: BarChart3 },
  { to: "categories", label: "カテゴリ別のまとめ", icon: PieChart },
  { to: "balance", label: "残高の確認", icon: Wallet },
];

export function ReportsPage() {
  return (
    <div className="max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">レポート</h1>
        <p className="text-sm text-text-muted mt-1">
          お金の流れを色々な角度から見てみましょう。
        </p>
      </div>

      <div className="flex gap-1 border-b border-border mb-6">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors",
                  isActive
                    ? "border-primary text-primary"
                    : "border-transparent text-text-muted hover:text-text",
                )
              }
            >
              <Icon size={16} />
              {t.label}
            </NavLink>
          );
        })}
      </div>

      <Routes>
        <Route index element={<Navigate to="monthly" replace />} />
        <Route path="monthly" element={<MonthlyReport />} />
        <Route path="categories" element={<CategoryReport />} />
        <Route path="balance" element={<BalanceReport />} />
      </Routes>
    </div>
  );
}
