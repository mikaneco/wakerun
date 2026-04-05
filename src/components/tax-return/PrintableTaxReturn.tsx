import { forwardRef, type CSSProperties, type ReactNode } from "react";
import type { Settings } from "@/types";
import type { SubmissionBundle } from "@/lib/tax";

/**
 * 確定申告 提出書類の印刷用レンダラ。
 * 国税庁様式（令和 7 年分）に寄せたレイアウトで表示する。
 *
 * - 各セクションは `data-tax-section` 属性付きの div でラップされる
 * - TaxReturnPage 側が querySelectorAll で取得し、
 *   各セクションを A4 の 1 ページとして PDF 化する
 * - オフスクリーン配置で画面には表示されない
 *
 * ⚠️ 本資料は国税庁の公式様式そのものではなく、Wakerunが近似した参考資料です。
 *    正式な提出前には必ず国税庁の公式フォームとの整合を確認してください。
 */

interface Props {
  settings: Settings;
  bundle: SubmissionBundle;
}

const PAGE_WIDTH_PX = 794; // A4 @ 96dpi
const REIWA_BASE_YEAR = 2018; // 令和元年 = 2019 なので - 2018

function toReiwaYear(year: number): number {
  return year - REIWA_BASE_YEAR;
}

function formatJaDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-");
  return `${y}.${Number(m)}.${Number(d)}`;
}

export const PrintableTaxReturn = forwardRef<HTMLDivElement, Props>(
  function PrintableTaxReturn({ settings, bundle }, ref) {
    const { data } = bundle;
    const isBlue = data.filingType !== "white";

    return (
      <div
        ref={ref}
        style={{
          position: "absolute",
          left: "-99999px",
          top: 0,
          width: `${PAGE_WIDTH_PX}px`,
          background: "#ffffff",
          color: "#000000",
          fontSize: "11px",
          lineHeight: 1.35,
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif',
        }}
      >
        <CoverSection settings={settings} bundle={bundle} />

        {isBlue ? (
          <>
            <BluePLPage bundle={bundle} settings={settings} />
            <MonthlyPage bundle={bundle} settings={settings} />
            <DepreciationPage bundle={bundle} settings={settings} />
            <BalanceSheetPage bundle={bundle} settings={settings} />
          </>
        ) : (
          <WhiteStatementPage bundle={bundle} settings={settings} />
        )}

        <IncomeTaxReturnPage bundle={bundle} settings={settings} />
      </div>
    );
  },
);

// ============================================================
// 共通パーツ
// ============================================================

/**
 * 数値を右詰めで 1 桁ずつマス目に並べる NTA 様式のセル群。
 *
 * html2canvas は CSS の flex / table-cell alignItems center にベースライン計算バグがあり、
 * テキストが枠内に収まらずはみ出してしまう。SVG なら座標指定で文字を置くため、
 * レイアウトエンジンの影響を受けず常に中央に揃えられる。
 */
function DigitGrid({
  value,
  digits = 10,
  cellWidth = 18,
  cellHeight = 22,
  showYenMark = false,
}: {
  value: number | null;
  digits?: number;
  cellWidth?: number;
  cellHeight?: number;
  showYenMark?: boolean;
}) {
  const str = value === null || value === 0 ? "" : Math.abs(value).toString();
  const chars = str.padStart(digits, " ").split("");
  const negative = value !== null && value < 0;

  // レイアウト
  const markerYenW = showYenMark ? 12 : 0;
  const markerNegW = negative ? 10 : 0;
  const leftMarkerOffset = markerYenW + markerNegW;
  const gridW = chars.length * cellWidth;
  const yenSuffixW = 14;
  const totalW = leftMarkerOffset + gridW + yenSuffixW;
  const totalH = cellHeight;

  // 数字の縦中央 y 座標
  const cy = totalH / 2;

  return (
    <svg
      width={totalW}
      height={totalH}
      viewBox={`0 0 ${totalW} ${totalH}`}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
      }}
    >
      {/* ¥ マーカー */}
      {showYenMark && (
        <text
          x={0}
          y={cy}
          fontSize="10"
          fontWeight="700"
          fill="#000000"
          textAnchor="start"
          dominantBaseline="central"
        >
          ¥
        </text>
      )}
      {/* △ マーカー（負の数） */}
      {negative && (
        <text
          x={markerYenW}
          y={cy}
          fontSize="10"
          fontWeight="700"
          fill="#000000"
          textAnchor="start"
          dominantBaseline="central"
        >
          △
        </text>
      )}

      {/* 数字マスの外枠 */}
      <rect
        x={leftMarkerOffset + 0.5}
        y={0.5}
        width={gridW - 1}
        height={totalH - 1}
        fill="#ffffff"
        stroke="#000000"
        strokeWidth={1}
      />

      {/* マスの仕切り線 */}
      {chars.slice(1).map((_, i) => {
        const x = leftMarkerOffset + (i + 1) * cellWidth;
        return (
          <line
            key={`div-${i}`}
            x1={x}
            y1={0}
            x2={x}
            y2={totalH}
            stroke="#000000"
            strokeWidth={1}
          />
        );
      })}

      {/* 数字本体 */}
      {chars.map((ch, i) => {
        if (ch === " ") return null;
        const x = leftMarkerOffset + i * cellWidth + cellWidth / 2;
        return (
          <text
            key={`ch-${i}`}
            x={x}
            y={cy}
            fontSize="13"
            fontFamily="ui-monospace, Menlo, Consolas, monospace"
            fill="#000000"
            textAnchor="middle"
            dominantBaseline="central"
          >
            {ch}
          </text>
        );
      })}

      {/* 円 */}
      <text
        x={leftMarkerOffset + gridW + 3}
        y={cy}
        fontSize="10"
        fill="#000000"
        textAnchor="start"
        dominantBaseline="central"
      >
        円
      </text>
    </svg>
  );
}

