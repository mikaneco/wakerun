import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import {
  decodeApiKey,
  loadAiConfig,
  saveAiConfig,
  testConnection,
  type AiProvider,
} from "@/lib/ai";

const PROVIDERS: {
  key: AiProvider | null;
  title: string;
  description: string;
  requiresKey: boolean;
  keyPlaceholder?: string;
  keyHelp?: string;
}[] = [
  {
    key: "anthropic",
    title: "Anthropic Claude（おすすめ）",
    description: "日本語の精度が高く、経費判断の相談に向いています。",
    requiresKey: true,
    keyPlaceholder: "sk-ant-...",
    keyHelp: "console.anthropic.com で取得できます。",
  },
  {
    key: "openai",
    title: "OpenAI GPT",
    description: "汎用性が高いモデルです。",
    requiresKey: true,
    keyPlaceholder: "sk-...",
    keyHelp: "platform.openai.com で取得できます。",
  },
  {
    key: "gemini",
    title: "Google Gemini",
    description: "Google の最新モデル。無料枠が広く、使い始めやすい選択肢です。",
    requiresKey: true,
    keyPlaceholder: "AIza...",
    keyHelp: "Google AI Studio (aistudio.google.com) で取得できます。",
  },
  {
    key: "ollama",
    title: "ローカル LLM (Ollama)",
    description: "インターネット不要。自分の PC で動く AI です。",
    requiresKey: false,
  },
  {
    key: null,
    title: "使わない",
    description: "AI 機能を完全にオフにします。Wakerunの全機能は AI なしで使えます。",
    requiresKey: false,
  },
];

export function AiSettings() {
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<
    { ok: boolean; message: string } | null
  >(null);

  useEffect(() => {
    loadAiConfig().then((c) => {
      setProvider(c.provider);
      setApiKey(decodeApiKey(c.api_key) ?? "");
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    await saveAiConfig({ provider, api_key: apiKey || null });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  async function handleTest() {
    if (!provider) return;
    setTesting(true);
    setTestResult(null);
    try {
      const reply = await testConnection(provider, apiKey);
      setTestResult({ ok: true, message: `応答: ${reply}` });
    } catch (e) {
      setTestResult({
        ok: false,
        message: e instanceof Error ? e.message : String(e),
      });
    }
    setTesting(false);
  }

  const current = PROVIDERS.find((p) => p.key === provider);

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Sparkles size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">AI アシスタントについて</div>
            <p className="text-text-muted mt-1">
              AI アシスタントを使うと、カテゴリの自動判定や経費の相談ができるようになります。Wakerunの全機能は AI がなくても使えます。
            </p>
            <p className="text-text-muted mt-2 text-xs">
              AI の回答はあくまで参考情報です。正確な判断は税理士にご確認ください。
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="font-semibold text-text mb-3">AI サービスの選択</div>
          <div className="space-y-2">
            {PROVIDERS.map((p) => {
              const selected = provider === p.key;
              return (
                <button
                  key={String(p.key)}
                  type="button"
                  onClick={() => setProvider(p.key)}
                  className={cn(
                    "w-full text-left rounded-lg border p-4 transition-colors",
                    selected
                      ? "border-primary bg-primary-soft"
                      : "border-border hover:bg-sidebar-hover",
                  )}
                >
                  <div className="font-semibold text-text">{p.title}</div>
                  <div className="text-xs text-text-muted mt-1">
                    {p.description}
                  </div>
                </button>
              );
            })}
          </div>
        </CardBody>
      </Card>

      {current?.requiresKey && (
        <Card>
          <CardBody className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="api_key">API キー</Label>
              <Input
                id="api_key"
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={current.keyPlaceholder ?? "API キーを入力"}
                className="font-mono"
              />
              {current.keyHelp && (
                <p className="text-xs text-text-muted">{current.keyHelp}</p>
              )}
              <p className="text-xs text-text-muted">
                API キーはあなたの PC の中にだけ保存されます。外部に送信されることはありません。
              </p>
              <div className="flex items-start gap-2 rounded-lg bg-bg p-3 text-xs text-text-muted">
                <AlertTriangle size={14} className="shrink-0 mt-0.5 text-primary" />
                <span>
                  現状は簡易難読化で保存されています。より厳密な暗号化保存は将来のアップデートで対応予定です。
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                onClick={handleTest}
                disabled={!apiKey || testing}
              >
                {testing ? "テスト中..." : "接続テスト"}
              </Button>
              {testResult && (
                <div
                  className={cn(
                    "text-xs flex items-center gap-1.5",
                    testResult.ok ? "text-positive" : "text-negative",
                  )}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  {testResult.message}
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      {provider === "ollama" && (
        <Card>
          <CardBody className="text-sm text-text-muted space-y-2">
            <div className="font-semibold text-text">Ollama の使い方</div>
            <p>
              お使いの PC で{" "}
              <code className="bg-bg px-1.5 py-0.5 rounded text-xs">ollama serve</code>{" "}
              を起動し、任意のモデル（例:{" "}
              <code className="bg-bg px-1.5 py-0.5 rounded text-xs">llama3.2</code>
              ）を<code className="bg-bg px-1.5 py-0.5 rounded text-xs">ollama pull</code>
              しておいてください。Wakerunからは
              <code className="bg-bg px-1.5 py-0.5 rounded text-xs">http://localhost:11434</code>
              に接続します。
            </p>
            <div className="pt-2">
              <Button
                variant="secondary"
                onClick={handleTest}
                disabled={testing}
              >
                {testing ? "テスト中..." : "接続テスト"}
              </Button>
              {testResult && (
                <div
                  className={cn(
                    "mt-2 text-xs flex items-center gap-1.5",
                    testResult.ok ? "text-positive" : "text-negative",
                  )}
                >
                  {testResult.ok ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}
                  {testResult.message}
                </div>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-positive">
            <CheckCircle2 size={16} />
            保存しました
          </span>
        )}
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "保存中..." : "変更を保存"}
        </Button>
      </div>
    </div>
  );
}
