import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Inbox,
  Pencil,
  PlusCircle,
  Receipt,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Card, CardBody } from "@/components/ui/Card";
import { ReceiptLightbox } from "@/components/ui/ReceiptLightbox";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Icon } from "@/lib/icon";
import { cn } from "@/lib/cn";
import {
  deleteTransaction,
  getTransaction,
  listTransactions,
} from "@/lib/db";
import { toast } from "@/stores/toastStore";
import { useEntryStore } from "@/stores/entryStore";
import type { TransactionListItem, TransactionType } from "@/types";

type TypeFilter = "all" | TransactionType;

const FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "すべて" },
  { key: "income", label: "受け取った" },
  { key: "expense", label: "使った" },
  { key: "transfer", label: "移動" },
];

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

export function EntryListPage() {
  const navigate = useNavigate();
  const entryStore = useEntryStore();
  const [items, setItems] = useState<TransactionListItem[] | null>(null);
  const [filter, setFilter] = useState<TypeFilter>("all");
  const [keyword, setKeyword] = useState("");
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  async function showReceipt(id: number) {
    const tx = await getTransaction(id);
    if (tx?.receipt_path) setLightboxSrc(tx.receipt_path);
  }

  async function startEdit(id: number) {
    const tx = await getTransaction(id);
    if (!tx) {
      toast("記録を読み込めませんでした", { tone: "error" });
      return;
    }
    // entryStore に既存取引データをロード
    entryStore.reset(tx.type);
    entryStore.setField("date", tx.date);
    entryStore.setField("amount", String(tx.amount));
    entryStore.setField("category_id", tx.category_id);
    entryStore.setField("account_id", tx.account_id);
    entryStore.setField("to_account_id", tx.to_account_id);
    entryStore.setField("contact_id", tx.contact_id);
    entryStore.setField("memo", tx.memo ?? "");
    entryStore.setField("receipt_data", tx.receipt_path ?? null);
    navigate(`/entries/new?edit=${id}`);
  }

  async function refresh() {
    setItems(null);
    const data = await listTransactions({ type: filter, keyword });
    setItems(data);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  // キーワードはデバウンス
  useEffect(() => {
    const t = setTimeout(refresh, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyword]);

  async function handleDelete(id: number) {
    const ok = await confirmDialog({
      title: "この記録を削除しますか？",
      description: "削除すると元に戻せません。",
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteTransaction(id);
    toast("記録を削除しました", { tone: "success" });
    refresh();
  }

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">お金の記録</h1>
          <p className="text-sm text-text-muted mt-1">
            これまでに記録したお金の動きを一覧で確認できます。
          </p>
        </div>
        <Button asChild>
          <Link to="/entries/new">
            <PlusCircle size={16} />
            新しく記録する
          </Link>
        </Button>
      </div>

      <div className="flex flex-col md:flex-row gap-3 md:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <Input
            className="pl-9"
            placeholder="カテゴリ・取引先・メモ・金額で検索"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>
        <div className="flex gap-1 rounded-lg border border-border bg-surface p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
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
      </div>

      <Card>
        <CardBody className="p-0">
          {items === null ? (
            <div className="py-10 text-center text-sm text-text-muted">
              読み込み中...
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sidebar-hover text-text-muted">
                <Inbox size={26} />
              </div>
              <div className="mt-4 font-medium text-text">
                記録がまだありません
              </div>
              <div className="text-sm text-text-muted mt-1">
                {keyword || filter !== "all"
                  ? "条件に一致する記録がありません。"
                  : "「新しく記録する」から最初のお金の記録をつけてみましょう。"}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((item) => (
                <EntryRow
                  key={item.id}
                  item={item}
                  onEdit={startEdit}
                  onDelete={handleDelete}
                  onShowReceipt={showReceipt}
                />
              ))}
            </ul>
          )}
        </CardBody>
      </Card>

      <ReceiptLightbox
        src={lightboxSrc}
        open={lightboxSrc !== null}
        onOpenChange={(o) => !o && setLightboxSrc(null)}
      />
    </div>
  );
}

function EntryRow({
  item,
  onEdit,
  onDelete,
  onShowReceipt,
}: {
  item: TransactionListItem;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onShowReceipt: (id: number) => void;
}) {
  const isIncome = item.type === "income";
  const isTransfer = item.type === "transfer";
  const TypeIcon = isIncome
    ? ArrowDownCircle
    : isTransfer
      ? ArrowLeftRight
      : ArrowUpCircle;
  const color = isIncome
    ? "text-positive"
    : isTransfer
      ? "text-primary"
      : "text-negative";
  const sign = isIncome ? "+" : isTransfer ? "" : "-";

  return (
    <li className="group flex items-center gap-4 px-5 py-3.5 hover:bg-sidebar-hover">
      <div className="w-14 text-center text-xs text-text-muted tabular shrink-0">
        {formatDate(item.date)}
      </div>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface border border-border ${color}`}>
        {isTransfer ? (
          <TypeIcon size={16} />
        ) : (
          <Icon name={item.category_icon} size={16} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="truncate font-medium text-text">
          {isTransfer
            ? "口座間の移動"
            : (item.category_friendly_name ?? "（カテゴリなし）")}
        </div>
        <div className="truncate text-xs text-text-muted">
          {isTransfer
            ? `${item.account_name ?? "?"} → ${item.to_account_name ?? "?"}${item.memo ? " ・ " + item.memo : ""}`
            : [item.contact_name, item.account_name, item.memo]
                .filter(Boolean)
                .join(" ・ ")}
        </div>
      </div>
      <div className={`font-bold tabular ${color}`}>
        {sign}
        {yen(item.amount)}
      </div>
      {item.has_receipt === 1 && (
        <button
          type="button"
          onClick={() => onShowReceipt(item.id)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-primary hover:bg-primary-soft"
          aria-label="領収書を見る"
          title="領収書を見る"
        >
          <Receipt size={16} />
        </button>
      )}
      <button
        type="button"
        onClick={() => onEdit(item.id)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover hover:text-text"
        aria-label="編集"
        title="編集"
      >
        <Pencil size={16} />
      </button>
      <button
        type="button"
        onClick={() => onDelete(item.id)}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative transition-colors"
        aria-label="削除"
      >
        <Trash2 size={16} />
      </button>
    </li>
  );
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  const thisYear = new Date().getFullYear();
  if (Number(y) === thisYear) return `${Number(m)}/${Number(d)}`;
  return `${y.slice(2)}/${Number(m)}/${Number(d)}`;
}
