import { useEffect, useState } from "react";
import { MonthlySummaryCard } from "./MonthlySummaryCard";
import { QuickActionButtons } from "./QuickActionButtons";
import { RecentEntriesList } from "./RecentEntriesList";
import { TipCard } from "./TipCard";
import { useSessionStore } from "@/stores/sessionStore";
import { getMonthlySummary, listRecentEntries } from "@/lib/db";
import type { MonthlySummary, RecentEntry } from "@/types";

function greet(hour: number): string {
  if (hour < 5) return "こんばんは";
  if (hour < 11) return "おはようございます";
  if (hour < 18) return "こんにちは";
  return "こんばんは";
}

export function HomePage() {
  const settings = useSessionStore((s) => s.settings);
  const [summary, setSummary] = useState<MonthlySummary | null>(null);
  const [entries, setEntries] = useState<RecentEntry[] | null>(null);

  useEffect(() => {
    const now = new Date();
    getMonthlySummary(now.getFullYear(), now.getMonth() + 1).then(setSummary);
    listRecentEntries(10).then(setEntries);
  }, []);

  const now = new Date();
  const hello = greet(now.getHours());
  const name = settings?.user_name ?? "";

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">
          {hello}、{name} さん
        </h1>
        <p className="text-sm text-text-muted mt-1">
          {now.getFullYear()}年 {now.getMonth() + 1}月のまとめをお届けします。
        </p>
      </div>

      <MonthlySummaryCard
        summary={summary}
        year={now.getFullYear()}
        month={now.getMonth() + 1}
      />

      <QuickActionButtons />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <RecentEntriesList entries={entries} />
        </div>
        <div>
          <TipCard />
        </div>
      </div>
    </div>
  );
}