/** 通し番号（丸カッコ内の番号）— SVG で描画 */
function No({ n }: { n: number | string }) {
  const text = String(n);
  // 文字数に応じて幅を調整（全角は 12、半角は 7 程度）
  const hasWide = /[^\x00-\x7f]/.test(text);
  const charW = hasWide ? 12 : 7;
  const minW = 24;
  const w = Math.max(minW, text.length * charW + 8);
  const h = 16;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        marginRight: "4px",
      }}
    >
      <rect
        x={0.5}
        y={0.5}
        width={w - 1}
        height={h - 1}
        fill="#f0f0f0"
        stroke="#000000"
        strokeWidth={1}
      />
      <text
        x={w / 2}
        y={h / 2}
        fontSize="10"
        fill="#000000"
        textAnchor="middle"
        dominantBaseline="central"
      >
        {text}
      </text>
    </svg>
  );
}

/**
 * 1 ページのセクション。NTA 用紙の縦 297mm ≒ 1123px を意識。
 */
function Page({
  title,
  subtitle,
  year,
  children,
}: {
  title: string;
  subtitle?: string;
  year: number;
  children: ReactNode;
}) {
  return (
    <div
      data-tax-section
      style={{
        width: `${PAGE_WIDTH_PX}px`,
        minHeight: "1050px",
        padding: "24px 28px 32px 28px",
        background: "#ffffff",
        borderBottom: "1px dashed #888888",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "2px solid #000000",
          paddingBottom: "6px",
          marginBottom: "12px",
        }}
      >
        <div>
          <div style={{ fontSize: "10px", color: "#000" }}>
            令和 {toReiwaYear(year)} 年分
          </div>
          <div style={{ fontSize: "17px", fontWeight: 700, color: "#000" }}>
            {title}
          </div>
          {subtitle && (
            <div style={{ fontSize: "10px", color: "#555" }}>{subtitle}</div>
          )}
        </div>
        <div
          style={{
            fontSize: "9px",
            color: "#888",
            textAlign: "right",
            lineHeight: 1.3,
          }}
        >
          Wakerun 自動集計
          <br />
          参考資料 / 提出前に要確認
        </div>
      </div>
      {children}
    </div>
  );
}

// ============================================================
// FormGrid: html2canvas で確実に縦中央揃えされる CSS Grid ベースのテーブル代替
// ============================================================

type CellAlign = "left" | "center" | "right";

interface GridColumn {
  label: ReactNode;
  align?: CellAlign;
  width?: string; // CSS grid track (例: "60px", "1fr", "2fr")
  fontSize?: number;
}

interface GridRow {
  cells: ReactNode[];
  /** 行の背景色 */
  background?: string;
  /** 太字 */
  bold?: boolean;
}

