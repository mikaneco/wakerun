import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDownCircle, ArrowUpCircle, Receipt, Sparkles } from "lucide-react";
import { listAccounts, listCategories } from "@/lib/db";
import { fileToReceiptDataUrl } from "@/lib/receipts";
import { extractReceipt, loadAiConfig } from "@/lib/ai";
import { useEntryStore } from "@/stores/entryStore";

export function QuickActionButtons() {
  const navigate = useNavigate();
  const entryStore = useEntryStore();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleReceiptFile(file: File) {
    setLoading(true);
    setError(null);
    try {
      const dataUrl = await fileToReceiptDataUrl(file);

      // 支出としてプリロード
      entryStore.reset("expense");
      entryStore.setField("receipt_data", dataUrl);

      // 既定口座を設定（Step3 を経由しないため手動で設定）
      try {
        const accs = await listAccounts();
        const def = accs.find((a) => a.is_default === 1) ?? accs[0];
        if (def) entryStore.setField("account_id", def.id);
      } catch {
        // ignore
      }

      // AI 設定済みなら OCR 実行
      const aiConfig = await loadAiConfig();
      if (aiConfig.provider) {
        try {
          const categories = await listCategories();
          const ocr = await extractReceipt(dataUrl, categories);
          if (ocr.date) entryStore.setField("date", ocr.date);
          if (ocr.amount !== null) {
            entryStore.setField("amount", String(ocr.amount));
          }
          if (ocr.category_code) {
            const matched = categories.find((c) => c.code === ocr.category_code);
            if (matched) entryStore.setField("category_id", matched.id);
          }
          const memoParts = [ocr.note, ocr.merchant].filter(Boolean);
          if (memoParts.length > 0) {
            entryStore.setField("memo", memoParts.join(" / "));
          }
        } catch {
          // OCR 失敗時はそのまま進める
        }
      }

      navigate("/entries/new?preloaded=1");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setLoading(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/entries/new?type=income"
          className="group flex items-center gap-4 rounded-lg border border-border bg-surface p-5 shadow-card hover:shadow-cardHover hover:border-positive transition-all"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-positive-soft text-positive group-hover:bg-positive group-hover:text-white transition-colors">
            <ArrowDownCircle size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-text">受け取ったお金</div>
            <div className="text-xs text-text-muted mt-0.5 truncate">
              お客さんから報酬をもらった
            </div>
          </div>
        </Link>

        <Link
          to="/entries/new?type=expense"
          className="group flex items-center gap-4 rounded-lg border border-border bg-surface p-5 shadow-card hover:shadow-cardHover hover:border-negative transition-all"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-negative-soft text-negative group-hover:bg-negative group-hover:text-white transition-colors">
            <ArrowUpCircle size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-text">使ったお金</div>
            <div className="text-xs text-text-muted mt-0.5 truncate">
              仕事のために何かを買った
            </div>
          </div>
        </Link>

        <label
          className={
            "group flex items-center gap-4 rounded-lg border border-border bg-surface p-5 shadow-card hover:shadow-cardHover hover:border-primary transition-all cursor-pointer" +
            (loading ? " opacity-60 pointer-events-none" : "")
          }
        >
          <input
            type="file"
            accept="image/*,application/pdf,.pdf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleReceiptFile(f);
              e.target.value = "";
            }}
          />
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary group-hover:bg-primary group-hover:text-white transition-colors">
            <Receipt size={24} />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-text flex items-center gap-1.5">
              レシートから記録
              <Sparkles size={12} className="text-primary" />
            </div>
            <div className="text-xs text-text-muted mt-0.5 truncate">
              {loading ? "読み取り中..." : "写真や PDF を選ぶだけ"}
            </div>
          </div>
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-negative/30 bg-negative-soft p-3 text-sm text-negative">
          レシートの読み込みに失敗しました: {error}
        </div>
      )}
    </div>
  );
}
