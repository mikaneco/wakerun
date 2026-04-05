import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Code,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Rocket,
  Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Icon } from "@/lib/icon";
import { buildSubmissionBundle, buildTaxReturnData } from "@/lib/tax";
import { saveHtmlAsPdf, saveMultiSectionPdf } from "@/lib/pdf";
import { generateEtaxCsv, generateEtaxXml } from "@/lib/etax";
import { downloadBlob } from "@/lib/export";
import { toast } from "@/stores/toastStore";
import { useSessionStore } from "@/stores/sessionStore";
import type { SubmissionBundle, TaxReturnData } from "@/lib/tax";
import { DeductionInput } from "./DeductionInput";
import { PrintableTaxReturn } from "./PrintableTaxReturn";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

export function TaxReturnPage() {
  const settings = useSessionStore((s) => s.settings);
  const [year, setYear] = useState(
    settings?.fiscal_year ?? new Date().getFullYear(),
  );
  const [data, setData] = useState<TaxReturnData | null>(null);
  const [bundle, setBundle] = useState<SubmissionBundle | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const printableRef = useRef<HTMLDivElement>(null);

  function handleError(e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    setExportError(msg);
    toast("書き出しに失敗しました", { tone: "error", description: msg });
  }

  async function handleExportPdf() {
    if (!reportRef.current || !settings) return;
    setExporting(true);
    setExportError(null);
    try {
      await saveHtmlAsPdf(reportRef.current, {
        filename: `wakerun-tax-return-${year}.pdf`,
      });
      toast("PDF をダウンロードしました", {
        tone: "success",
        description: `wakerun-tax-return-${year}.pdf`,
      });
    } catch (e) {
      handleError(e);
    }
    setExporting(false);
  }

  async function handleExportEtaxXml() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const freshBundle = await buildSubmissionBundle(
        year,
        settings.tax_filing_type,
      );
      const xml = generateEtaxXml(settings, freshBundle);
      const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
      downloadBlob(blob, `wakerun-shinkokusho-${year}.xml`);
      toast("XML をダウンロードしました", {
        tone: "success",
        description: `wakerun-shinkokusho-${year}.xml`,
      });
    } catch (e) {
      handleError(e);
    }
    setExporting(false);
  }

  async function handleExportEtaxCsv() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const freshBundle = await buildSubmissionBundle(
        year,
        settings.tax_filing_type,
      );
      const csv = generateEtaxCsv(settings, freshBundle);
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      downloadBlob(blob, `wakerun-shinkokusho-${year}.csv`);
      toast("CSV をダウンロードしました", {
        tone: "success",
        description: `wakerun-shinkokusho-${year}.csv`,
      });
    } catch (e) {
      handleError(e);
    }
    setExporting(false);
  }

  async function handleExportSubmissionBundle() {
    if (!settings) return;
    setExporting(true);
    setExportError(null);
    try {
      const freshBundle = await buildSubmissionBundle(
        year,
        settings.tax_filing_type,
      );
      setBundle(freshBundle);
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
      toast("提出書類一式をダウンロードしました", {
        tone: "success",
        description: `wakerun-submission-${year}.pdf`,
      });
    } catch (e) {
      handleError(e);
    }
    setExporting(false);
  }

  useEffect(() => {
    if (!settings) return;
    buildTaxReturnData(year, settings.tax_filing_type).then(setData);
  }, [year, settings, refreshKey]);

  if (!settings) return null;

  return (
    <div className="max-w-5xl space-y-6 print:max-w-none print:space-y-4">
      <div className="flex items-start justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-text">確定申告</h1>
          <p className="text-sm text-text-muted mt-1">
            {year} 年分の確定申告に必要な数字を自動で計算します。内容を確認し、必要に応じて印刷してください。
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setYear((y) => y - 1)}
          >
            <ChevronLeft size={16} />
          </Button>
          <div className="text-base font-bold text-text tabular">{year}年分</div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setYear((y) => y + 1)}
            disabled={year >= new Date().getFullYear()}
          >
            <ChevronRight size={16} />
          </Button>
        </div>
      </div>

      <Link
        to="/tax-return/wizard"
        className="group block rounded-xl border-2 border-primary bg-gradient-to-br from-primary-soft to-white p-5 print:hidden hover:shadow-cardHover transition-shadow"
      >
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white shrink-0 group-hover:scale-105 transition-transform">
            <Rocket size={22} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-text text-base">
              新たに確定申告する
            </div>
            <div className="text-xs text-text-muted mt-0.5">
              準備 → 控除入力 → 数値確認 → 書類ダウンロード → e-Tax で電子申告
              → 納税 → 完了、の 7 ステップで案内します。Wakerun 外の手順も含みます。
            </div>
          </div>
          <ChevronRight
            size={20}
            className="text-primary shrink-0 group-hover:translate-x-1 transition-transform"
          />
        </div>
      </Link>

      <div className="rounded-lg border border-primary/30 bg-primary-soft p-4 flex items-start gap-3 print:hidden">
        <AlertTriangle size={18} className="text-primary shrink-0 mt-0.5" />
        <div className="text-sm text-text">
          <div className="font-semibold">これは参考値です</div>
          <div className="text-text-muted mt-1">
            ここに表示される金額はWakerunが集計した概算です。実際の申告前には、税理士や国税庁の公式資料で必ず確認してください。
          </div>
        </div>
      </div>

      {/* 控除入力 */}
      <div className="print:hidden">
        <DeductionInput
          year={year}
          key={`ded-${year}`}
        />
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" onClick={() => setRefreshKey((k) => k + 1)}>
            <Calculator size={16} />
            再計算する
          </Button>
        </div>
      </div>

      {data && (
        <div ref={reportRef} className="space-y-6 bg-bg p-1">
          <TaxReturnContent data={data} />
        </div>
      )}


      {data && (
        <Card className="print:hidden">
          <CardBody className="space-y-3">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
                <Code size={18} />
              </div>
              <div className="flex-1">
                <div className="font-semibold text-text">
                  確定申告書 第一表・第二表 のデータを書き出す（e-Tax 向け）
                </div>
                <div className="text-xs text-text-muted mt-1">
                  所得税及び復興特別所得税の確定申告書データを、機械可読な XML または CSV として書き出します。国税庁
                  e-Tax ソフトや「確定申告書等作成コーナー」に手入力する際の参照データとしてお使いください。
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportEtaxXml}
                disabled={exporting}
                className="flex items-start gap-3 rounded-lg border border-border bg-surface p-3 text-left hover:border-primary hover:shadow-card transition-all disabled:opacity-50"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
                  <Code size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-text text-sm">
                    XML で書き出す
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    申告書 第一表・第二表の全項目を、セクション別に構造化した
                    XML ファイル
                  </div>
                </div>
                <Download size={16} className="shrink-0 text-text-muted" />
              </button>

              <button
                type="button"
                onClick={handleExportEtaxCsv}
                disabled={exporting}
                className="flex items-start gap-3 rounded-lg border border-border bg-surface p-3 text-left hover:border-primary hover:shadow-card transition-all disabled:opacity-50"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-positive-soft text-positive shrink-0">
                  <FileSpreadsheet size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-text text-sm">
                    CSV で書き出す
                  </div>
                  <div className="text-xs text-text-muted mt-0.5">
                    セクション / 通し番号 / 項目名 / 値 の 4 列。Excel や
                    作成コーナー照合用
                  </div>
                </div>
                <Download size={16} className="shrink-0 text-text-muted" />
              </button>
            </div>

            <div className="rounded-lg bg-bg border border-border p-3 text-xs text-text-muted leading-relaxed">
              <div className="font-semibold text-text mb-1">
                使い方のヒント
              </div>
              <ol className="list-decimal pl-5 space-y-0.5">
                <li>
                  国税庁の「確定申告書等作成コーナー」を開き、所得税の申告書作成を選択
                </li>
                <li>
                  書き出した XML / CSV を見ながら、該当する欄（通し番号 1, 13,
                  30 など）に数字を入力
                </li>
                <li>
                  マイナンバーカード or ID / パスワード方式で e-Tax 送信、または書面で印刷提出
                </li>
              </ol>
              <div className="mt-2 text-text-muted">
                ※
                この XML はWakerun独自のスキーマで、国税庁 e-Tax の組込帳票フォーマットそのものではありません。自動アップロードではなく「参考データ」としてご利用ください。
              </div>
            </div>
          </CardBody>
        </Card>
      )}

      {data && (
        <div className="flex flex-col items-end gap-3 print:hidden">
          {exportError && (
            <span className="text-xs text-negative">{exportError}</span>
          )}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              onClick={handleExportPdf}
              disabled={exporting}
            >
              <Download size={16} />
              画面の内容を PDF で保存
            </Button>
            <Button onClick={handleExportSubmissionBundle} disabled={exporting}>
              <FileArchive size={16} />
              {exporting ? "作成中..." : "提出書類一式を PDF で保存（参考資料）"}
            </Button>
          </div>
          <div className="text-xs text-text-muted max-w-md text-right">
            「提出書類一式」は、損益計算書 / 月別集計 / 減価償却 / 貸借対照表 /
            所得税計算をまとめた複数ページ PDF を作成します（国税庁様式の近似版）。
          </div>
        </div>
      )}

      {settings && bundle && (
        <PrintableTaxReturn
          ref={printableRef}
          settings={settings}
          bundle={bundle}
        />
      )}
    </div>
  );
}

