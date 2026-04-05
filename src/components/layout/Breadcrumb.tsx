import { useLocation } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";

/**
 * URL セグメント → 日本語ラベルのマッピング。
 * メインメニュー + サブメニューすべてを網羅する。
 */
const LABELS: Record<string, string> = {
  // メインメニュー
  "": "ホーム",
  entries: "お金の記録",
  invoices: "請求書",
  reports: "レポート",
  "tax-return": "確定申告",
  settings: "設定",

  // お金の記録
  new: "新しく記録する",

  // 確定申告
  wizard: "確定申告ウィザード",

  // レポート
  monthly: "月ごとのまとめ",
  categories: "カテゴリ別のまとめ",
  balance: "残高の確認",

  // 設定
  profile: "基本情報",
  accounts: "口座の管理",
  contacts: "取引先",
  allocation: "プライベートと仕事の分け方",
  "fixed-assets": "固定資産",
  recurring: "定期取引",
  "csv-import": "CSV インポート",
  "invoice-issuer": "請求書 発行者情報",
  ai: "AI アシスタント",
  backup: "データのバックアップ",
};

// 「設定 → カテゴリ」と「レポート → カテゴリ別」が同じ segment 名 (categories) になるため、
// 親セグメントを見て文脈別に切り替える。
function resolveLabel(segments: string[], index: number): string {
  const seg = segments[index];
  if (seg === "categories") {
    const parent = segments[index - 1];
    if (parent === "reports") return "カテゴリ別のまとめ";
    if (parent === "settings") return "カテゴリの編集";
  }
  return LABELS[seg] ?? seg;
}

export function Breadcrumb() {
  const { pathname } = useLocation();
  const segments = pathname.split("/").filter(Boolean);

  return (
    <nav className="flex items-center gap-1.5 text-sm text-text-muted">
      <Home size={14} />
      <span className={segments.length === 0 ? "text-text font-medium" : ""}>
        ホーム
      </span>
      {segments.map((_seg, i) => (
        <span key={i} className="flex items-center gap-1.5">
          <ChevronRight size={14} />
          <span
            className={
              i === segments.length - 1 ? "text-text font-medium" : ""
            }
          >
            {resolveLabel(segments, i)}
          </span>
        </span>
      ))}
    </nav>
  );
}
