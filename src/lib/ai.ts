/**
 * AI アシスタント接続。
 * Anthropic Claude / OpenAI / Google Gemini / ローカル Ollama の 4 プロバイダに対応。
 *
 * HTTP リクエストは Tauri 側の plugin-http 経由で行い、CORS 制約を回避する。
 *
 * ⚠️ セキュリティ注意:
 * - API キーは settings テーブルに簡易難読化 (base64) で保存している
 * - 将来: OS キーチェーン連携で暗号化保存するべき
 */
import { fetch } from "@tauri-apps/plugin-http";
import { getDb, getSettings } from "@/lib/db";
import type { Category } from "@/types";

export type AiProvider = "anthropic" | "openai" | "gemini" | "ollama";

export interface AiConfig {
  provider: AiProvider | null;
  api_key: string | null;
}

export async function loadAiConfig(): Promise<AiConfig> {
  const s = await getSettings();
  return {
    provider: (s.ai_provider as AiProvider | null) ?? null,
    api_key: s.ai_api_key ?? null,
  };
}

export async function saveAiConfig(config: AiConfig): Promise<void> {
  const db = await getDb();
  const obfuscated = config.api_key
    ? btoa(unescape(encodeURIComponent(config.api_key)))
    : null;
  await db.execute(
    `UPDATE settings
        SET ai_provider = $1,
            ai_api_key = $2,
            updated_at = CURRENT_TIMESTAMP
      WHERE id = 1`,
    [config.provider, obfuscated],
  );
}

export function decodeApiKey(obfuscated: string | null): string | null {
  if (!obfuscated) return null;
  try {
    return decodeURIComponent(escape(atob(obfuscated)));
  } catch {
    return obfuscated;
  }
}

// ============================================================
// 内部: 統一マルチモーダル呼び出し
// ============================================================

interface MultimodalInput {
  prompt: string;
  media?: {
    dataUrl: string; // data:image/jpeg;base64,... または data:application/pdf;base64,...
    mimeType: string;
    kind: "image" | "pdf";
  };
}

interface CallOptions {
  maxTokens?: number;
  /** true の場合、プロバイダ固有の JSON 強制モードを有効化する */
  jsonMode?: boolean;
}

function splitDataUrl(dataUrl: string): { mimeType: string; base64: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error("不正な data URL です。");
  return { mimeType: match[1], base64: match[2] };
}

