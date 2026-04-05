import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Code,
  CreditCard,
  Download,
  ExternalLink,
  FileArchive,
  FileSpreadsheet,
  Landmark,
  Send,
  Shield,
  Sparkles,
  UserCircle,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { listTransactions } from "@/lib/db";
import { buildSubmissionBundle } from "@/lib/tax";
import { downloadBlob } from "@/lib/export";
import { openExternal } from "@/lib/openExternal";
import { toast } from "@/stores/toastStore";
import { generateEtaxCsv, generateEtaxXml } from "@/lib/etax";
import { saveMultiSectionPdf } from "@/lib/pdf";
import { useSessionStore } from "@/stores/sessionStore";
import type { SubmissionBundle } from "@/lib/tax";
import { DeductionInput } from "./DeductionInput";
import { PrintableTaxReturn } from "./PrintableTaxReturn";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

interface StepDef {
  key: number;
  label: string;
  shortLabel: string;
  location: "wakerun" | "external";
}

const STEPS: StepDef[] = [
  { key: 1, label: "準備の確認", shortLabel: "準備", location: "wakerun" },
  { key: 2, label: "控除の入力", shortLabel: "控除", location: "wakerun" },
  { key: 3, label: "数値の確認", shortLabel: "確認", location: "wakerun" },
  { key: 4, label: "書類をダウンロード", shortLabel: "書類", location: "wakerun" },
  { key: 5, label: "e-Tax で電子申告", shortLabel: "電子申告", location: "external" },
  { key: 6, label: "納税", shortLabel: "納税", location: "external" },
  { key: 7, label: "完了", shortLabel: "完了", location: "wakerun" },
];

