import { Inbox } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { Icon } from "@/lib/icon";
import type { RecentEntry } from "@/types";

interface Props {
  entries: RecentEntry[] | null;
}

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

function formatDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${Number(m)}/${Number(d)}`;
}

export function RecentEntriesList({ entries }: Props) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>最近の記録</CardTitle>
      </CardHeader>
      <CardBody className="pt-0">
        {entries === null ? (
          <div className="py-6 text-sm text-text-muted">読み込み中...</div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-sidebar-hover text-text-muted">
              <Inbox size={22} />
            </div>
            <div className="mt-3 font-medium text-text">
              まだ記録がありません
            </div>
            <div className="text-sm text-text-muted mt-1">
              上のボタンから最初のお金の記録をつけてみましょう。
            </div>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {entries.map((e) => {
              const isIncome = e.type === "income";
              const color = isIncome ? "text-positive" : "text-negative";
              return (
                <li
                  key={e.id}
                  className="flex items-center gap-3 py-3"
                >
                  <div className="w-10 text-xs text-text-muted tabular text-center">
                    {formatDate(e.date)}
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                    <Icon name={e.category_icon} size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate font-medium text-text">
                      {e.category_friendly_name ?? "（カテゴリなし）"}
                    </div>
                    {(e.contact_name || e.memo) && (
                      <div className="truncate text-xs text-text-muted">
                        {e.contact_name || e.memo}
                      </div>
                    )}
                  </div>
                  <div className={`font-bold tabular ${color}`}>
                    {isIncome ? "+" : "-"}
                    {yen(e.amount)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