function TaxReturnContent({ data }: { data: TaxReturnData }) {
  const isBlue = data.filingType !== "white";
  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <div className="flex items-center gap-2 mb-4">
            <Receipt size={18} className="text-primary" />
            <div className="font-bold text-text">
              {isBlue ? "青色申告決算書（損益計算書）" : "収支内訳書"}
            </div>
          </div>

          <div className="space-y-1 text-sm">
            <SectionHeader title="収入の部" />
            {data.incomeSubtotals.map((row) => (
              <SubtotalRow key={row.code} row={row} positive />
            ))}
            <TotalRow label="収入合計" value={data.totalIncome} positive />

            <SectionHeader title="経費の部" className="mt-4" />
            {data.expenseSubtotals.map((row) => (
              <SubtotalRow key={row.code} row={row} />
            ))}
            {data.depreciation > 0 && (
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <div className="flex items-center gap-2 text-text">
                  <FileText size={14} className="text-text-muted" />
                  減価償却費
                </div>
                <div className="tabular text-negative">{yen(data.depreciation)}</div>
              </div>
            )}
            <TotalRow
              label="経費合計"
              value={data.totalExpense + data.depreciation}
            />

            <div className="mt-4 rounded-lg bg-primary-soft p-4 flex items-center justify-between">
              <div className="font-bold text-text">
                所得金額（{isBlue ? "青色申告特別控除前" : "差引金額"}）
              </div>
              <div className="text-2xl font-bold tabular text-primary">
                {yen(data.grossProfit)}
              </div>
            </div>

            {isBlue && data.blueDeduction > 0 && (
              <div className="flex items-center justify-between py-2 text-text">
                <span>青色申告特別控除</span>
                <span className="tabular text-primary">
                  − {yen(data.blueDeduction)}
                </span>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="flex items-center gap-2 mb-4">
            <Calculator size={18} className="text-primary" />
            <div className="font-bold text-text">所得税の計算（参考値）</div>
          </div>

          <dl className="space-y-1 text-sm">
            <KV
              label="事業所得（青色申告特別控除後）"
              value={yen(Math.max(0, data.grossProfit - data.blueDeduction))}
            />
            <KV label="基礎控除" value={`− ${yen(data.basicDeduction)}`} muted />
            {data.socialInsurance > 0 && (
              <KV
                label="社会保険料控除"
                value={`− ${yen(data.socialInsurance)}`}
                muted
              />
            )}
            {data.lifeInsurance > 0 && (
              <KV
                label="生命保険料控除"
                value={`− ${yen(data.lifeInsurance)}`}
                muted
              />
            )}
            {data.earthquakeInsurance > 0 && (
              <KV
                label="地震保険料控除"
                value={`− ${yen(data.earthquakeInsurance)}`}
                muted
              />
            )}
            {data.ideco > 0 && (
              <KV label="iDeCo" value={`− ${yen(data.ideco)}`} muted />
            )}
            {data.smallBizMutual > 0 && (
              <KV
                label="小規模企業共済"
                value={`− ${yen(data.smallBizMutual)}`}
                muted
              />
            )}
            {data.medical > 0 && (
              <KV label="医療費控除" value={`− ${yen(data.medical)}`} muted />
            )}
            {data.donation > 0 && (
              <KV label="寄付金控除" value={`− ${yen(data.donation)}`} muted />
            )}
            {data.spouse > 0 && (
              <KV label="配偶者控除" value={`− ${yen(data.spouse)}`} muted />
            )}
            {data.dependent > 0 && (
              <KV label="扶養控除" value={`− ${yen(data.dependent)}`} muted />
            )}
            <div className="border-t border-border my-2" />
            <KV
              label="課税される所得金額"
              value={yen(data.taxableIncome)}
              bold
            />
            <div className="mt-3 rounded-lg bg-primary-soft p-4 flex items-center justify-between">
              <div className="font-bold text-text">所得税額（概算）</div>
              <div className="text-2xl font-bold tabular text-primary">
                {yen(data.incomeTax)}
              </div>
            </div>
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="font-bold text-text mb-4">月別 売上・仕入れ（経費）</div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-text-muted border-b border-border">
                <th className="text-left py-2 font-medium">月</th>
                <th className="text-right py-2 font-medium">売上</th>
                <th className="text-right py-2 font-medium">経費</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {data.monthlySalesRows.map((r) => (
                <tr key={r.month}>
                  <td className="py-2 text-text">{r.month}月</td>
                  <td className="py-2 text-right tabular text-positive">
                    {r.sales > 0 ? yen(r.sales) : "—"}
                  </td>
                  <td className="py-2 text-right tabular text-negative">
                    {r.purchases > 0 ? yen(r.purchases) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </div>
  );
}

function SectionHeader({
  title,
  className = "",
}: {
  title: string;
  className?: string;
}) {
  return (
    <div
      className={`text-xs font-semibold text-text-muted uppercase tracking-wide mb-1 ${className}`}
    >
      {title}
    </div>
  );
}

function SubtotalRow({
  row,
  positive,
}: {
  row: import("@/lib/tax").CategorySubtotal;
  positive?: boolean;
}) {
  const hasAllocation = row.allocation_percent < 100;
  return (
    <div className="flex items-center gap-2 py-1.5 border-b border-border/50">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-surface border border-border text-primary shrink-0 print:hidden">
        <Icon name={row.icon} size={14} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-text truncate">{row.friendly_name}</div>
        {hasAllocation && (
          <div className="text-xs text-text-muted">
            事業使用率 {row.allocation_percent}% ({yen(row.raw_total)})
          </div>
        )}
      </div>
      <div
        className={`tabular font-medium shrink-0 ${
          positive ? "text-positive" : "text-negative"
        }`}
      >
        {yen(row.deductible)}
      </div>
    </div>
  );
}

function TotalRow({
  label,
  value,
  positive,
}: {
  label: string;
  value: number;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2 font-bold">
      <div className="text-text">{label}</div>
      <div
        className={`tabular ${positive ? "text-positive" : "text-negative"}`}
      >
        {yen(value)}
      </div>
    </div>
  );
}

function KV({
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
    <div className="flex items-center justify-between py-1">
      <dt className={muted ? "text-text-muted" : "text-text"}>{label}</dt>
      <dd
        className={`tabular ${bold ? "font-bold text-text" : muted ? "text-text-muted" : "text-text"}`}
      >
        {value}
      </dd>
    </div>
  );
}
