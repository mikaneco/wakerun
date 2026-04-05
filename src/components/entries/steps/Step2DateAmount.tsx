import { useMemo, useState } from "react";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Globe,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { useEntryStore } from "@/stores/entryStore";
import type { TransactionType } from "@/types";

const TYPE_META: Record<
  TransactionType,
  {
    headingText: string;
    icon: typeof ArrowDownCircle;
    color: string;
  }
> = {
  income: {
    headingText: "いつ、いくら受け取った？",
    icon: ArrowDownCircle,
    color: "text-positive",
  },
  expense: {
    headingText: "いつ、いくら使った？",
    icon: ArrowUpCircle,
    color: "text-negative",
  },
  transfer: {
    headingText: "いつ、いくら移動する？",
    icon: ArrowLeftRight,
    color: "text-primary",
  },
};

const CURRENCIES = [
  { code: "USD", name: "米ドル" },
  { code: "EUR", name: "ユーロ" },
  { code: "GBP", name: "英ポンド" },
  { code: "CNY", name: "中国元" },
  { code: "KRW", name: "韓国ウォン" },
  { code: "TWD", name: "台湾ドル" },
  { code: "HKD", name: "香港ドル" },
  { code: "SGD", name: "シンガポールドル" },
  { code: "AUD", name: "豪ドル" },
  { code: "CAD", name: "カナダドル" },
  { code: "CHF", name: "スイスフラン" },
  { code: "THB", name: "タイバーツ" },
];

export function Step2DateAmount() {
  const { type, date, amount, memo, setField } = useEntryStore();

  const meta = TYPE_META[type];
  const TypeIcon = meta.icon;

  // 外貨入力ヘルパー
  const [fxOpen, setFxOpen] = useState(false);
  const [fxCurrency, setFxCurrency] = useState("USD");
  const [fxForeignAmount, setFxForeignAmount] = useState("");
  const [fxRate, setFxRate] = useState("");

  const fxJpy = useMemo(() => {
    const a = parseFloat(fxForeignAmount);
    const r = parseFloat(fxRate);
    if (!Number.isFinite(a) || !Number.isFinite(r) || a <= 0 || r <= 0) {
      return null;
    }
    return Math.round(a * r);
  }, [fxForeignAmount, fxRate]);

  function applyFx() {
    if (fxJpy === null) return;
    setField("amount", String(fxJpy));
    // 原通貨情報をメモに追記
    const note = `${fxCurrency} ${fxForeignAmount} @ ${fxRate}`;
    const currentMemo = memo.trim();
    setField("memo", currentMemo ? `${currentMemo} / ${note}` : note);
    setFxOpen(false);
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-text flex items-center gap-2">
          <TypeIcon size={20} className={meta.color} />
          {meta.headingText}
        </h2>
        <p className="text-sm text-text-muted mt-1">
          日付と金額を入力してください。税込みでそのまま入れて OK です。
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-xl">
        <div className="space-y-2">
          <Label htmlFor="entry_date">日付</Label>
          <DatePicker
            id="entry_date"
            value={date}
            onChange={(v) => setField("date", v)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="entry_amount">金額（円）</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              ¥
            </span>
            <Input
              id="entry_amount"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              className="pl-7 tabular"
              value={amount}
              onChange={(e) => setField("amount", e.target.value)}
              placeholder="例: 3980"
            />
          </div>
          <button
            type="button"
            onClick={() => setFxOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
          >
            <Globe size={12} />
            {fxOpen ? "外貨ヘルパーを閉じる" : "外貨 (USD など) で入力する"}
          </button>
        </div>
      </div>

      {/* 外貨ヘルパー */}
      {fxOpen && (
        <div className="rounded-lg border border-border bg-bg p-4 max-w-xl space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-sm font-semibold text-text flex items-center gap-1.5">
                <Globe size={14} className="text-primary" />
                外貨 → 日本円 に換算
              </div>
              <div className="text-xs text-text-muted mt-0.5">
                クレジットカード明細や銀行の為替レートを入力すると、日本円での金額を自動計算します。
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFxOpen(false)}
              className="flex h-7 w-7 items-center justify-center rounded-md text-text-muted hover:bg-sidebar-hover"
              aria-label="閉じる"
            >
              <X size={14} />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label htmlFor="fx_currency">通貨</Label>
              <select
                id="fx_currency"
                value={fxCurrency}
                onChange={(e) => setFxCurrency(e.target.value)}
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="fx_amount">金額 ({fxCurrency})</Label>
              <Input
                id="fx_amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                className="tabular"
                value={fxForeignAmount}
                onChange={(e) => setFxForeignAmount(e.target.value)}
                placeholder="例: 100"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="fx_rate">為替レート (1 {fxCurrency} = ? 円)</Label>
              <Input
                id="fx_rate"
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                className="tabular"
                value={fxRate}
                onChange={(e) => setFxRate(e.target.value)}
                placeholder="例: 150.5"
              />
            </div>
          </div>

          <div className="rounded-lg bg-surface border border-border p-3 flex items-center justify-between">
            <div className="text-xs text-text-muted">日本円に換算すると</div>
            <div className="text-xl font-bold tabular text-text">
              {fxJpy !== null ? `¥${fxJpy.toLocaleString("ja-JP")}` : "—"}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-xs text-text-muted">
              レートはカード明細 / 銀行 TTS / 日銀公表など信頼できる値を使ってください
            </div>
            <Button
              size="sm"
              onClick={applyFx}
              disabled={fxJpy === null}
            >
              この金額を使う
            </Button>
          </div>

          <div className="rounded-lg bg-primary-soft p-2 text-xs text-text">
            適用すると、金額欄に <strong>{fxJpy !== null ? `¥${fxJpy.toLocaleString("ja-JP")}` : "日本円換算額"}</strong>{" "}
            が入り、メモ欄には「{fxCurrency} {fxForeignAmount || "X"} @ {fxRate || "レート"}」と自動的に記録されます。
          </div>
        </div>
      )}
    </div>
  );
}
