import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  FileText,
  Inbox,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/cn";
import { deleteInvoice, listInvoices } from "@/lib/db";
import { toast } from "@/stores/toastStore";
import type { Invoice, InvoiceStatus } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

const STATUS_META: Record<
  InvoiceStatus,
  { label: string; bg: string; text: string; icon: typeof FileText }
> = {
  draft: {
    label: "下書き",
    bg: "bg-sidebar-hover",
    text: "text-text-muted",
    icon: FileText,
  },
  sent: {
    label: "送付済み",
    bg: "bg-primary-soft",
    text: "text-primary",
    icon: Send,
  },
  paid: {
    label: "入金済み",
    bg: "bg-positive-soft",
    text: "text-positive",
    icon: CheckCircle2,
  },
  cancelled: {
    label: "キャンセル",
    bg: "bg-negative-soft",
    text: "text-negative",
    icon: Trash2,
  },
};

export function InvoiceListPage() {
  const navigate = useNavigate();
  const [invoices, setInvoices] = useState<
    Array<Invoice & { contact_name: string | null }> | null
  >(null);
  const [filter, setFilter] = useState<InvoiceStatus | "all">("all");

  async function refresh() {
    setInvoices(await listInvoices());
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleDelete(inv: Invoice) {
    const ok = await confirmDialog({
      title: `請求書 ${inv.invoice_number} を削除しますか？`,
      description:
        inv.status === "paid"
          ? "入金済みの請求書です。削除しても紐付く取引は残ります。"
          : "下書きのまま削除します。元に戻せません。",
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteInvoice(inv.id);
    toast("請求書を削除しました", { tone: "success" });
    await refresh();
  }

  const filtered = invoices?.filter((i) => {
    if (filter === "all") return true;
    return i.status === filter;
  });

  const stats = invoices
    ? {
        total: invoices.length,
        draft: invoices.filter((i) => i.status === "draft").length,
        sent: invoices.filter((i) => i.status === "sent").length,
        paid: invoices.filter((i) => i.status === "paid").length,
        unpaidAmount: invoices
          .filter((i) => i.status === "sent")
          .reduce((s, i) => s + i.total, 0),
      }
    : null;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">請求書</h1>
          <p className="text-sm text-text-muted mt-1">
            取引先への請求書をここで作成・管理します。PDF 出力、入金消込まで一連で行えます。
          </p>
        </div>
        <Button onClick={() => navigate("/invoices/new")}>
          <Plus size={16} />
          新しい請求書
        </Button>
      </div>

      {stats && stats.total > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard label="作成済み" value={`${stats.total} 件`} tone="neutral" />
          <StatCard label="下書き" value={`${stats.draft} 件`} tone="neutral" />
          <StatCard
            label="送付済み (未入金)"
            value={`${stats.sent} 件`}
            tone="primary"
          />
          <StatCard
            label="未入金合計"
            value={yen(stats.unpaidAmount)}
            tone="primary"
            large
          />
        </div>
      )}

      <div className="flex gap-1 rounded-lg border border-border bg-surface p-1 w-fit">
        {[
          { key: "all", label: "すべて" },
          { key: "draft", label: "下書き" },
          { key: "sent", label: "送付済み" },
          { key: "paid", label: "入金済み" },
        ].map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key as InvoiceStatus | "all")}
            className={cn(
              "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
              filter === f.key
                ? "bg-primary-soft text-primary"
                : "text-text-muted hover:bg-sidebar-hover",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card>
        <CardBody className="p-0">
          {invoices === null ? (
            <div className="py-10 text-center text-sm text-text-muted">
              読み込み中...
            </div>
          ) : filtered && filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sidebar-hover text-text-muted">
                <Inbox size={26} />
              </div>
              <div className="mt-4 font-medium text-text">請求書はまだありません</div>
              <div className="text-sm text-text-muted mt-1">
                「新しい請求書」から作成できます
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filtered?.map((inv) => {
                const meta = STATUS_META[inv.status];
                const StatusIcon = meta.icon;
                return (
                  <li
                    key={inv.id}
                    className="flex items-center gap-3 px-5 py-4 hover:bg-sidebar-hover"
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
                      <FileText size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-text">
                          {inv.invoice_number}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium",
                            meta.bg,
                            meta.text,
                          )}
                        >
                          <StatusIcon size={10} />
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-xs text-text-muted mt-0.5 truncate">
                        {inv.issue_date} ・{" "}
                        {inv.contact_name ?? "（取引先未指定）"}
                        {inv.subject ? ` ・ ${inv.subject}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-text tabular">
                        {yen(inv.total)}
                      </div>
                      {inv.due_date && (
                        <div className="text-xs text-text-muted">
                          支払期限 {inv.due_date}
                        </div>
                      )}
                    </div>
                    <Link
                      to={`/invoices/${inv.id}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover hover:text-text"
                      aria-label="編集"
                      title="編集"
                    >
                      <Pencil size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDelete(inv)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                      aria-label="削除"
                    >
                      <Trash2 size={16} />
                    </button>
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

function StatCard({
  label,
  value,
  tone,
  large,
}: {
  label: string;
  value: string;
  tone: "neutral" | "primary";
  large?: boolean;
}) {
  const color = tone === "primary" ? "text-primary" : "text-text";
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <div className="text-xs text-text-muted">{label}</div>
      <div className={cn("mt-1 font-bold tabular", color, large ? "text-xl" : "text-lg")}>
        {value}
      </div>
    </div>
  );
}