export function TaxReturnWizard() {
  const settings = useSessionStore((s) => s.settings);
  const navigate = useNavigate();

  const [step, setStep] = useState<number>(1);
  const [year, setYear] = useState<number>(
    settings?.fiscal_year ?? new Date().getFullYear(),
  );

  const [bundle, setBundle] = useState<SubmissionBundle | null>(null);
  const [entryCount, setEntryCount] = useState<number | null>(null);
  const [latestEntryDate, setLatestEntryDate] = useState<string | null>(null);

  const [downloadedPdf, setDownloadedPdf] = useState(false);
  const [downloadedXml, setDownloadedXml] = useState(false);
  const [downloadedCsv, setDownloadedCsv] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const [submitted, setSubmitted] = useState(false);
  const [paymentChosen, setPaymentChosen] = useState(false);
  const [kept7Years, setKept7Years] = useState(false);

  const [deductionRefreshKey, setDeductionRefreshKey] = useState(0);

  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!settings) return;
    buildSubmissionBundle(year, settings.tax_filing_type)
      .then(setBundle)
      .catch(() => setBundle(null));
  }, [year, settings, deductionRefreshKey]);

  useEffect(() => {
    listTransactions({}).then((rows) => {
      // 指定年の取引のみ抽出
      const inYear = rows.filter((r) => r.date.startsWith(`${year}-`));
      setEntryCount(inYear.length);
      if (inYear.length > 0) {
        // date は降順ソート済み
        setLatestEntryDate(inYear[0].date);
      } else {
        setLatestEntryDate(null);
      }
    });
  }, [year]);

  if (!settings) return null;

  function goNext() {
    setStep((s) => Math.min(STEPS.length, s + 1));
  }
  function goPrev() {
    setStep((s) => Math.max(1, s - 1));
  }

  function reportError(e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    setExportError(msg);
    toast("書き出しに失敗しました", { tone: "error", description: msg });
  }

  async function handleExportPdfBundle() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const fresh = await buildSubmissionBundle(year, settings.tax_filing_type);
      setBundle(fresh);
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      const root = printableRef.current;
      if (!root) throw new Error("書類の準備に失敗しました。");
      const sections = Array.from(
        root.querySelectorAll<HTMLElement>("[data-tax-section]"),
      );
      if (sections.length === 0) throw new Error("セクションが見つかりません。");
      await saveMultiSectionPdf(sections, {
        filename: `wakerun-submission-${year}.pdf`,
      });
      setDownloadedPdf(true);
      toast("提出書類一式をダウンロードしました", {
        tone: "success",
        description: `wakerun-submission-${year}.pdf`,
      });
    } catch (e) {
      reportError(e);
    }
    setExporting(false);
  }

  async function handleExportXml() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const fresh = await buildSubmissionBundle(year, settings.tax_filing_type);
      const xml = generateEtaxXml(settings, fresh);
      const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
      downloadBlob(blob, `wakerun-shinkokusho-${year}.xml`);
      setDownloadedXml(true);
      toast("XML をダウンロードしました", {
        tone: "success",
        description: `wakerun-shinkokusho-${year}.xml`,
      });
    } catch (e) {
      reportError(e);
    }
    setExporting(false);
  }

  async function handleExportCsv() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const fresh = await buildSubmissionBundle(year, settings.tax_filing_type);
      const csv = generateEtaxCsv(settings, fresh);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      downloadBlob(blob, `wakerun-shinkokusho-${year}.csv`);
      setDownloadedCsv(true);
      toast("CSV をダウンロードしました", {
        tone: "success",
        description: `wakerun-shinkokusho-${year}.csv`,
      });
    } catch (e) {
      reportError(e);
    }
    setExporting(false);
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">新たに確定申告する</h1>
          <p className="text-sm text-text-muted mt-1">
            {year} 年分の確定申告を 7 つのステップで進めていきます。
            Wakerun で完結しない部分（電子申告・納税）も順番に案内します。
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/tax-return")}
        >
          <ChevronLeft size={14} />
          戻る
        </Button>
      </div>

      <StepIndicator step={step} />

      <div className="mt-6">
        {step === 1 && (
          <StepPrepare
            settings={settings}
            year={year}
            setYear={setYear}
            entryCount={entryCount}
            latestEntryDate={latestEntryDate}
          />
        )}
        {step === 2 && (
          <StepDeductions
            year={year}
            onChanged={() => setDeductionRefreshKey((k) => k + 1)}
          />
        )}
        {step === 3 && <StepReview bundle={bundle} />}
        {step === 4 && (
          <StepDownload
            downloadedPdf={downloadedPdf}
            downloadedXml={downloadedXml}
            downloadedCsv={downloadedCsv}
            exporting={exporting}
            exportError={exportError}
            onExportPdf={handleExportPdfBundle}
            onExportXml={handleExportXml}
            onExportCsv={handleExportCsv}
          />
        )}
        {step === 5 && (
          <StepEtax
            submitted={submitted}
            onSubmittedChange={setSubmitted}
            filingType={settings.tax_filing_type}
          />
        )}
        {step === 6 && (
          <StepPayment
            paymentChosen={paymentChosen}
            onPaymentChosenChange={setPaymentChosen}
          />
        )}
        {step === 7 && (
          <StepComplete
            submitted={submitted}
            paymentChosen={paymentChosen}
            kept7Years={kept7Years}
            onKept7YearsChange={setKept7Years}
            onFinish={() => navigate("/")}
          />
        )}
      </div>

      <div className="mt-8 flex items-center justify-between">
        {step > 1 ? (
          <Button variant="ghost" onClick={goPrev}>
            <ChevronLeft size={16} />
            前のステップ
          </Button>
        ) : (
          <span />
        )}
        {step < STEPS.length && (
          <Button onClick={goNext}>
            次のステップ
            <ChevronRight size={16} />
          </Button>
        )}
      </div>

      {/* PDF 生成用オフスクリーン */}
      {bundle && (
        <PrintableTaxReturn
          ref={printableRef}
          settings={settings}
          bundle={bundle}
        />
      )}
    </div>
  );
}

