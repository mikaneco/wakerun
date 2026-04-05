import { openUrl } from "@tauri-apps/plugin-opener";

/**
 * 外部 URL を OS のデフォルトブラウザで開く。
 * Tauri WebView は <a target="_blank"> を無視するため、このヘルパー経由で開く必要がある。
 * ブラウザ環境（npm run dev）では window.open にフォールバック。
 */
export async function openExternal(url: string): Promise<void> {
  try {
    await openUrl(url);
  } catch {
    try {
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      // ignore
    }
  }
}
