import { useEffect, useState } from "react";
import { CheckCircle2, FileText, Info } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { getSettings, updateInvoiceIssuerSettings } from "@/lib/db";
import { toast } from "@/stores/toastStore";
import { useSessionStore } from "@/stores/sessionStore";

export function InvoiceIssuerSettings() {
  const setGlobalSettings = useSessionStore((s) => s.setSettings);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [bankInfo, setBankInfo] = useState("");
  const [prefix, setPrefix] = useState("INV-");
  const [nextNumber, setNextNumber] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setRegistrationNumber(s.invoice_registration_number ?? "");
      setBankInfo(s.invoice_bank_info ?? "");
      setPrefix(s.invoice_prefix || "INV-");
      setNextNumber(s.invoice_next_number || 1);
      setLoading(false);
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    try {
      await updateInvoiceIssuerSettings({
        invoice_registration_number: registrationNumber.trim(),
        invoice_bank_info: bankInfo,
        invoice_prefix: prefix || "INV-",
        invoice_next_number: nextNumber > 0 ? nextNumber : 1,
      });
      const fresh = await getSettings();
      setGlobalSettings(fresh);
      setSaved(true);
      toast("請求書設定を保存しました", { tone: "success" });
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      toast("保存に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setSaving(false);
  }

  if (loading) {
    return (
      <div className="py-10 text-center text-sm text-text-muted">
        読み込み中...
      </div>
    );
  }

  // 登録番号の形式チェック
  const trimmedReg = registrationNumber.replace(/\s/g, "");
  const isValidReg =
    trimmedReg === "" || /^T\d{13}$/.test(trimmedReg.toUpperCase());

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Info size={18} />
          </div>
          <div className="text-sm text-text space-y-1">
            <div className="font-semibold">請求書に印字される発行者情報です</div>
            <p className="text-text-muted">
              氏名・住所は「基本情報」タブの情報が自動で使われます。このタブでは、
              <strong>インボイス制度の登録番号</strong>
              ・振込先・請求書番号の連番ルールを設定します。
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 max-w-2xl">
          <div>
            <div className="font-semibold text-text flex items-center gap-2">
              <FileText size={16} className="text-primary" />
              インボイス制度 (適格請求書発行事業者)
            </div>
            <div className="text-xs text-text-muted mt-1">
              税務署に登録済みの事業者は、請求書に登録番号の記載が必要です。
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="reg_number">登録番号</Label>
            <Input
              id="reg_number"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              placeholder="例: T1234567890123"
              className="font-mono tabular"
            />
            <p className="text-xs text-text-muted">
              「T」+ 13 桁の数字。国税庁の「適格請求書発行事業者公表サイト」で確認できます。未登録の場合は空欄で OK。
            </p>
            {!isValidReg && (
              <p className="text-xs text-negative">
                形式が正しくありません。T + 13 桁の数字で入力してください。
              </p>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4 max-w-2xl">
          <div>
            <div className="font-semibold text-text">お振込先</div>
            <div className="text-xs text-text-muted mt-1">
              請求書のフッターに表示されます。複数行で入力できます。
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="bank_info">振込先情報</Label>
            <textarea
              id="bank_info"
              value={bankInfo}
              onChange={(e) => setBankInfo(e.target.value)}
              placeholder={
                "例:\n三菱UFJ銀行 渋谷支店\n普通 1234567\nワケルン タロウ"
              }
              className="w-full min-h-[120px] rounded-lg border border-border bg-surface p-3 text-sm resize-y font-mono"
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4 max-w-2xl">
          <div>
            <div className="font-semibold text-text">請求書番号の連番</div>
            <div className="text-xs text-text-muted mt-1">
              新しい請求書を作成した時に自動で割り当てられる番号のルールです。
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="prefix">先頭の文字</Label>
              <Input
                id="prefix"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="例: INV-"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="next_number">次の番号</Label>
              <Input
                id="next_number"
                type="number"
                min={1}
                className="tabular"
                value={nextNumber}
                onChange={(e) => setNextNumber(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="rounded-lg bg-bg border border-border p-3 text-sm">
            <div className="text-xs text-text-muted">次に発行される番号</div>
            <div className="font-mono font-bold text-text text-base mt-1">
              {prefix}
              {String(nextNumber).padStart(4, "0")}
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="flex items-center justify-end gap-3">
        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-positive">
            <CheckCircle2 size={16} />
            保存しました
          </span>
        )}
        <Button onClick={handleSave} disabled={saving || !isValidReg}>
          {saving ? "保存中..." : "変更を保存"}
        </Button>
      </div>
    </div>
  );
}
