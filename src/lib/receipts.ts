/**
 * 領収書ファイル（画像 / PDF）ユーティリティ。
 *
 * 設計メモ:
 * - 領収書は base64 データ URL として DB 列 `transactions.receipt_path` に保存する
 *   （列名は歴史的経緯。中身はデータ URL 文字列）。
 * - 画像は自動でリサイズ圧縮して DB 肥大を抑える。
 * - PDF は圧縮できないのでそのまま保存。入力側でサイズ上限を設定。
 * - バックアップ / リストア（.wakerun）は単純な JSON なので、領収書もそのまま含まれる。
 */

const MAX_IMAGE_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;
export const MAX_IMAGE_INPUT_BYTES = 15 * 1024 * 1024; // 15MB
export const MAX_PDF_INPUT_BYTES = 10 * 1024 * 1024; // 10MB（PDFは圧縮できないので控えめ）

export type ReceiptKind = "image" | "pdf" | "unknown";

/**
 * data URL からメディア種別を判定する。
 */
export function getReceiptKind(dataUrl: string | null | undefined): ReceiptKind {
  if (!dataUrl) return "unknown";
  if (dataUrl.startsWith("data:image/")) return "image";
  if (dataUrl.startsWith("data:application/pdf")) return "pdf";
  return "unknown";
}

/**
 * ユーザーが選んだファイルを data URL に変換する。
 * 画像ならリサイズ圧縮済み JPEG、PDF ならそのまま。
 * それ以外のファイル種別は例外。
 */
export async function fileToReceiptDataUrl(file: File): Promise<string> {
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
    if (file.size > MAX_PDF_INPUT_BYTES) {
      throw new Error("PDF ファイルが大きすぎます（10MB まで）。");
    }
    return await readAsDataUrl(file);
  }

  if (file.type.startsWith("image/")) {
    if (file.size > MAX_IMAGE_INPUT_BYTES) {
      throw new Error("画像ファイルが大きすぎます（15MB まで）。");
    }
    return await compressImageToDataUrl(file);
  }

  throw new Error("画像 または PDF のファイルを選んでください。");
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const originalDataUrl = await readAsDataUrl(file);
  const img = await loadImage(originalDataUrl);

  const longestSide = Math.max(img.width, img.height);
  const scale =
    longestSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / longestSide : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("画像の加工に失敗しました。");
  ctx.drawImage(img, 0, 0, w, h);

  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () =>
      reject(reader.error ?? new Error("読み込みに失敗しました。"));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("画像の読み込みに失敗しました。"));
    img.src = src;
  });
}

/**
 * ヒューマンリーダブルなデータ URL のバイト数概算。
 */
export function estimateDataUrlSize(dataUrl: string): number {
  const base64 = dataUrl.split(",")[1] ?? "";
  return Math.floor((base64.length * 3) / 4);
}
