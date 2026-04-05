import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Eye, EyeOff, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import { getSettings, updateSettings } from "@/lib/db";
import { useSessionStore } from "@/stores/sessionStore";
import type { TaxFilingType } from "@/types";

const FILING_OPTIONS: {
  key: TaxFilingType;
  title: string;
  subtitle: string;
}[] = [
  {
    key: "blue65",
    title: "青色申告（しっかり記帳コース）",
    subtitle: "65万円の税金の割引つき",
  },
  {
    key: "blue10",
    title: "青色申告（かんたん記帳コース）",
    subtitle: "10万円の税金の割引つき",
  },
  {
    key: "white",
    title: "白色申告（いちばんシンプル）",
    subtitle: "税金の割引はありません",
  },
];

function formatPostalCode(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 7);
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)}-${digits.slice(3)}`;
}

function formatMyNumber(value: string): string {
  // 12桁を 4-4-4 で表示
  const digits = value.replace(/\D/g, "").slice(0, 12);
  const parts: string[] = [];
  if (digits.length > 0) parts.push(digits.slice(0, 4));
  if (digits.length > 4) parts.push(digits.slice(4, 8));
  if (digits.length > 8) parts.push(digits.slice(8, 12));
  return parts.join("-");
}

function maskMyNumber(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 0) return "";
  if (digits.length <= 4) return "*".repeat(digits.length);
  return "*".repeat(Math.max(0, digits.length - 4)) + digits.slice(-4);
}

export function ProfileSettings() {
  const setGlobalSettings = useSessionStore((s) => s.setSettings);
  const [userName, setUserName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [filingType, setFilingType] = useState<TaxFilingType>("blue65");
  const [fiscalYear, setFiscalYear] = useState<number>(new Date().getFullYear());
  const [postalCode, setPostalCode] = useState("");
  const [address, setAddress] = useState("");
  const [myNumber, setMyNumber] = useState("");
  const [revealMyNumber, setRevealMyNumber] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getSettings().then((s) => {
      setUserName(s.user_name);
      setBusinessType(s.business_type);
      setFilingType(s.tax_filing_type);
      setFiscalYear(s.fiscal_year);
      setPostalCode(s.postal_code ?? "");
      setAddress(s.address ?? "");
      setMyNumber(s.my_number ?? "");
      setLoading(false);
    });
  }, []);

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    await updateSettings({
      user_name: userName,
      business_type: businessType,
      tax_filing_type: filingType,
      fiscal_year: fiscalYear,
      postal_code: postalCode.replace(/\D/g, ""),
      address,
      my_number: myNumber.replace(/\D/g, ""),
    });
    const fresh = await getSettings();
    setGlobalSettings(fresh);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (loading) {
    return <div className="py-10 text-center text-sm text-text-muted">読み込み中...</div>;
  }

  const myNumberDigits = myNumber.replace(/\D/g, "");
  const myNumberDisplay = revealMyNumber
    ? formatMyNumber(myNumber)
    : maskMyNumber(myNumber);

  return (
    <div className="space-y-6">
      <Card>
        <CardBody className="space-y-5 max-w-2xl">
          <div>
            <div className="font-semibold text-text">お名前・お仕事</div>
            <div className="text-xs text-text-muted mt-1">
              確定申告書類に記載される基本情報です。
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="user_name">お名前</Label>
            <Input
              id="user_name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="例: 田中 太郎"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="business_type">お仕事の内容</Label>
            <Input
              id="business_type"
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value)}
              placeholder="例: Webデザイナー"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="fiscal_year">会計年度</Label>
            <Input
              id="fiscal_year"
              type="number"
              value={fiscalYear}
              onChange={(e) => setFiscalYear(Number(e.target.value))}
              className="tabular max-w-[160px]"
            />
            <p className="text-xs text-text-muted">
              確定申告の対象となる年を指定します。
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 max-w-2xl">
          <div>
            <div className="font-semibold text-text">ご住所</div>
            <div className="text-xs text-text-muted mt-1">
              確定申告書類に記載される住所です。
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="postal_code">郵便番号</Label>
            <Input
              id="postal_code"
              value={formatPostalCode(postalCode)}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="例: 150-0001"
              className="tabular max-w-[180px]"
              inputMode="numeric"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="address">住所</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="例: 東京都渋谷区神宮前1-2-3 ○○マンション101号室"
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-5 max-w-2xl">
          <div>
            <div className="font-semibold text-text flex items-center gap-2">
              <ShieldAlert size={16} className="text-negative" />
              マイナンバー（個人番号）
            </div>
            <div className="text-xs text-text-muted mt-1">
              確定申告書類の第二表に記載します。入力は任意です。
            </div>
          </div>

          <div className="rounded-lg border border-negative/30 bg-negative-soft p-3 flex items-start gap-2 text-xs text-text">
            <AlertTriangle size={14} className="shrink-0 mt-0.5 text-negative" />
            <div>
              <strong>重要なセキュリティ情報</strong>
              <div className="mt-1 text-text-muted leading-relaxed">
                マイナンバーはこの PC のローカルデータベースに平文で保存されます。
                <br />
                バックアップファイル（.wakerun）を他人に共有・アップロードする際は、マイナンバーも含まれている点に十分ご注意ください。
                <br />
                共用 PC での入力はおすすめしません。不安な場合は空欄のままにして、申告時だけ別途書類に手書きしてください。
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="my_number">マイナンバー（12 桁）</Label>
            <div className="flex items-center gap-2">
              <Input
                id="my_number"
                value={myNumberDisplay}
                onChange={(e) => setMyNumber(e.target.value)}
                placeholder="例: 1234-5678-9012"
                className="tabular max-w-[260px] font-mono"
                inputMode="numeric"
                type={revealMyNumber ? "text" : "password"}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setRevealMyNumber((v) => !v)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-text-muted hover:bg-sidebar-hover"
                aria-label={revealMyNumber ? "マスク表示に戻す" : "表示する"}
                title={revealMyNumber ? "マスク表示に戻す" : "表示する"}
              >
                {revealMyNumber ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-xs text-text-muted">
              {myNumberDigits.length > 0
                ? `${myNumberDigits.length}/12 桁入力済み`
                : "空欄のまま保存することもできます"}
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="mb-4">
            <div className="font-semibold text-text">申告タイプ</div>
            <p className="text-sm text-text-muted mt-1">
              いつでも変更できます。年の途中で変えても大丈夫です。
            </p>
          </div>
          <div className="space-y-2">
            {FILING_OPTIONS.map((opt) => {
              const selected = filingType === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setFilingType(opt.key)}
                  className={cn(
                    "w-full text-left rounded-lg border p-4 transition-colors",
                    selected
                      ? "border-primary bg-primary-soft"
                      : "border-border hover:bg-sidebar-hover",
                  )}
                >
                  <div className="font-semibold text-text">{opt.title}</div>
                  <div className="text-xs text-primary mt-1">{opt.subtitle}</div>
                </button>
              );
            })}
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
        <Button onClick={handleSave} disabled={saving || !userName.trim()}>
          {saving ? "保存中..." : "変更を保存"}
        </Button>
      </div>
    </div>
  );
}
