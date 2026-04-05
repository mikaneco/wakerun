import { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Check,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Sparkles,
  Upload,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Icon } from "@/lib/icon";
import {
  insertTransaction,
  listAccounts,
  listCategories,
  listContacts,
  updateTransaction,
} from "@/lib/db";
import { toast } from "@/stores/toastStore";
import {
  estimateDataUrlSize,
  fileToReceiptDataUrl,
  getReceiptKind,
} from "@/lib/receipts";
import {
  extractReceipt,
  loadAiConfig,
  suggestCategory,
  type CategorySuggestion,
  type ExtractedReceipt,
} from "@/lib/ai";
import { useEntryStore } from "@/stores/entryStore";
import type { Account, Category, Contact, TransactionType } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

const TYPE_META: Record<
  TransactionType,
  { label: string; icon: typeof ArrowDownCircle; tone: string }
> = {
  income: { label: "受け取ったお金", icon: ArrowDownCircle, tone: "text-positive" },
  expense: { label: "使ったお金", icon: ArrowUpCircle, tone: "text-negative" },
  transfer: { label: "お金の移動", icon: ArrowLeftRight, tone: "text-primary" },
};

export function Step4Confirm({
  editId,
  onCompleted,
}: {
  editId?: number | null;
  onCompleted: () => void;
}) {
  const {
    type,
    date,
    amount,
    category_id,
    account_id,
    to_account_id,
    contact_id,
    memo,
    receipt_data,
    setField,
  } = useEntryStore();

  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  // AI 関連 state
  const [aiEnabled, setAiEnabled] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrResult, setOcrResult] = useState<ExtractedReceipt | null>(null);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState<CategorySuggestion | null>(null);

  useEffect(() => {
    Promise.all([listCategories(), listAccounts(), listContacts()]).then(
      ([cats, accs, cts]) => {
        setCategories(cats);
        setAccounts(accs);
        setContacts(cts);
      },
    );
    loadAiConfig().then((c) => setAiEnabled(!!c.provider));
  }, []);

  const category = categories.find((c) => c.id === category_id) ?? null;
  const account = accounts.find((a) => a.id === account_id) ?? null;
  const toAccount = accounts.find((a) => a.id === to_account_id) ?? null;
  const contact = contacts.find((c) => c.id === contact_id) ?? null;

  const meta = TYPE_META[type];
  const TypeIcon = meta.icon;
  const amountNum = Number(amount);

  async function handleReceiptSelect(file: File) {
    setUploading(true);
    setError(null);
    try {
      const dataUrl = await fileToReceiptDataUrl(file);
      setField("receipt_data", dataUrl);
      // 新しい領収書を添付したら過去の OCR 結果をリセット
      setOcrResult(null);
      setOcrError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    setUploading(false);
  }

  async function handleOcr() {
    if (!receipt_data) return;
    setOcrLoading(true);
    setOcrError(null);
    setOcrResult(null);
    try {
      const result = await extractReceipt(receipt_data, categories);
      setOcrResult(result);

      // 空欄のフィールドを AI の結果で自動入力する
      if (result.date) {
        setField("date", result.date);
      }
      if (result.amount !== null) {
        setField("amount", String(result.amount));
      }
      if (result.category_code && type !== "transfer") {
        const matched = categories.find((c) => c.code === result.category_code);
        if (matched) setField("category_id", matched.id);
      }
      // メモが空なら、店舗名 + 商品メモで埋める
      if (!memo.trim()) {
        const parts = [result.note, result.merchant].filter(Boolean);
        if (parts.length > 0) setField("memo", parts.join(" / "));
      }
    } catch (e) {
      setOcrError(e instanceof Error ? e.message : String(e));
    }
    setOcrLoading(false);
  }

  async function handleSuggestCategory() {
    if (!memo.trim() || type === "transfer") return;
    setSuggestLoading(true);
    setSuggestError(null);
    setSuggestion(null);
    try {
      const result = await suggestCategory(
        {
          memo: memo.trim(),
          contactName: contact?.name,
          type: type === "income" ? "income" : "expense",
        },
        categories,
      );
      setSuggestion(result);
    } catch (e) {
      setSuggestError(e instanceof Error ? e.message : String(e));
    }
    setSuggestLoading(false);
  }

  function applySuggestion() {
    if (!suggestion) return;
    const matched = categories.find((c) => c.code === suggestion.category_code);
    if (matched) {
      setField("category_id", matched.id);
      setSuggestion(null);
    }
  }

  const suggestedCategoryName = suggestion
    ? (categories.find((c) => c.code === suggestion.category_code)
        ?.friendly_name ?? suggestion.category_code)
    : null;

  async function handleSave() {
    if (!account_id || !Number.isFinite(amountNum) || amountNum <= 0) return;
    setSaving(true);
    setError(null);
    try {
      const input = {
        date,
        type,
        amount: amountNum,
        category_id: type === "transfer" ? null : category_id,
        account_id,
        to_account_id: type === "transfer" ? to_account_id : null,
        contact_id,
        memo: memo.trim() || null,
        receipt_data,
      };
      if (editId) {
        await updateTransaction(editId, input);
        toast("記録を更新しました", { tone: "success" });
      } else {
        await insertTransaction(input);
        toast("記録を保存しました", { tone: "success" });
      }
      onCompleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-text">メモと内容の確認</h2>
        <p className="text-sm text-text-muted mt-1">
          内容を確認して、間違いがなければ記録してください。
        </p>
      </div>

      <div className="space-y-2 max-w-xl">
        <Label htmlFor="entry_memo">メモ（任意）</Label>
        <Input
          id="entry_memo"
          value={memo}
          onChange={(e) => setField("memo", e.target.value)}
          placeholder="例: 打ち合わせのカフェ代"
        />

        {aiEnabled && type !== "transfer" && (
          <div className="pt-1">
            <button
              type="button"
              onClick={handleSuggestCategory}
              disabled={suggestLoading || !memo.trim()}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary-soft/80 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles size={12} />
              {suggestLoading ? "AI が考え中..." : "AI にカテゴリを聞く"}
            </button>
            {suggestError && (
              <div className="mt-2 text-xs text-negative">{suggestError}</div>
            )}
            {suggestion && suggestedCategoryName && (
              <div className="mt-2 rounded-lg border border-primary/30 bg-primary-soft/60 p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="font-semibold text-text">
                      <Sparkles
                        size={12}
                        className="inline mr-1 text-primary"
                      />
                      提案: {suggestedCategoryName}
                      <span className="ml-2 text-[10px] text-text-muted">
                        (確信度:{" "}
                        {suggestion.confidence === "high"
                          ? "高"
                          : suggestion.confidence === "medium"
                            ? "中"
                            : "低"}
                        )
                      </span>
                    </div>
                    {suggestion.reason && (
                      <div className="mt-1 text-text-muted">
                        理由: {suggestion.reason}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={applySuggestion}
                      className="rounded bg-primary px-2 py-1 text-[11px] font-medium text-white hover:bg-primary-hover"
                    >
                      採用する
                    </button>
                    <button
                      type="button"
                      onClick={() => setSuggestion(null)}
                      className="text-[10px] text-text-muted hover:text-text"
                    >
                      閉じる
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 max-w-xl">
        <Label>領収書・レシート（任意）</Label>
        {receipt_data ? (
          <>
            <ReceiptPreview
              dataUrl={receipt_data}
              onRemove={() => {
                setField("receipt_data", null);
                setOcrResult(null);
                setOcrError(null);
              }}
            />
            {aiEnabled && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleOcr}
                  disabled={ocrLoading}
                  className="inline-flex items-center gap-1.5 rounded-md border border-primary/30 bg-primary-soft px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary-soft/80 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Wand2 size={12} />
                  {ocrLoading ? "AI が読み取り中..." : "AI でレシートを読み取る"}
                </button>
                {ocrError && (
                  <div className="mt-2 text-xs text-negative">{ocrError}</div>
                )}
                {ocrResult && !ocrError && (
                  <div className="mt-2 rounded-lg border border-positive/30 bg-positive-soft p-3 text-xs text-text">
                    <div className="flex items-center gap-1.5 font-semibold text-positive mb-1.5">
                      <Check size={12} />
                      AI が読み取りました
                    </div>
                    <ul className="space-y-0.5 text-text-muted">
                      {ocrResult.date && <li>日付: {ocrResult.date}</li>}
                      {ocrResult.amount !== null && (
                        <li>金額: {yen(ocrResult.amount)}</li>
                      )}
                      {ocrResult.merchant && (
                        <li>店舗: {ocrResult.merchant}</li>
                      )}
                      {ocrResult.category_code && (
                        <li>
                          カテゴリ:{" "}
                          {categories.find(
                            (c) => c.code === ocrResult.category_code,
                          )?.friendly_name ?? ocrResult.category_code}
                        </li>
                      )}
                      {ocrResult.note && <li>メモ: {ocrResult.note}</li>}
                    </ul>
                    <div className="mt-1.5 text-[10px] text-text-muted">
                      各項目が自動入力されました。数字や内容を必ずご確認ください。
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <label
            className={
              "flex items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-bg px-4 py-8 text-sm text-text-muted cursor-pointer hover:border-primary hover:text-primary transition-colors" +
              (uploading ? " opacity-50 pointer-events-none" : "")
            }
          >
            <input
              type="file"
              accept="image/*,application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleReceiptSelect(f);
                e.target.value = "";
              }}
            />
            <Upload size={16} />
            {uploading ? "取り込み中..." : "写真 または PDF を選ぶ"}
          </label>
        )}
        <p className="text-xs text-text-muted">
          写真は自動でリサイズ圧縮されます。PDF はそのまま保存します（10MB まで）。青色申告では 7 年間の保存が必要です。
        </p>
      </div>

      <div className="rounded-lg border border-border bg-bg p-5">
        <div className="flex items-center gap-2 mb-4">
          <TypeIcon size={18} className={meta.tone} />
          <span className={`text-sm font-semibold ${meta.tone}`}>
            {meta.label}
          </span>
        </div>
        <dl className="space-y-3 text-sm">
          <Row label="日付" value={formatJaDate(date)} />
          <Row
            label="金額"
            value={
              <span className="tabular text-lg font-bold text-text">
                {yen(amountNum || 0)}
              </span>
            }
          />
          {type !== "transfer" && category && (
            <Row
              label="カテゴリ"
              value={
                <span className="inline-flex items-center gap-2">
                  <Icon name={category.icon} size={16} className="text-primary" />
                  {category.friendly_name}
                </span>
              }
            />
          )}
          {type === "transfer" ? (
            <>
              <Row label="移動元" value={account?.name ?? "—"} />
              <Row label="移動先" value={toAccount?.name ?? "—"} />
            </>
          ) : (
            <Row
              label={type === "income" ? "受け取り先" : "支払い元"}
              value={account?.name ?? "—"}
            />
          )}
          {contact && <Row label="取引先" value={contact.name} />}
          {memo.trim() && <Row label="メモ" value={memo} />}
          {receipt_data && (
            <Row
              label="領収書"
              value={
                <span className="inline-flex items-center gap-1.5 text-primary">
                  {getReceiptKind(receipt_data) === "pdf" ? (
                    <FileText size={14} />
                  ) : (
                    <ImageIcon size={14} />
                  )}
                  添付済み（
                  {getReceiptKind(receipt_data) === "pdf" ? "PDF" : "画像"}）
                </span>
              }
            />
          )}
        </dl>
      </div>

      {error && (
        <div className="rounded-lg border border-negative/30 bg-negative-soft p-3 text-sm text-negative">
          うまくいきませんでした。もう一度お試しください。({error})
        </div>
      )}

      <div className="flex justify-end">
        <Button size="lg" onClick={handleSave} disabled={saving}>
          <Check size={18} />
          {saving
            ? editId
              ? "更新中..."
              : "記録中..."
            : editId
              ? "更新する"
              : "記録する"}
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4">
      <dt className="w-24 text-xs text-text-muted shrink-0">{label}</dt>
      <dd className="text-text">{value}</dd>
    </div>
  );
}

function formatJaDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

function ReceiptPreview({
  dataUrl,
  onRemove,
}: {
  dataUrl: string;
  onRemove: () => void;
}) {
  const kind = getReceiptKind(dataUrl);
  const sizeKb = Math.round(estimateDataUrlSize(dataUrl) / 1024);

  return (
    <div className="rounded-lg border border-border bg-surface p-3 flex items-start gap-3">
      {kind === "image" ? (
        <img
          src={dataUrl}
          alt="領収書プレビュー"
          className="h-24 w-24 object-cover rounded-lg border border-border"
        />
      ) : (
        <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-primary-soft text-primary">
          <FileText size={28} />
          <span className="mt-1 text-[10px] font-bold">PDF</span>
        </div>
      )}
      <div className="flex-1 text-xs text-text-muted">
        <div className="flex items-center gap-1.5 text-text font-medium">
          <Paperclip size={14} />
          添付済み（{kind === "pdf" ? "PDF" : "画像"}）
        </div>
        <div className="mt-1">サイズ: 約 {sizeKb} KB</div>
        <button
          type="button"
          onClick={onRemove}
          className="mt-2 inline-flex items-center gap-1 text-negative hover:underline"
        >
          <X size={12} />
          削除する
        </button>
      </div>
    </div>
  );
}