async function callProvider(
  provider: AiProvider,
  apiKey: string,
  input: MultimodalInput,
  options: CallOptions = {},
): Promise<string> {
  const { maxTokens = 512, jsonMode = false } = options;
  const media = input.media;

  if (provider === "anthropic") {
    const content: unknown[] = [];
    if (media) {
      const { base64 } = splitDataUrl(media.dataUrl);
      content.push({
        type: media.kind === "pdf" ? "document" : "image",
        source: {
          type: "base64",
          media_type: media.mimeType,
          data: base64,
        },
      });
    }
    content.push({ type: "text", text: input.prompt });

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-5",
        max_tokens: maxTokens,
        messages: [{ role: "user", content }],
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Anthropic API エラー: ${res.status} ${errText}`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    return data.content?.[0]?.text ?? "";
  }

  if (provider === "openai") {
    if (media?.kind === "pdf") {
      throw new Error(
        "OpenAI は PDF 入力に対応していません。画像で添付してください。",
      );
    }
    const content: unknown[] = [];
    if (media) {
      content.push({
        type: "image_url",
        image_url: { url: media.dataUrl },
      });
    }
    content.push({ type: "text", text: input.prompt });

    const body: Record<string, unknown> = {
      model: "gpt-4o-mini",
      max_tokens: maxTokens,
      messages: [{ role: "user", content }],
    };
    if (jsonMode) {
      body.response_format = { type: "json_object" };
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`OpenAI API エラー: ${res.status} ${errText}`);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return data.choices?.[0]?.message?.content ?? "";
  }

  if (provider === "gemini") {
    const parts: unknown[] = [];
    if (media) {
      const { base64 } = splitDataUrl(media.dataUrl);
      parts.push({
        inline_data: {
          mime_type: media.mimeType,
          data: base64,
        },
      });
    }
    parts.push({ text: input.prompt });

    // Gemini 2.5 Flash は内部で thinking トークンを消費するため、
    // maxOutputTokens が小さいと出力本体が欠ける。JSON 用途は余裕を持たせる。
    const generationConfig: Record<string, unknown> = {
      maxOutputTokens: maxTokens,
    };
    if (jsonMode) {
      generationConfig.responseMimeType = "application/json";
      // thinking を使わずに出力トークンを確保
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }

    const model = "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig,
      }),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API エラー: ${res.status} ${errText}`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  }

  if (provider === "ollama") {
    if (media?.kind === "pdf") {
      throw new Error(
        "Ollama は PDF 入力に対応していません。画像で添付してください。",
      );
    }
    const message: Record<string, unknown> = {
      role: "user",
      content: input.prompt,
    };
    if (media) {
      const { base64 } = splitDataUrl(media.dataUrl);
      message.images = [base64];
    }
    const res = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: media ? "llava" : "llama3.2",
        messages: [message],
        stream: false,
      }),
    });
    if (!res.ok) throw new Error(`Ollama 接続エラー: ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? "";
  }

  throw new Error("未対応のプロバイダです。");
}

function extractJson<T = unknown>(text: string): T {
  if (!text || !text.trim()) {
    throw new Error("AI から応答がありませんでした。");
  }

  // 1. そのままパース（JSON モードの出力はこれで通るはず）
  try {
    return JSON.parse(text.trim()) as T;
  } catch {
    // 次へ
  }

  // 2. Markdown コードフェンスを取り除いてパース
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // 次へ
  }

  // 3. 最初の { から最後の } までを抜き出してパース
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const jsonText = cleaned.slice(start, end + 1);
    try {
      return JSON.parse(jsonText) as T;
    } catch {
      // 次へ
    }
  }

  // 4. 応答が途中で切れている可能性: 末尾に } を補ってリトライ
  if (start >= 0 && end < 0) {
    const truncated = cleaned.slice(start);
    // 開いた { の数 - 閉じた } の数だけ } を追加
    const openBraces = (truncated.match(/\{/g) ?? []).length;
    const closeBraces = (truncated.match(/\}/g) ?? []).length;
    const missing = openBraces - closeBraces;
    if (missing > 0) {
      const patched = truncated + "}".repeat(missing);
      try {
        return JSON.parse(patched) as T;
      } catch {
        // 次へ
      }
    }
  }

  throw new Error(
    "AI の応答から JSON を読み取れませんでした。もう一度お試しください。(応答: " +
      text.slice(0, 160) +
      (text.length > 160 ? "..." : "") +
      ")",
  );
}

async function getActiveProvider(): Promise<{
  provider: AiProvider;
  apiKey: string;
}> {
  const config = await loadAiConfig();
  if (!config.provider) {
    throw new Error(
      "AI が設定されていません。設定 → AI アシスタントから有効化してください。",
    );
  }
  const apiKey = decodeApiKey(config.api_key) ?? "";
  if (config.provider !== "ollama" && !apiKey) {
    throw new Error("API キーが設定されていません。");
  }
  return { provider: config.provider, apiKey };
}

// ============================================================
// 接続テスト
// ============================================================

export async function testConnection(
  provider: AiProvider,
  apiKey: string,
): Promise<string> {
  const response = await callProvider(
    provider,
    apiKey,
    { prompt: "接続テストです。『OK』と日本語で短く答えてください。" },
    { maxTokens: 256 },
  );
  return response || "(応答なし)";
}

// ============================================================
// レシート OCR
// ============================================================

export interface ExtractedReceipt {
  date: string | null; // YYYY-MM-DD
  amount: number | null; // 円 (整数)
  merchant: string | null;
  category_code: string | null;
  note: string | null;
}

export async function extractReceipt(
  receiptDataUrl: string,
  availableCategories: Category[],
): Promise<ExtractedReceipt> {
  const { provider, apiKey } = await getActiveProvider();

  const { mimeType } = splitDataUrl(receiptDataUrl);
  const isPdf = mimeType === "application/pdf";

  const expenseCategories = availableCategories.filter(
    (c) => c.type === "expense",
  );
  const categoryList = expenseCategories
    .map((c) => `- ${c.code}: ${c.friendly_name}`)
    .join("\n");

  const prompt = [
    `あなたは日本の領収書・レシートを読み取るアシスタントです。`,
    `添付された${isPdf ? "PDF" : "画像"}から情報を読み取り、JSON で返してください。`,
    ``,
    `返答フォーマット（必ずこの形式、JSON のみ、他のテキストは一切含めない）:`,
    `{`,
    `  "date": "YYYY-MM-DD 形式の取引日。和暦は西暦に変換。読めなければ null",`,
    `  "amount": "税込みの合計金額 (整数、円単位)。読めなければ null",`,
    `  "merchant": "店舗名または発行元の名前。読めなければ null",`,
    `  "category_code": "下記カテゴリから最もふさわしいコードを 1 つ。迷ったら misc",`,
    `  "note": "購入品目などの短い補足 (30 文字以内)、不要なら null"`,
    `}`,
    ``,
    `カテゴリコード一覧:`,
    categoryList,
    ``,
    `重要: 出力は上記 JSON のみ。マークダウンや説明文は不要です。`,
  ].join("\n");

  const response = await callProvider(
    provider,
    apiKey,
    {
      prompt,
      media: {
        dataUrl: receiptDataUrl,
        mimeType,
        kind: isPdf ? "pdf" : "image",
      },
    },
    { maxTokens: 2048, jsonMode: true },
  );

  const parsed = extractJson<Record<string, unknown>>(response);

  const result: ExtractedReceipt = {
    date: null,
    amount: null,
    merchant: null,
    category_code: null,
    note: null,
  };
  const rawDate = parsed.date;
  if (typeof rawDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
    result.date = rawDate;
  }
  const rawAmount = parsed.amount;
  if (typeof rawAmount === "number" && Number.isFinite(rawAmount)) {
    result.amount = Math.floor(rawAmount);
  } else if (typeof rawAmount === "string") {
    const n = parseInt(rawAmount.replace(/[^\d]/g, ""), 10);
    if (Number.isFinite(n) && n > 0) result.amount = n;
  }
  const rawMerchant = parsed.merchant;
  if (typeof rawMerchant === "string" && rawMerchant.trim()) {
    result.merchant = rawMerchant.trim();
  }
  const rawCategory = parsed.category_code;
  if (
    typeof rawCategory === "string" &&
    expenseCategories.some((c) => c.code === rawCategory)
  ) {
    result.category_code = rawCategory;
  }
  const rawNote = parsed.note;
  if (typeof rawNote === "string" && rawNote.trim()) {
    result.note = rawNote.trim();
  }

  return result;
}

// ============================================================
// カテゴリ自動提案
// ============================================================

export interface CategorySuggestion {
  category_code: string;
  confidence: "high" | "medium" | "low";
  reason: string;
}

export async function suggestCategory(
  context: {
    memo: string;
    contactName?: string;
    type: "income" | "expense";
  },
  availableCategories: Category[],
): Promise<CategorySuggestion> {
  const { provider, apiKey } = await getActiveProvider();

  const relevantCategories = availableCategories.filter(
    (c) => c.type === context.type,
  );
  const categoryList = relevantCategories
    .map(
      (c) =>
        `- ${c.code}: ${c.friendly_name}${c.description ? ` (${c.description})` : ""}`,
    )
    .join("\n");

  const typeLabel = context.type === "income" ? "受け取ったお金" : "使ったお金";
  const prompt = [
    `フリーランスの帳簿に「${typeLabel}」として記録する取引について、最もふさわしいカテゴリを 1 つ選んでください。`,
    ``,
    `入力内容:`,
    `- メモ: ${context.memo || "(なし)"}`,
    context.contactName ? `- 取引先: ${context.contactName}` : "",
    ``,
    `カテゴリ一覧:`,
    categoryList,
    ``,
    `返答フォーマット (JSON のみ、他のテキスト不要):`,
    `{`,
    `  "category_code": "選んだコード",`,
    `  "confidence": "high または medium または low",`,
    `  "reason": "30 文字以内の短い理由"`,
    `}`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await callProvider(
    provider,
    apiKey,
    { prompt },
    { maxTokens: 1024, jsonMode: true },
  );
  const parsed = extractJson<Record<string, unknown>>(response);

  const rawCode = parsed.category_code;
  if (
    typeof rawCode !== "string" ||
    !relevantCategories.some((c) => c.code === rawCode)
  ) {
    throw new Error("AI の提案したカテゴリが一覧にありません。");
  }

  const rawConf = parsed.confidence;
  const confidence: CategorySuggestion["confidence"] =
    rawConf === "high" || rawConf === "medium" || rawConf === "low"
      ? rawConf
      : "medium";

  return {
    category_code: rawCode,
    confidence,
    reason: typeof parsed.reason === "string" ? parsed.reason : "",
  };
}