// ============================================================
// Step Indicator
// ============================================================
function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-1">
      {STEPS.map((s, i) => {
        const active = s.key === step;
        const done = s.key < step;
        return (
          <li key={s.key} className="flex items-center gap-1 flex-1">
            <div
              className={cn(
                "flex items-center gap-2 px-2 py-2 rounded-lg flex-1",
                active && "bg-primary-soft",
              )}
            >
              <div
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shrink-0",
                  done && "bg-primary text-white",
                  active && "bg-white text-primary border-2 border-primary",
                  !done && !active && "bg-sidebar-hover text-text-muted",
                )}
              >
                {done ? <Check size={14} /> : s.key}
              </div>
              <div className="min-w-0">
                <div
                  className={cn(
                    "text-xs font-semibold truncate",
                    active ? "text-primary" : "text-text-muted",
                  )}
                >
                  {s.shortLabel}
                </div>
                {s.location === "external" && (
                  <div className="text-[9px] text-text-muted leading-none mt-0.5">
                    Wakerun 外
                  </div>
                )}
              </div>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={cn(
                  "h-0.5 w-3 shrink-0",
                  done ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ============================================================
// Step 1: 準備の確認
// ============================================================
function StepPrepare({
  settings,
  year,
  setYear,
  entryCount,
  latestEntryDate,
}: {
  settings: NonNullable<ReturnType<typeof useSessionStore.getState>["settings"]>;
  year: number;
  setYear: (y: number) => void;
  entryCount: number | null;
  latestEntryDate: string | null;
}) {
  const checks = useMemo(() => {
    const hasAddress = !!settings.address && !!settings.postal_code;
    const hasMyNumber = !!settings.my_number;
    const hasName = !!settings.user_name;
    const hasOccupation = !!settings.business_type;
    return {
      hasName,
      hasOccupation,
      hasAddress,
      hasMyNumber,
    };
  }, [settings]);

  return (
    <div className="space-y-5">
      <StepHeader
        number={1}
        title="準備の確認"
        description="確定申告に必要な基本情報と、今年分の記帳状況を確認します。"
      />

      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-text">対象年度</div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setYear(year - 1)}
              >
                <ChevronLeft size={14} />
              </Button>
              <div className="text-lg font-bold tabular">{year} 年分</div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setYear(year + 1)}
                disabled={year >= new Date().getFullYear()}
              >
                <ChevronRight size={14} />
              </Button>
            </div>
          </div>
          <p className="text-xs text-text-muted">
            通常は前年分を申告します。例: 2026 年 2〜3 月に申告する場合は 2025 年分。
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="flex items-start gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
              <UserCircle size={18} />
            </div>
            <div>
              <div className="font-semibold text-text">基本情報のチェック</div>
              <div className="text-xs text-text-muted mt-0.5">
                申告書類に印字される情報です。未入力があれば設定画面で入力しておきましょう。
              </div>
            </div>
          </div>

          <ul className="space-y-2">
            <CheckItem ok={checks.hasName} label="氏名" value={settings.user_name || "未入力"} />
            <CheckItem
              ok={checks.hasOccupation}
              label="職業"
              value={settings.business_type || "未入力"}
            />
            <CheckItem
              ok={checks.hasAddress}
              label="住所"
              value={
                settings.address
                  ? `${settings.postal_code ? "〒" + settings.postal_code + " " : ""}${settings.address}`
                  : "未入力"
              }
            />
            <CheckItem
              ok={checks.hasMyNumber}
              label="マイナンバー"
              value={
                settings.my_number
                  ? "入力済み (下4桁 " + settings.my_number.slice(-4) + ")"
                  : "未入力（任意）"
              }
              optional={!checks.hasMyNumber}
            />
          </ul>

          {(!checks.hasName ||
            !checks.hasOccupation ||
            !checks.hasAddress) && (
            <Link
              to="/settings/profile"
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              設定で入力する
              <ArrowRight size={14} />
            </Link>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="flex items-start gap-3 mb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-positive-soft text-positive shrink-0">
              <Sparkles size={18} />
            </div>
            <div>
              <div className="font-semibold text-text">記帳状況</div>
              <div className="text-xs text-text-muted mt-0.5">
                今年分の記帳が終わっているか確認しましょう。漏れがある場合は記帳を済ませてから進めてください。
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-bg border border-border p-4">
            <div className="text-sm text-text-muted">
              {year} 年分の取引件数
            </div>
            <div className="text-2xl font-bold text-text tabular mt-1">
              {entryCount === null ? "..." : `${entryCount} 件`}
            </div>
            {latestEntryDate && (
              <div className="text-xs text-text-muted mt-1">
                直近の記帳: {latestEntryDate}
              </div>
            )}
          </div>

          <div className="mt-3 rounded-lg border border-primary/30 bg-primary-soft p-3 text-xs text-text">
            <strong>ヒント:</strong>{" "}
            1 年分の取引がすべて入っていますか？ 銀行口座・クレジットカード明細と照らし合わせて漏れをチェックしましょう。
            <div className="mt-2">
              <Link
                to="/entries"
                className="inline-flex items-center gap-1 text-primary hover:underline"
              >
                記録の一覧を見る
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}

function CheckItem({
  ok,
  label,
  value,
  optional,
}: {
  ok: boolean;
  label: string;
  value: string;
  optional?: boolean;
}) {
  return (
    <li className="flex items-start gap-3 text-sm">
      <div
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          ok
            ? "bg-positive text-white"
            : optional
              ? "bg-sidebar-hover text-text-muted"
              : "bg-negative-soft text-negative",
        )}
      >
        {ok ? (
          <Check size={12} strokeWidth={3} />
        ) : (
          <AlertTriangle size={11} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs text-text-muted">{label}</div>
        <div className={cn("truncate", ok ? "text-text" : "text-text-muted")}>
          {value}
        </div>
      </div>
    </li>
  );
}

// ============================================================
// Step 2: 控除の入力
// ============================================================
function StepDeductions({
  year,
  onChanged,
}: {
  year: number;
  onChanged: () => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeader
        number={2}
        title="控除の入力"
        description="該当する控除を入力しましょう。わからない項目は空欄のままで大丈夫です。"
      />

      <div onBlur={onChanged}>
        <DeductionInput year={year} />
      </div>

      <Card>
        <CardBody className="text-xs text-text-muted space-y-1">
          <div className="font-semibold text-text text-sm">ヒント</div>
          <ul className="list-disc pl-5 space-y-0.5">
            <li>国民健康保険・国民年金は年末に市区町村から送られる控除証明書を参照</li>
            <li>生命保険料・地震保険料は保険会社からの控除証明書ハガキ</li>
            <li>iDeCo は国民年金基金連合会からの払込証明書</li>
            <li>医療費は領収書を合算（年間 10 万円超の部分が控除対象）</li>
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}

// ============================================================
// Step 3: 数値の確認
// ============================================================
function StepReview({ bundle }: { bundle: SubmissionBundle | null }) {
  if (!bundle) {
    return (
      <div className="py-10 text-center text-sm text-text-muted">
        計算中...
      </div>
    );
  }
  const { data } = bundle;
  const afterBlue = Math.max(0, data.grossProfit - data.blueDeduction);
  return (
    <div className="space-y-5">
      <StepHeader
        number={3}
        title="数値の確認"
        description="Wakerun が計算した所得と税額の概算です。大きな違和感がないか確認してください。"
      />

      <div className="grid grid-cols-2 gap-3">
        <SummaryCard label="収入合計" value={yen(data.totalIncome)} tone="positive" />
        <SummaryCard
          label="経費合計 (減価償却含む)"
          value={yen(data.totalExpense + data.depreciation)}
          tone="negative"
        />
        <SummaryCard
          label="所得金額"
          value={yen(data.grossProfit)}
          tone="primary"
        />
        <SummaryCard
          label="青色申告特別控除"
          value={`−${yen(data.blueDeduction)}`}
          tone="primary"
        />
      </div>

      <Card>
        <CardBody className="space-y-2">
          <div className="font-semibold text-text text-sm mb-2">税額の計算</div>
          <KvLine label="事業所得 (特別控除後)" value={yen(afterBlue)} />
          <KvLine label="所得控除 合計" value={`−${yen(data.totalDeductions)}`} muted />
          <div className="border-t border-border my-2" />
          <KvLine
            label="課税される所得金額"
            value={yen(data.taxableIncome)}
            bold
          />
          <div className="rounded-lg bg-primary-soft p-3 mt-2 flex items-center justify-between">
            <div className="font-semibold text-text">所得税額 (概算)</div>
            <div className="text-xl font-bold text-primary tabular">
              {yen(data.incomeTax)}
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="rounded-lg border border-primary/30 bg-primary-soft p-3 text-xs text-text">
        <strong>数値に違和感がありますか？</strong>{" "}
        前のステップに戻るか、
        <Link to="/entries" className="text-primary underline mx-1">
          記録の一覧
        </Link>
        で取引を見直してください。
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "positive" | "negative" | "primary";
}) {
  const color = {
    positive: "text-positive",
    negative: "text-negative",
    primary: "text-primary",
  }[tone];
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="text-xs text-text-muted">{label}</div>
      <div className={`mt-1 text-xl font-bold tabular ${color}`}>{value}</div>
    </div>
  );
}

function KvLine({
  label,
  value,
  muted,
  bold,
}: {
  label: string;
  value: string;
  muted?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={muted ? "text-text-muted" : "text-text"}>{label}</span>
      <span
        className={cn(
          "tabular",
          bold ? "font-bold text-text" : muted ? "text-text-muted" : "text-text",
        )}
      >
        {value}
      </span>
    </div>
  );
}

// ============================================================
// Step 4: 書類をダウンロード
// ============================================================
function StepDownload({
  downloadedPdf,
  downloadedXml,
  downloadedCsv,
  exporting,
  exportError,
  onExportPdf,
  onExportXml,
  onExportCsv,
}: {
  downloadedPdf: boolean;
  downloadedXml: boolean;
  downloadedCsv: boolean;
  exporting: boolean;
  exportError: string | null;
  onExportPdf: () => void;
  onExportXml: () => void;
  onExportCsv: () => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeader
        number={4}
        title="書類をダウンロード"
        description="次のステップで e-Tax に転記するための参考書類と、保管用の PDF をダウンロードします。"
      />

      <div className="space-y-3">
        <DownloadCard
          icon={<FileArchive size={20} />}
          title="提出書類一式（PDF）"
          description="損益計算書・月別・減価償却・貸借対照表・所得税計算をまとめた複数ページ PDF。保管・確認用。"
          recommended
          done={downloadedPdf}
          onDownload={onExportPdf}
          loading={exporting}
        />
        <DownloadCard
          icon={<Code size={20} />}
          title="e-Tax 向け XML（参考）"
          description="申告書 第一表・第二表の全項目を構造化した XML。e-Tax 画面への手入力時の参照用。"
          done={downloadedXml}
          onDownload={onExportXml}
          loading={exporting}
        />
        <DownloadCard
          icon={<FileSpreadsheet size={20} />}
          title="確定申告書データ CSV"
          description="セクション / 通し番号 / 項目名 / 値 の 4 列。Excel でも開けます。"
          done={downloadedCsv}
          onDownload={onExportCsv}
          loading={exporting}
        />
      </div>

      {exportError && (
        <div className="rounded-lg border border-negative/30 bg-negative-soft p-3 text-sm text-negative">
          {exportError}
        </div>
      )}

      <div className="rounded-lg border border-primary/30 bg-primary-soft p-3 text-xs text-text">
        <strong>ヒント:</strong>{" "}
        最低でも <strong>提出書類一式 PDF</strong>{" "}
        はダウンロードしておきましょう。次のステップで e-Tax に数値を転記する時に、この PDF を横に並べて見ながら入力するのが一番スムーズです。
      </div>
    </div>
  );
}

function DownloadCard({
  icon,
  title,
  description,
  recommended,
  done,
  loading,
  onDownload,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  recommended?: boolean;
  done: boolean;
  loading: boolean;
  onDownload: () => void;
}) {
  return (
    <div
      className={cn(
        "rounded-lg border p-4 flex items-start gap-3",
        done ? "border-positive bg-positive-soft" : "border-border bg-surface",
      )}
    >
      <div
        className={cn(
          "flex h-10 w-10 items-center justify-center rounded-lg shrink-0",
          done ? "bg-positive text-white" : "bg-primary-soft text-primary",
        )}
      >
        {done ? <Check size={18} /> : icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-semibold text-text text-sm">{title}</div>
          {recommended && (
            <span className="rounded bg-primary text-white text-[10px] px-1.5 py-0.5 font-bold">
              推奨
            </span>
          )}
          {done && (
            <span className="text-[10px] text-positive font-bold">
              ダウンロード済み
            </span>
          )}
        </div>
        <div className="text-xs text-text-muted mt-1">{description}</div>
      </div>
      <Button
        variant={done ? "secondary" : "primary"}
        size="sm"
        onClick={onDownload}
        disabled={loading}
      >
        <Download size={14} />
        {done ? "再取得" : "ダウンロード"}
      </Button>
    </div>
  );
}

// ============================================================
// Step 5: e-Tax で電子申告 (Wakerun 外)
// ============================================================
function StepEtax({
  submitted,
  onSubmittedChange,
  filingType,
}: {
  submitted: boolean;
  onSubmittedChange: (v: boolean) => void;
  filingType: "blue65" | "blue10" | "white";
}) {
  const isBlue = filingType !== "white";
  return (
    <div className="space-y-5">
      <StepHeader
        number={5}
        title="e-Tax で電子申告する"
        description="ここから先は Wakerun の外で行う作業です。国税庁のサイトで申告書を作成・送信します。"
        external
      />

      <Card>
        <CardBody className="space-y-3">
          <div className="font-semibold text-text flex items-center gap-2">
            <Shield size={16} className="text-primary" />
            必要なもの
          </div>
          <ul className="text-sm text-text space-y-1.5 list-disc pl-5">
            <li>マイナンバーカード（有効期限内のもの）</li>
            <li>
              マイナンバーカードの署名用電子証明書の暗証番号（6〜16 桁の英数字）
            </li>
            <li>
              マイナンバーカードの利用者証明用電子証明書の暗証番号（4 桁の数字）
            </li>
            <li>スマートフォン（マイナポータルアプリ）または IC カードリーダー</li>
            <li>前のステップでダウンロードした Wakerun の PDF（数値の参照用）</li>
          </ul>
          <div className="text-xs text-text-muted">
            マイナンバーカードを持っていない場合は、税務署で発行される「ID・パスワード方式の届出完了通知」があれば代用できます。
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-4">
          <div className="font-semibold text-text flex items-center gap-2">
            <Send size={16} className="text-primary" />
            手順
          </div>

          <InstructionStep
            n={1}
            title="確定申告書等作成コーナーを開く"
            body={
              <>
                国税庁の公式ツール「確定申告書等作成コーナー」を開きます。
                <button
                  type="button"
                  onClick={() => openExternal("https://www.keisan.nta.go.jp/")}
                  className="ml-1 inline-flex items-center gap-1 text-primary hover:underline"
                >
                  keisan.nta.go.jp
                  <ExternalLink size={11} />
                </button>
              </>
            }
          />
          <InstructionStep
            n={2}
            title="「作成開始」を選ぶ"
            body="トップページの「作成開始」ボタンを押し、提出方法として「e-Tax で提出 マイナンバーカード方式」を選びます。"
          />
          <InstructionStep
            n={3}
            title="マイナポータル経由でログイン"
            body="スマホのマイナポータルアプリ、または IC カードリーダーでマイナンバーカードを読み取り、暗証番号を入力してログインします。"
          />
          <InstructionStep
            n={4}
            title="「所得税」を選び、申告書の作成を開始"
            body="「令和 _ 年分の申告書等の作成」から「所得税」を選びます。画面の案内に従って進めます。"
          />
          <InstructionStep
            n={5}
            title="事業所得（営業等）の金額を入力"
            body={
              isBlue
                ? "Wakerun の PDF「所得税及び復興特別所得税の確定申告書 第一表」を見ながら、収入金額等（ア 事業 営業等）と所得金額等（1 事業 営業等）を転記します。"
                : "Wakerun の PDF「収支内訳書」の数値を画面の案内に従って入力します。"
            }
          />
          <InstructionStep
            n={6}
            title={isBlue ? "青色申告決算書 を入力" : "収支内訳書 を入力"}
            body={
              isBlue
                ? "「青色申告決算書」のセクションで、Wakerun の PDF（損益計算書・月別売上・減価償却・貸借対照表）を見ながら各項目を入力します。"
                : "収支内訳書の経費欄を、Wakerun の PDF を見ながら転記します。"
            }
          />
          <InstructionStep
            n={7}
            title="所得控除を入力"
            body="社会保険料控除・生命保険料控除・iDeCo 等を、Wakerun の第二表内訳を見ながら入力します。"
          />
          <InstructionStep
            n={8}
            title="マイナンバーを入力"
            body="第二表にマイナンバーを入力します。Wakerun に登録済みであれば設定画面で確認できます。"
          />
          <InstructionStep
            n={9}
            title="内容を確認して送信"
            body="入力内容を画面で最終確認し、送信します。送信後に「受信通知」が表示・メール送信されますので、必ず保存してください。"
          />
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={submitted}
              onChange={(e) => onSubmittedChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <div className="flex-1">
              <div className="font-semibold text-text text-sm">
                e-Tax での送信が完了しました
              </div>
              <div className="text-xs text-text-muted mt-0.5">
                受信通知をメール or 画面で確認できたらチェックしてください。
              </div>
            </div>
          </label>
        </CardBody>
      </Card>
    </div>
  );
}

function InstructionStep({
  n,
  title,
  body,
}: {
  n: number;
  title: string;
  body: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary text-xs font-bold">
        {n}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-semibold text-text text-sm">{title}</div>
        <div className="text-xs text-text-muted mt-0.5 leading-relaxed">
          {body}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Step 6: 納税 (Wakerun 外)
// ============================================================
function StepPayment({
  paymentChosen,
  onPaymentChosenChange,
}: {
  paymentChosen: boolean;
  onPaymentChosenChange: (v: boolean) => void;
}) {
  return (
    <div className="space-y-5">
      <StepHeader
        number={6}
        title="納税する"
        description="所得税を納める方法を選びます。納付期限は原則、申告年の 3 月 15 日までです。"
        external
      />

      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Landmark size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">還付の場合は納税不要</div>
            <div className="text-text-muted mt-1">
              源泉徴収済みの金額が税額を上回っている場合、この手続きは不要です。e-Tax で指定した振込先口座に還付金が後日入金されます。
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="font-semibold text-text text-sm mt-4">納付方法</div>
      <div className="space-y-3">
        <PaymentMethod
          icon={<CreditCard size={18} />}
          title="振替納税（口座引き落とし）"
          description="事前に振替依頼書を提出すれば、申告の期限よりも約 1 ヶ月遅い 4 月下旬に自動で引き落とし。多くの人にとって一番ラク。"
          recommended
        />
        <PaymentMethod
          icon={<Send size={18} />}
          title="ダイレクト納付 (e-Tax)"
          description="e-Tax から直接、預貯金口座から納付。事前に税務署への届出が必要です。"
        />
        <PaymentMethod
          icon={<CreditCard size={18} />}
          title="クレジットカード納付"
          description="国税クレジットカードお支払サイトから納付。決済手数料が別途かかります。"
          link={{
            label: "国税クレジットカード支払サイト",
            href: "https://kokuzei.noufu.jp/",
          }}
        />
        <PaymentMethod
          icon={<CreditCard size={18} />}
          title="コンビニ QR コード納付"
          description="30 万円以下なら国税庁サイトから QR コードを発行し、コンビニで支払えます。"
        />
        <PaymentMethod
          icon={<Landmark size={18} />}
          title="税務署・金融機関の窓口"
          description="納付書を持って税務署・銀行・郵便局の窓口で現金納付。手数料なし。"
        />
      </div>

      <Card>
        <CardBody>
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={paymentChosen}
              onChange={(e) => onPaymentChosenChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-primary"
            />
            <div className="flex-1">
              <div className="font-semibold text-text text-sm">
                納付方法を決めた / 還付なので不要
              </div>
              <div className="text-xs text-text-muted mt-0.5">
                期限内に納められる方法を選んだらチェックしてください。
              </div>
            </div>
          </label>
        </CardBody>
      </Card>
    </div>
  );
}

function PaymentMethod({
  icon,
  title,
  description,
  recommended,
  link,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  recommended?: boolean;
  link?: { label: string; href: string };
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 flex items-start gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="font-semibold text-text text-sm">{title}</div>
          {recommended && (
            <span className="rounded bg-primary text-white text-[10px] px-1.5 py-0.5 font-bold">
              おすすめ
            </span>
          )}
        </div>
        <div className="text-xs text-text-muted mt-1">{description}</div>
        {link && (
          <button
            type="button"
            onClick={() => openExternal(link.href)}
            className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline"
          >
            {link.label}
            <ExternalLink size={10} />
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================
// Step 7: 完了
// ============================================================
function StepComplete({
  submitted,
  paymentChosen,
  kept7Years,
  onKept7YearsChange,
  onFinish,
}: {
  submitted: boolean;
  paymentChosen: boolean;
  kept7Years: boolean;
  onKept7YearsChange: (v: boolean) => void;
  onFinish: () => void;
}) {
  const allDone = submitted && paymentChosen && kept7Years;

  return (
    <div className="space-y-5">
      <StepHeader
        number={7}
        title="完了チェック"
        description="最終確認です。すべてチェックがついたら確定申告は完了です。"
      />

      <Card>
        <CardBody className="space-y-4">
          <FinalCheckItem
            checked={submitted}
            label="e-Tax で送信済み（受信通知を確認）"
            description="前のステップでチェック済み"
            readonly
          />
          <FinalCheckItem
            checked={paymentChosen}
            label="納付方法を決めた / 還付なので不要"
            description="前のステップでチェック済み"
            readonly
          />
          <FinalCheckItem
            checked={kept7Years}
            onChange={onKept7YearsChange}
            label="帳簿と領収書を保管する場所を決めた"
            description="青色申告は 7 年、白色申告は 5 年の保管義務があります。Wakerun のバックアップも定期的に取りましょう。"
          />
        </CardBody>
      </Card>

      {allDone ? (
        <div className="rounded-lg border-2 border-positive bg-positive-soft p-6 text-center">
          <div className="flex justify-center mb-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-positive text-white">
              <CheckCircle2 size={28} />
            </div>
          </div>
          <div className="text-xl font-bold text-text">
            お疲れさまでした！
          </div>
          <div className="text-sm text-text-muted mt-2">
            今年分の確定申告は完了です。また来年、Wakerun でお会いしましょう。
          </div>
          <Button className="mt-4" onClick={onFinish}>
            ホームに戻る
          </Button>
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-bg p-4 text-sm text-text-muted text-center">
          すべての項目にチェックが付くと完了です。
        </div>
      )}
    </div>
  );
}

function FinalCheckItem({
  checked,
  onChange,
  label,
  description,
  readonly,
}: {
  checked: boolean;
  onChange?: (v: boolean) => void;
  label: string;
  description: string;
  readonly?: boolean;
}) {
  return (
    <label
      className={cn(
        "flex items-start gap-3",
        readonly ? "cursor-default" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
        disabled={readonly}
        className="mt-0.5 h-4 w-4 accent-primary"
      />
      <div className="flex-1">
        <div
          className={cn(
            "font-semibold text-sm",
            checked ? "text-text" : "text-text",
          )}
        >
          {label}
        </div>
        <div className="text-xs text-text-muted mt-0.5">{description}</div>
      </div>
    </label>
  );
}

// ============================================================
// Shared Step Header
// ============================================================
function StepHeader({
  number,
  title,
  description,
  external,
}: {
  number: number;
  title: string;
  description: string;
  external?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-bold text-primary">
          ステップ {number} / {STEPS.length}
        </span>
        {external && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary text-white text-[10px] px-2 py-0.5 font-bold">
            <ExternalLink size={10} />
            Wakerun 外で実施
          </span>
        )}
      </div>
      <h2 className="text-xl font-bold text-text">{title}</h2>
      <p className="text-sm text-text-muted mt-1">{description}</p>
    </div>
  );
}