function FormGrid({
  columns,
  rows,
  cellHeight = 28,
  headerBackground = "#000000",
  headerColor = "#ffffff",
}: {
  columns: GridColumn[];
  rows: GridRow[];
  cellHeight?: number;
  headerBackground?: string;
  headerColor?: string;
}) {
  // 列の flex 比率を計算
  const totalFlex = columns.reduce((sum, c) => {
    if (c.width && c.width.endsWith("fr")) return sum + parseFloat(c.width);
    if (c.width && c.width.endsWith("px")) return sum;
    return sum + 1;
  }, 0);

  const columnWidth = (c: GridColumn): string => {
    if (c.width && c.width.endsWith("px")) return c.width;
    if (c.width && c.width.endsWith("fr")) {
      const fr = parseFloat(c.width);
      return `${(fr / totalFlex) * 100}%`;
    }
    return `${(1 / totalFlex) * 100}%`;
  };

  const cellContentStyle = (
    col: GridColumn,
    extra: CSSProperties = {},
  ): CSSProperties => {
    const fontSize = col.fontSize ?? 10;
    // 行高から文字サイズを引いた半分を padding に割り当てる（fontSize * 1.2 を実質的な行ボックスとみなす）
    const textHeight = fontSize * 1.2;
    const paddingY = Math.max(2, Math.floor((cellHeight - textHeight) / 2));
    return {
      paddingTop: `${paddingY}px`,
      paddingBottom: `${paddingY}px`,
      paddingLeft: "8px",
      paddingRight: "8px",
      fontSize: `${fontSize}px`,
      lineHeight: 1,
      boxSizing: "border-box",
      height: `${cellHeight}px`,
      textAlign: (col.align ?? "left") as CellAlign,
      overflow: "hidden",
      whiteSpace: "nowrap",
      textOverflow: "ellipsis",
      ...extra,
    };
  };

  // DigitGrid など高さのあるブロックを含む場合は、垂直方向 pad を小さくして
  // ブロック自体を中央に寄せる。ここは行単位では判定できないので、
  // 全てのセルを padding-based で計算しつつ、中身が画像/SVG ブロックでも収まる前提で設計。

  return (
    <div
      style={{
        width: "100%",
        border: "2px solid #000",
        background: "#ffffff",
        boxSizing: "border-box",
      }}
    >
      {/* ヘッダ行 */}
      <div
        style={{
          display: "flex",
          background: headerBackground,
          color: headerColor,
        }}
      >
        {columns.map((c, ci) => (
          <div
            key={ci}
            style={{
              ...cellContentStyle(c, {
                fontWeight: 600,
                color: headerColor,
              }),
              width: columnWidth(c),
              borderRight:
                ci === columns.length - 1 ? "none" : "1px solid #333",
            }}
          >
            {c.label}
          </div>
        ))}
      </div>

      {/* データ行 */}
      {rows.map((row, ri) => (
        <div
          key={ri}
          style={{
            display: "flex",
            background: row.background ?? "#ffffff",
            borderTop: "1px solid #000",
          }}
        >
          {row.cells.map((cell, ci) => {
            const col = columns[ci];
            return (
              <div
                key={ci}
                style={{
                  ...cellContentStyle(col, {
                    fontWeight: row.bold ? 700 : 400,
                    color: "#000",
                  }),
                  width: columnWidth(col),
                  borderRight:
                    ci === columns.length - 1 ? "none" : "1px solid #000",
                }}
              >
                {cell}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** 氏名等ヘッダ */
function FilerHeader({
  settings,
  year,
}: {
  settings: Settings;
  year: number;
}) {
  // 郵便番号を 3-4 形式に整形
  const postalDigits = (settings.postal_code ?? "").replace(/\D/g, "");
  const postal =
    postalDigits.length === 7
      ? `〒${postalDigits.slice(0, 3)}-${postalDigits.slice(3)}`
      : postalDigits
        ? `〒${postalDigits}`
        : "";
  const addressValue = [postal, settings.address].filter(Boolean).join(" ");

  const pairs: Array<{ label: string; value: string; fullWidth?: boolean }> = [
    { label: "住所", value: addressValue || "—", fullWidth: true },
    { label: "氏名", value: settings.user_name || "—" },
    { label: "職業", value: settings.business_type || "—" },
    {
      label: "会計年度",
      value: `令和 ${toReiwaYear(year)} 年 1 月 1 日 〜 12 月 31 日`,
      fullWidth: true,
    },
  ];

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        border: "1px solid #000",
        borderRight: "none",
        borderBottom: "none",
        marginBottom: "10px",
      }}
    >
      {pairs.map((p, i) => (
        <div
          key={i}
          style={{
            display: "flex",
            borderRight: "1px solid #000",
            borderBottom: "1px solid #000",
            minHeight: "30px",
            gridColumn: p.fullWidth ? "1 / -1" : "auto",
          }}
        >
          <div
            style={{
              width: "72px",
              background: "#f0f0f0",
              borderRight: "1px solid #000",
              padding: "6px 10px",
              fontSize: "10px",
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
            }}
          >
            {p.label}
          </div>
          <div
            style={{
              flex: 1,
              padding: "6px 10px",
              fontSize: "11px",
              display: "flex",
              alignItems: "center",
              minWidth: 0,
            }}
          >
            {p.value}
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// 表紙
// ============================================================
function CoverSection({
  settings,
  bundle,
}: {
  settings: Settings;
  bundle: SubmissionBundle;
}) {
  const { data } = bundle;
  const isBlue = data.filingType !== "white";
  const now = new Date();

  return (
    <Page
      title="確定申告 提出書類 一式"
      subtitle={
        isBlue
          ? "青色申告決算書（一般用）+ 所得税及び復興特別所得税の確定申告書"
          : "収支内訳書 + 所得税及び復興特別所得税の確定申告書"
      }
      year={data.year}
    >
      <FilerHeader settings={settings} year={data.year} />

      <div
        style={{
          border: "1px solid #000",
          padding: "14px 16px",
          marginTop: "20px",
        }}
      >
        <div style={{ fontWeight: 700, fontSize: "12px", marginBottom: "8px" }}>
          この資料に含まれる書類
        </div>
        <ol
          style={{
            paddingLeft: "24px",
            margin: 0,
            fontSize: "11px",
            lineHeight: 1.8,
          }}
        >
          {isBlue ? (
            <>
              <li>青色申告決算書（一般用）第 1 ページ ─ 損益計算書</li>
              <li>
                青色申告決算書（一般用）第 2 ページ ─ 月別売上（収入）金額及び仕入金額
              </li>
              <li>青色申告決算書（一般用）第 3 ページ ─ 減価償却費の計算</li>
              <li>青色申告決算書（一般用）第 4 ページ ─ 貸借対照表</li>
            </>
          ) : (
            <li>収支内訳書（一般用）</li>
          )}
          <li>所得税及び復興特別所得税の確定申告書 第一表（概算）</li>
        </ol>
      </div>

      <div
        style={{
          marginTop: "18px",
          border: "1px solid #000",
          borderLeft: "6px solid #000",
          padding: "12px 14px",
          fontSize: "10px",
          lineHeight: 1.7,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: "11px", marginBottom: "4px" }}>
          【重要】ご利用にあたって
        </div>
        <div>
          本書類は会計ソフト「Wakerun」が帳簿データから自動集計した
          <strong>参考資料</strong>
          です。国税庁が公開している公式様式そのものではなく、様式に近づけて表現した出力です。実際に税務署へ提出される際は、国税庁
          e-Tax または公式様式と金額・欄番号の整合を必ずご確認ください。
          本資料の数値に起因する申告漏れ・過少申告等について、Wakerunの作者は一切の責任を負いません。
        </div>
      </div>

      <div
        style={{
          marginTop: "20px",
          fontSize: "10px",
          color: "#555",
          textAlign: "right",
        }}
      >
        作成日: {now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()}{" "}
        日
      </div>
    </Page>
  );
}

// ============================================================
// 青色申告決算書 第1ページ 損益計算書
// ============================================================
function BluePLPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const { data } = bundle;

  // カテゴリを NTA の科目順で分類するためのマッピング
  const byCode = new Map(
    data.expenseSubtotals.map((r) => [r.code, r.deductible]),
  );
  const get = (code: string) => byCode.get(code) ?? 0;

  // 収入
  const sales = data.incomeSubtotals.reduce((s, r) => s + r.raw_total, 0);
  const otherIncome = 0; // 家事消費 / 雑収入（現状非対応）
  const totalIncome = sales + otherIncome;

  // 売上原価（MVP 非対応）
  const openingStock = 0;
  const purchase = 0;
  const closingStock = 0;
  const costOfSales = openingStock + purchase - closingStock;
  const grossProfit = totalIncome - costOfSales;

  // 経費（Wakerunのカテゴリ → NTA 項目）
  const tax_kouka = 0; // 租税公課（トラッキング外）
  const packing = get("postage");
  const utilities = get("utilities");
  const travel = get("travel");
  const comm = get("communication");
  const ad = get("advertising");
  const entertain = get("entertainment");
  const insurance = 0;
  const repair = 0;
  const supplies = get("supplies");
  const depreciation = data.depreciation;
  const welfare = get("welfare");
  const salary = 0;
  const outsource = get("outsourcing");
  const interest = 0;
  const rent = get("rent");
  const badDebt = 0;
  const books = get("books");
  const misc = get("misc");

  // 「その他」欄は残りのカスタムカテゴリなどを合算
  const knownCodes = new Set([
    "postage",
    "utilities",
    "travel",
    "communication",
    "advertising",
    "entertainment",
    "supplies",
    "welfare",
    "outsourcing",
    "rent",
    "books",
    "misc",
  ]);
  const other = data.expenseSubtotals
    .filter((r) => !knownCodes.has(r.code))
    .reduce((s, r) => s + r.deductible, 0);

  const totalExpense =
    tax_kouka +
    packing +
    utilities +
    travel +
    comm +
    ad +
    entertain +
    insurance +
    repair +
    supplies +
    depreciation +
    welfare +
    salary +
    outsource +
    interest +
    rent +
    badDebt +
    books +
    misc +
    other;

  const diff = grossProfit - totalExpense;
  // 各種引当金等は MVP 非対応
  const beforeBlue = diff;
  const blueDed = data.blueDeduction;
  const finalIncome = beforeBlue - blueDed;

  return (
    <Page
      title="青色申告決算書（一般用）"
      subtitle="第 1 ページ ─ 損益計算書"
      year={data.year}
    >
      <FilerHeader settings={settings} year={data.year} />

      <div style={twoColumnLayout}>
        {/* 左カラム: 収入・原価・経費前半 */}
        <div style={columnStyle}>
          <SectionHeader title="収入金額" />
          <PLRow n={1} label="売上（収入）金額（雑収入を含む）" value={sales} />
          <PLRow n={2} label="家事消費" value={otherIncome} muted />
          <PLRow n={3} label="その他の収入" value={0} muted />
          <PLRow n={4} label="計 (①+②+③)" value={totalIncome} total />

          <SectionHeader title="売上原価" />
          <PLRow n={5} label="期首商品（製品）棚卸高" value={0} muted />
          <PLRow n={6} label="仕入金額（製品製造原価）" value={0} muted />
          <PLRow n={7} label="小計 (⑤+⑥)" value={0} muted />
          <PLRow n={8} label="期末商品（製品）棚卸高" value={0} muted />
          <PLRow n={9} label="差引原価 (⑦-⑧)" value={costOfSales} muted />

          <PLRow
            n={10}
            label="差引金額 (④-⑨)"
            value={grossProfit}
            emphasized
          />

          <SectionHeader title="経費" />
          <PLRow n={11} label="租税公課" value={tax_kouka} muted />
          <PLRow n={12} label="荷造運賃" value={packing} />
          <PLRow n={13} label="水道光熱費" value={utilities} />
          <PLRow n={14} label="旅費交通費" value={travel} />
          <PLRow n={15} label="通信費" value={comm} />
          <PLRow n={16} label="広告宣伝費" value={ad} />
          <PLRow n={17} label="接待交際費" value={entertain} />
          <PLRow n={18} label="損害保険料" value={insurance} muted />
          <PLRow n={19} label="修繕費" value={repair} muted />
          <PLRow n={20} label="消耗品費" value={supplies} />
        </div>

        {/* 右カラム: 経費後半・所得金額 */}
        <div style={columnStyle}>
          <SectionHeader title=" " />
          <PLRow n={21} label="減価償却費" value={depreciation} />
          <PLRow n={22} label="福利厚生費" value={welfare} />
          <PLRow n={23} label="給料賃金" value={salary} muted />
          <PLRow n={24} label="外注工賃" value={outsource} />
          <PLRow n={25} label="利子割引料" value={interest} muted />
          <PLRow n={26} label="地代家賃" value={rent} />
          <PLRow n={27} label="貸倒金" value={badDebt} muted />
          <PLRow n={28} label="新聞図書費" value={books} />
          <PLRow n={29} label="雑費" value={misc} />
          <PLRow n={30} label="その他" value={other} />
          <PLRow
            n={31}
            label="経費計 (⑪〜㉚の合計)"
            value={totalExpense}
            total
          />

          <PLRow
            n={32}
            label="差引金額 (⑩-㉛)"
            value={diff}
            emphasized
          />

          <SectionHeader title="各種引当金・準備金等" />
          <PLRow n={33} label="専従者給与" value={0} muted />
          <PLRow n={34} label="貸倒引当金 繰入額" value={0} muted />
          <PLRow n={35} label="その他 引当金・準備金" value={0} muted />
          <PLRow n={36} label="繰戻額等" value={0} muted />

          <PLRow
            n={43}
            label="青色申告特別控除前の所得金額"
            value={beforeBlue}
            emphasized
          />
          <PLRow n={44} label="青色申告特別控除額" value={blueDed} />
          <PLRow
            n={45}
            label="所得金額 (㊸-㊹)"
            value={finalIncome}
            total
            highlight
          />
        </div>
      </div>

      <div style={footnoteStyle}>
        ※ 未入力のマスはWakerunでは現在追跡していない項目です（家事消費、棚卸、専従者給与、引当金等）。必要に応じて別途記入してください。
      </div>
    </Page>
  );
}

function SectionHeader({ title }: { title: string }) {
  // 黒背景帯を SVG で描画し、白文字を座標指定で完全中央に配置
  const w = PAGE_WIDTH_PX - 56; // Page の padding 左右 28+28 を引く
  const h = 22;
  return (
    <div
      style={{
        marginTop: "6px",
        marginBottom: "2px",
        lineHeight: 0,
      }}
    >
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        style={{ display: "block" }}
      >
        <rect x={0} y={0} width={w} height={h} fill="#000000" />
        <text
          x={10}
          y={h / 2}
          fontSize="11"
          fontWeight="700"
          fill="#ffffff"
          textAnchor="start"
          dominantBaseline="central"
        >
          {title || "\u00A0"}
        </text>
      </svg>
    </div>
  );
}

function PLRow({
  n,
  label,
  value,
  muted,
  emphasized,
  total,
  highlight,
}: {
  n: number | string;
  label: string;
  value: number;
  muted?: boolean;
  emphasized?: boolean;
  total?: boolean;
  highlight?: boolean;
}) {
  const bg = highlight
    ? "#fff2cc"
    : emphasized || total
      ? "#f6f6f6"
      : "#ffffff";
  // PLRow はヘッダ・数字が SVG なので高さが決定的。ラベルは pad で中央にする。
  // 行高 28px、DigitGrid 高 18px、No 高 16px。
  // ラベル (10px text) を垂直中央にするため、上下 pad = (28 - 10) / 2 = 9px
  const rowHeight = 28;
  const digitHeight = 18;
  const noHeight = 16;

  return (
    <div
      style={{
        display: "flex",
        alignItems: "stretch",
        borderBottom: "1px solid #000",
        background: bg,
        height: `${rowHeight}px`,
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "34px",
          paddingLeft: "4px",
          paddingTop: `${(rowHeight - noHeight) / 2}px`,
          boxSizing: "border-box",
          lineHeight: 0,
        }}
      >
        <No n={n} />
      </div>
      <div
        style={{
          flex: 1,
          paddingLeft: "4px",
          paddingRight: "4px",
          paddingTop: "9px",
          paddingBottom: "9px",
          fontSize: "10px",
          color: muted ? "#888" : "#000",
          fontWeight: total || highlight ? 700 : 400,
          lineHeight: 1,
          boxSizing: "border-box",
          overflow: "hidden",
          whiteSpace: "nowrap",
          textOverflow: "ellipsis",
        }}
      >
        {label}
      </div>
      <div
        style={{
          width: "180px",
          paddingRight: "4px",
          paddingTop: `${(rowHeight - digitHeight) / 2}px`,
          boxSizing: "border-box",
          textAlign: "right",
          lineHeight: 0,
        }}
      >
        <DigitGrid value={value} digits={9} cellWidth={15} cellHeight={digitHeight} />
      </div>
    </div>
  );
}

// ============================================================
// 青色申告決算書 第2ページ 月別売上等
// ============================================================
function MonthlyPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const rows = bundle.data.monthlySalesRows;
  const totalSales = rows.reduce((s, r) => s + r.sales, 0);
  const totalPurchases = rows.reduce((s, r) => s + r.purchases, 0);

  return (
    <Page
      title="青色申告決算書（一般用）"
      subtitle="第 2 ページ ─ 月別 売上（収入）金額 及び 仕入金額"
      year={bundle.data.year}
    >
      <FilerHeader settings={settings} year={bundle.data.year} />

      <div style={{ marginTop: "8px" }}>
        <FormGrid
          cellHeight={34}
          columns={[
            { label: "月", align: "center", width: "60px", fontSize: 11 },
            { label: "売上（収入）金額", align: "right", fontSize: 11 },
            { label: "仕入（経費）金額", align: "right", fontSize: 11 },
            { label: "差引金額", align: "right", fontSize: 11 },
          ]}
          rows={[
            ...rows.map((r) => ({
              cells: [
                `${r.month} 月`,
                <DigitGrid value={r.sales} digits={10} cellWidth={17} cellHeight={22} />,
                <DigitGrid value={r.purchases} digits={10} cellWidth={17} cellHeight={22} />,
                <DigitGrid value={r.sales - r.purchases} digits={10} cellWidth={17} cellHeight={22} />,
              ],
            })),
            {
              background: "#f0f0f0",
              bold: true,
              cells: [
                "計",
                <DigitGrid value={totalSales} digits={10} cellWidth={17} cellHeight={22} />,
                <DigitGrid value={totalPurchases} digits={10} cellWidth={17} cellHeight={22} />,
                <DigitGrid value={totalSales - totalPurchases} digits={10} cellWidth={17} cellHeight={22} />,
              ],
            },
          ]}
        />
      </div>
    </Page>
  );
}

// ============================================================
// 青色申告決算書 第3ページ 減価償却費の計算
// ============================================================
function DepreciationPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const schedule = bundle.depreciationSchedule;
  const total = schedule.reduce((s, r) => s + r.annual_depreciation, 0);

  return (
    <Page
      title="青色申告決算書（一般用）"
      subtitle="第 3 ページ ─ 減価償却費の計算"
      year={bundle.data.year}
    >
      <FilerHeader settings={settings} year={bundle.data.year} />

      <div style={{ marginTop: "8px" }}>
        {schedule.length === 0 ? (
          <div
            style={{
              border: "2px solid #000",
              padding: "32px",
              textAlign: "center",
              color: "#888",
              fontSize: "11px",
            }}
          >
            登録された固定資産はありません
          </div>
        ) : (
          <FormGrid
            cellHeight={30}
            columns={[
              { label: "減価償却資産の名称", align: "left", width: "1.6fr" },
              { label: "取得年月", align: "center", width: "1fr" },
              { label: "取得価額", align: "right", width: "1fr" },
              { label: "償却方法", align: "center", width: "0.8fr" },
              { label: "耐用年数", align: "center", width: "0.8fr" },
              { label: "経過年", align: "center", width: "0.7fr" },
              { label: "本年分の償却費", align: "right", width: "1.1fr" },
              { label: "期末残存簿価", align: "right", width: "1fr" },
            ]}
            rows={[
              ...schedule.map((r) => ({
                cells: [
                  r.asset.name,
                  formatJaDate(r.asset.purchase_date),
                  r.asset.purchase_amount.toLocaleString("ja-JP"),
                  r.method === "straight" ? "定額法" : "定率法",
                  `${r.asset.useful_life} 年`,
                  `${r.year_number} 年目`,
                  r.annual_depreciation.toLocaleString("ja-JP"),
                  r.remaining_book_value.toLocaleString("ja-JP"),
                ],
              })),
              {
                background: "#f0f0f0",
                bold: true,
                cells: ["計", "", "", "", "", "", total.toLocaleString("ja-JP"), ""],
              },
            ]}
          />
        )}
      </div>

      <div style={footnoteStyle}>
        ※ 償却方法は定額法を基本としています。定率法の計算は倍額法による簡易近似です。正確な償却率は国税庁「減価償却資産の償却率表」をご参照ください。
      </div>
    </Page>
  );
}

// ============================================================
// 青色申告決算書 第4ページ 貸借対照表
// ============================================================
function BalanceSheetPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const bs = bundle.balanceSheet;

  return (
    <Page
      title="青色申告決算書（一般用）"
      subtitle="第 4 ページ ─ 貸借対照表（資産負債調）"
      year={bundle.data.year}
    >
      <FilerHeader settings={settings} year={bundle.data.year} />

      <div style={{ display: "flex", gap: "12px", marginTop: "8px" }}>
        {/* 資産の部 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              background: "#000",
              color: "#fff",
              padding: "4px 8px",
              fontSize: "11px",
              fontWeight: 700,
            }}
          >
            資産の部
          </div>
          <FormGrid
            cellHeight={26}
            headerBackground="#f0f0f0"
            headerColor="#000000"
            columns={[
              { label: "科目", align: "left", width: "1.2fr", fontSize: 10 },
              { label: "期首（1/1）", align: "right", width: "1fr", fontSize: 10 },
              { label: "期末（12/31）", align: "right", width: "1fr", fontSize: 10 },
            ]}
            rows={[
              ...bs.assets.map((a) => ({
                cells: [
                  a.name,
                  a.opening.toLocaleString("ja-JP"),
                  a.closing.toLocaleString("ja-JP"),
                ],
              })),
              {
                background: "#f0f0f0",
                bold: true,
                cells: [
                  "計",
                  bs.assetsOpeningTotal.toLocaleString("ja-JP"),
                  bs.assetsClosingTotal.toLocaleString("ja-JP"),
                ],
              },
            ]}
          />
        </div>

        {/* 負債・資本の部 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              background: "#000",
              color: "#fff",
              padding: "4px 8px",
              fontSize: "11px",
              fontWeight: 700,
            }}
          >
            負債・資本の部
          </div>
          <FormGrid
            cellHeight={26}
            headerBackground="#f0f0f0"
            headerColor="#000000"
            columns={[
              { label: "科目", align: "left", width: "1.4fr", fontSize: 10 },
              { label: "期首（1/1）", align: "right", width: "1fr", fontSize: 10 },
              { label: "期末（12/31）", align: "right", width: "1fr", fontSize: 10 },
            ]}
            rows={[
              ...(bs.liabilities.length === 0
                ? [
                    {
                      cells: [
                        <span style={{ color: "#888" }}>負債なし</span>,
                        "",
                        "",
                      ],
                    },
                  ]
                : bs.liabilities.map((l) => ({
                    cells: [
                      l.name,
                      l.opening.toLocaleString("ja-JP"),
                      l.closing.toLocaleString("ja-JP"),
                    ],
                  }))),
              {
                background: "#f0f0f0",
                bold: true,
                cells: [
                  "負債計",
                  bs.liabilitiesOpeningTotal.toLocaleString("ja-JP"),
                  bs.liabilitiesClosingTotal.toLocaleString("ja-JP"),
                ],
              },
              {
                cells: [
                  "元入金 + 事業主借等",
                  bs.netWorthOpening.toLocaleString("ja-JP"),
                  bs.netWorthClosing.toLocaleString("ja-JP"),
                ],
              },
              {
                background: "#fff2cc",
                bold: true,
                cells: [
                  "負債・資本 計",
                  (bs.liabilitiesOpeningTotal + bs.netWorthOpening).toLocaleString("ja-JP"),
                  (bs.liabilitiesClosingTotal + bs.netWorthClosing).toLocaleString("ja-JP"),
                ],
              },
            ]}
          />
        </div>
      </div>

      <div style={footnoteStyle}>
        ※
        本貸借対照表はWakerunの口座残高と取引データから自動集計した簡易版です。売掛金・買掛金・棚卸資産・元入金等の仕訳を厳密に管理されている場合は、税理士の作成する正式な貸借対照表をご利用ください。
      </div>
    </Page>
  );
}

// ============================================================
// 白色申告: 収支内訳書
// ============================================================
function WhiteStatementPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const { data } = bundle;
  const sales = data.incomeSubtotals.reduce((s, r) => s + r.raw_total, 0);

  return (
    <Page
      title="収支内訳書（一般用）"
      subtitle="第 一 面"
      year={data.year}
    >
      <FilerHeader settings={settings} year={data.year} />

      <SectionHeader title="収入金額" />
      <PLRow n={1} label="売上（収入）金額" value={sales} />
      <PLRow n={2} label="家事消費" value={0} muted />
      <PLRow n={3} label="その他の収入" value={0} muted />
      <PLRow n={4} label="計" value={sales} total />

      <SectionHeader title="売上原価" />
      <PLRow n={5} label="期首商品棚卸高" value={0} muted />
      <PLRow n={6} label="仕入金額" value={0} muted />
      <PLRow n={7} label="小計" value={0} muted />
      <PLRow n={8} label="期末商品棚卸高" value={0} muted />
      <PLRow n={9} label="差引原価" value={0} muted />

      <PLRow n={10} label="差引金額 (④-⑨)" value={sales} emphasized />

      <SectionHeader title="経費" />
      {data.expenseSubtotals.map((row, i) => (
        <PLRow
          key={row.code}
          n={11 + i}
          label={row.friendly_name}
          value={row.deductible}
        />
      ))}
      {data.depreciation > 0 && (
        <PLRow
          n={11 + data.expenseSubtotals.length}
          label="減価償却費"
          value={data.depreciation}
        />
      )}
      <PLRow
        n={"計"}
        label="経費計"
        value={data.totalExpense + data.depreciation}
        total
      />

      <PLRow
        n={"所得"}
        label="所得金額 (差引金額 ─ 経費計)"
        value={data.grossProfit}
        highlight
        total
      />

      <div style={footnoteStyle}>
        ※ 白色申告は青色申告特別控除の対象外です。
      </div>
    </Page>
  );
}

// ============================================================
// 所得税及び復興特別所得税の確定申告書 第一表
// ============================================================
function IncomeTaxReturnPage({
  bundle,
  settings,
}: {
  bundle: SubmissionBundle;
  settings: Settings;
}) {
  const { data } = bundle;
  const eigyo = Math.max(0, data.grossProfit - data.blueDeduction);
  // 復興特別所得税 = 所得税 × 2.1%
  const reconstruction = Math.floor(data.incomeTax * 0.021);
  const totalTax = data.incomeTax + reconstruction;

  return (
    <Page
      title="所得税及び復興特別所得税の確定申告書"
      subtitle="第 一 表"
      year={data.year}
    >
      <FilerHeader settings={settings} year={data.year} />

      <div style={twoColumnLayout}>
        <div style={columnStyle}>
          <SectionHeader title="収入金額 等" />
          <PLRow
            n={"ア"}
            label="事業 営業等"
            value={data.totalIncome}
          />
          <PLRow n={"イ"} label="事業 農業" value={0} muted />
          <PLRow n={"ウ"} label="不動産" value={0} muted />
          <PLRow n={"エ"} label="利子" value={0} muted />
          <PLRow n={"オ"} label="配当" value={0} muted />
          <PLRow n={"カ"} label="給与" value={0} muted />

          <SectionHeader title="所得金額 等" />
          <PLRow n={1} label="事業 営業等" value={eigyo} emphasized />
          <PLRow n={2} label="事業 農業" value={0} muted />
          <PLRow n={3} label="不動産" value={0} muted />
          <PLRow n={4} label="利子" value={0} muted />
          <PLRow n={5} label="配当" value={0} muted />
          <PLRow n={6} label="給与" value={0} muted />
          <PLRow n={7} label="雑 (公的年金等以外)" value={0} muted />
          <PLRow n={11} label="合計 所得金額" value={eigyo} total />

          <SectionHeader title="所得から差し引かれる金額" />
          <PLRow n={13} label="社会保険料控除" value={data.socialInsurance} />
          <PLRow
            n={14}
            label="小規模企業共済等掛金控除"
            value={data.ideco + data.smallBizMutual}
          />
          <PLRow n={15} label="生命保険料控除" value={data.lifeInsurance} />
          <PLRow
            n={16}
            label="地震保険料控除"
            value={data.earthquakeInsurance}
          />
          <PLRow n={17} label="寡婦、ひとり親控除" value={0} muted />
          <PLRow n={18} label="勤労学生、障害者控除" value={0} muted />
          <PLRow n={19} label="配偶者 (特別) 控除" value={data.spouse} />
          <PLRow n={20} label="扶養控除" value={data.dependent} />
          <PLRow n={21} label="基礎控除" value={data.basicDeduction} />
        </div>

        <div style={columnStyle}>
          <SectionHeader title="所得から差し引かれる金額（続き）" />
          <PLRow
            n={24}
            label="医療費控除"
            value={data.medical}
          />
          <PLRow n={25} label="寄付金控除" value={data.donation} />
          <PLRow
            n={29}
            label="合計 所得控除"
            value={data.totalDeductions}
            total
          />

          <SectionHeader title="税金の計算" />
          <PLRow
            n={30}
            label="課税される所得金額 (11 - 29)"
            value={data.taxableIncome}
            emphasized
          />
          <PLRow
            n={31}
            label="上の(30)に対する税額"
            value={data.incomeTax}
            emphasized
          />
          <PLRow n={32} label="配当控除" value={0} muted />
          <PLRow
            n={41}
            label="差引所得税額"
            value={data.incomeTax}
            total
          />
          <PLRow n={42} label="災害減免額" value={0} muted />
          <PLRow
            n={43}
            label="再差引所得税額 (基準所得税額)"
            value={data.incomeTax}
          />
          <PLRow
            n={44}
            label="復興特別所得税 (43 × 2.1%)"
            value={reconstruction}
          />
          <PLRow
            n={45}
            label="所得税及び復興特別所得税の額"
            value={totalTax}
            total
            highlight
          />

          <SectionHeader title="納める税金" />
          <PLRow n={48} label="源泉徴収税額" value={0} muted />
          <PLRow
            n={49}
            label="申告納税額 (納める税金)"
            value={totalTax}
            highlight
            total
          />
        </div>
      </div>

      <div style={footnoteStyle}>
        ※
        本書類は所得税額の概算を表示しています。住民税・国民健康保険料・個人事業税などは含まれません。源泉徴収分がある場合は別途調整してください。
        ※ 令和 {toReiwaYear(data.year)} 年分（{data.year} 年 1 月 〜 12 月）の集計です。
      </div>
    </Page>
  );
}

// ============================================================
// 共通スタイル
// ============================================================
const twoColumnLayout: CSSProperties = {
  display: "flex",
  gap: "10px",
};

const columnStyle: CSSProperties = {
  flex: 1,
  minWidth: 0,
};

const footnoteStyle: CSSProperties = {
  marginTop: "12px",
  fontSize: "9px",
  color: "#555",
  lineHeight: 1.6,
  borderTop: "1px solid #ccc",
  paddingTop: "6px",
};
