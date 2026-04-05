import { forwardRef, type CSSProperties } from "react";
import type { InvoiceWithItems, Settings } from "@/types";

/**
 * 請求書 PDF レンダラ。
 *
 * - インボイス事業者 (登録番号あり) → 適格請求書フォーマット
 *   - 登録番号を発行者情報に記載
 *   - 税率ごとの区分記載 (10% / 8% / 非課税 の対価額 + 消費税額)
 *
 * - 非インボイス事業者 (登録番号なし) → 通常の請求書フォーマット
 *   - 登録番号の記載なし
 *   - シンプルな 小計 / 消費税 / 合計 の 3 行サマリー
 *
 * html2canvas + jsPDF でキャプチャして PDF 化する。
 * オフスクリーン配置で画面上は見えない。
 */

interface Props {
  settings: Settings;
  invoice: InvoiceWithItems;
}

// ==== カラーパレット ====
const COLOR = {
  primary: "#2B64C5",
  primaryLight: "#E8F0FB",
  primarySoft: "#F5F8FD",
  text: "#1F2933",
  textMuted: "#6B7280",
  textSubtle: "#9CA3AF",
  border: "#E4E8EE",
  borderStrong: "#CBD5E1",
  bgSoft: "#FAFBFC",
  bgPaper: "#FFFFFF",
  accentStrip: "#2B64C5",
};

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

function formatJaDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-");
  return `${y}年${Number(m)}月${Number(d)}日`;
}

export const PrintableInvoice = forwardRef<HTMLDivElement, Props>(
  function PrintableInvoice({ settings, invoice }, ref) {
    // 登録番号の有無で適格請求書モードか判定
    const registrationNumber = (settings.invoice_registration_number ?? "").trim();
    const isQualified = /^T\d{13}$/.test(
      registrationNumber.replace(/\s/g, "").toUpperCase(),
    );

    // 税率別集計
    const byRate = new Map<number, { subtotal: number; tax: number }>();
    for (const it of invoice.items) {
      const amount = it.amount;
      const tax = Math.floor((amount * it.tax_rate) / 100);
      const cur = byRate.get(it.tax_rate) ?? { subtotal: 0, tax: 0 };
      byRate.set(it.tax_rate, {
        subtotal: cur.subtotal + amount,
        tax: cur.tax + tax,
      });
    }
    const rates = Array.from(byRate.entries())
      .map(([rate, v]) => ({ rate, ...v }))
      .sort((a, b) => b.rate - a.rate);

    const totalTax = rates.reduce((s, r) => s + r.tax, 0);

    const postalDisplay = settings.postal_code
      ? `〒${settings.postal_code.slice(0, 3)}-${settings.postal_code.slice(3)}`
      : "";

    return (
      <div
        ref={ref}
        style={{
          position: "absolute",
          left: "-99999px",
          top: 0,
          width: "794px", // A4 @ 96dpi
          background: COLOR.bgPaper,
          color: COLOR.text,
          fontSize: "12px",
          lineHeight: 1.6,
          padding: "48px 56px 56px 56px",
          boxSizing: "border-box",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif',
        }}
      >
        {/* ========== ヘッダ: タイトル + アクセント ========== */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            paddingBottom: "16px",
            marginBottom: "28px",
            borderBottom: `3px solid ${COLOR.accentStrip}`,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "34px",
                fontWeight: 700,
                letterSpacing: "0.25em",
                color: COLOR.text,
                lineHeight: 1,
              }}
            >
              請求書
            </div>
            <div
              style={{
                fontSize: "10px",
                color: COLOR.textMuted,
                marginTop: "8px",
                letterSpacing: "0.1em",
              }}
            >
              {isQualified ? "INVOICE (適格請求書)" : "INVOICE"}
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: "11px" }}>
            <div
              style={{
                color: COLOR.textMuted,
                fontSize: "10px",
                letterSpacing: "0.05em",
              }}
            >
              請求書番号
            </div>
            <div
              style={{
                fontFamily: "ui-monospace, Menlo, Consolas, monospace",
                fontSize: "14px",
                fontWeight: 700,
                color: COLOR.text,
                marginTop: "2px",
              }}
            >
              {invoice.invoice_number}
            </div>
          </div>
        </div>

        {/* ========== メタ情報行 ========== */}
        <div
          style={{
            display: "flex",
            gap: "24px",
            marginBottom: "24px",
            fontSize: "11px",
          }}
        >
          <MetaItem label="発行日" value={formatJaDate(invoice.issue_date)} />
          {invoice.due_date && (
            <MetaItem
              label="お支払期限"
              value={formatJaDate(invoice.due_date)}
              emphasize
            />
          )}
        </div>

        {/* ========== 宛先 + 発行者 (2 カラム) ========== */}
        <div
          style={{
            display: "flex",
            gap: "20px",
            marginBottom: "28px",
          }}
        >
          {/* 左: 宛先 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <SectionLabel>請求先</SectionLabel>
            <div
              style={{
                marginTop: "8px",
                fontSize: "19px",
                fontWeight: 700,
                color: COLOR.text,
                paddingBottom: "8px",
                borderBottom: `2px solid ${COLOR.text}`,
                lineHeight: 1.3,
              }}
            >
              {invoice.contact_name ?? "（取引先未指定）"}
              <span
                style={{
                  fontSize: "14px",
                  fontWeight: 500,
                  marginLeft: "8px",
                  color: COLOR.textMuted,
                }}
              >
                御中
              </span>
            </div>
            {invoice.subject && (
              <div
                style={{
                  marginTop: "12px",
                  fontSize: "12px",
                  color: COLOR.text,
                }}
              >
                <span style={{ color: COLOR.textMuted, marginRight: "6px" }}>
                  件名
                </span>
                {invoice.subject}
              </div>
            )}
            <div
              style={{
                marginTop: "14px",
                fontSize: "11px",
                color: COLOR.textMuted,
              }}
            >
              下記の通りご請求申し上げます。
            </div>
          </div>

          {/* 右: 発行者情報 */}
          <div style={{ width: "280px", flexShrink: 0 }}>
            <SectionLabel>発行者</SectionLabel>
            <div
              style={{
                marginTop: "8px",
                padding: "14px 16px",
                background: COLOR.bgSoft,
                border: `1px solid ${COLOR.border}`,
                borderRadius: "6px",
                fontSize: "11px",
                lineHeight: 1.7,
              }}
            >
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: COLOR.text,
                }}
              >
                {settings.user_name || "（発行者名未設定）"}
              </div>
              {(postalDisplay || settings.address) && (
                <div style={{ marginTop: "8px", color: COLOR.text }}>
                  {postalDisplay && <div>{postalDisplay}</div>}
                  {settings.address && <div>{settings.address}</div>}
                </div>
              )}
              {isQualified && (
                <div
                  style={{
                    marginTop: "10px",
                    paddingTop: "8px",
                    borderTop: `1px solid ${COLOR.border}`,
                  }}
                >
                  <div
                    style={{
                      fontSize: "9px",
                      color: COLOR.textMuted,
                      letterSpacing: "0.05em",
                    }}
                  >
                    適格請求書発行事業者 登録番号
                  </div>
                  <div
                    style={{
                      fontFamily: "ui-monospace, Menlo, Consolas, monospace",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: COLOR.text,
                      marginTop: "2px",
                    }}
                  >
                    {registrationNumber}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ========== 請求金額ハイライト ========== */}
        <div
          style={{
            marginBottom: "24px",
            padding: "20px 24px",
            background: COLOR.primaryLight,
            borderLeft: `5px solid ${COLOR.primary}`,
            borderRadius: "4px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "10px",
                color: COLOR.textMuted,
                letterSpacing: "0.1em",
              }}
            >
              ご請求金額（税込）
            </div>
            <div
              style={{
                fontSize: "32px",
                fontWeight: 700,
                color: COLOR.primary,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1.1,
                marginTop: "4px",
              }}
            >
              {yen(invoice.total)}
            </div>
          </div>
          {invoice.due_date && (
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: "10px",
                  color: COLOR.textMuted,
                  letterSpacing: "0.05em",
                }}
              >
                お支払期限
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 600,
                  color: COLOR.text,
                  marginTop: "2px",
                }}
              >
                {formatJaDate(invoice.due_date)}
              </div>
            </div>
          )}
        </div>

        {/* ========== 明細テーブル ========== */}
        <SectionLabel>明細</SectionLabel>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "11px",
            marginTop: "8px",
            marginBottom: "18px",
          }}
        >
          <thead>
            <tr style={{ background: COLOR.bgSoft }}>
              <th style={thText}>品目・内容</th>
              <th style={{ ...thNum, width: "70px" }}>数量</th>
              <th style={{ ...thNum, width: "90px" }}>単価</th>
              <th style={{ ...thNum, width: "100px" }}>金額</th>
              {isQualified && (
                <th style={{ ...thCenter, width: "54px" }}>税率</th>
              )}
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, idx) => (
              <tr
                key={item.id}
                style={{
                  background: idx % 2 === 1 ? COLOR.bgSoft : COLOR.bgPaper,
                }}
              >
                <td style={tdText}>{item.description || "—"}</td>
                <td style={tdNum}>
                  {Number.isInteger(item.quantity)
                    ? item.quantity.toLocaleString("ja-JP")
                    : item.quantity.toFixed(2)}
                </td>
                <td style={tdNum}>{yen(item.unit_price)}</td>
                <td style={{ ...tdNum, fontWeight: 600 }}>
                  {yen(item.amount)}
                </td>
                {isQualified && (
                  <td style={tdCenter}>
                    {item.tax_rate === 0 ? (
                      <span style={taxPillNone}>非課税</span>
                    ) : (
                      <span style={taxPillRate}>{item.tax_rate}%</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {/* 明細が少ない時に空行で表を整える */}
            {Array.from({
              length: Math.max(0, 4 - invoice.items.length),
            }).map((_, i) => (
              <tr
                key={`blank-${i}`}
                style={{
                  background:
                    (invoice.items.length + i) % 2 === 1
                      ? COLOR.bgSoft
                      : COLOR.bgPaper,
                }}
              >
                <td style={tdText}>&nbsp;</td>
                <td style={tdNum}>&nbsp;</td>
                <td style={tdNum}>&nbsp;</td>
                <td style={tdNum}>&nbsp;</td>
                {isQualified && <td style={tdCenter}>&nbsp;</td>}
              </tr>
            ))}
          </tbody>
        </table>

        {/* ========== 合計ブロック ========== */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginBottom: "28px",
          }}
        >
          <div style={{ minWidth: "320px" }}>
            {isQualified ? (
              // 適格請求書: 区分記載
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "11px",
                  border: `1px solid ${COLOR.border}`,
                }}
              >
                <tbody>
                  {rates.map((r) => (
                    <tr key={`rate-${r.rate}`}>
                      <td style={summaryLabelCell}>
                        {r.rate === 0
                          ? "非課税対象 小計"
                          : `${r.rate}% 対象 小計`}
                      </td>
                      <td style={summaryValueCell}>{yen(r.subtotal)}</td>
                    </tr>
                  ))}
                  {rates
                    .filter((r) => r.rate > 0)
                    .map((r) => (
                      <tr key={`tax-${r.rate}`}>
                        <td
                          style={{
                            ...summaryLabelCell,
                            color: COLOR.textMuted,
                          }}
                        >
                          消費税（{r.rate}%）
                        </td>
                        <td
                          style={{
                            ...summaryValueCell,
                            color: COLOR.textMuted,
                          }}
                        >
                          {yen(r.tax)}
                        </td>
                      </tr>
                    ))}
                  <tr style={{ background: COLOR.primaryLight }}>
                    <td
                      style={{
                        ...summaryLabelCell,
                        fontWeight: 700,
                        color: COLOR.primary,
                        fontSize: "13px",
                        borderTop: `2px solid ${COLOR.primary}`,
                      }}
                    >
                      合計（税込）
                    </td>
                    <td
                      style={{
                        ...summaryValueCell,
                        fontWeight: 700,
                        color: COLOR.primary,
                        fontSize: "15px",
                        borderTop: `2px solid ${COLOR.primary}`,
                      }}
                    >
                      {yen(invoice.total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              // 通常請求書: シンプルサマリー
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontSize: "11px",
                  border: `1px solid ${COLOR.border}`,
                }}
              >
                <tbody>
                  <tr>
                    <td style={summaryLabelCell}>小計</td>
                    <td style={summaryValueCell}>{yen(invoice.subtotal)}</td>
                  </tr>
                  {totalTax > 0 && (
                    <tr>
                      <td
                        style={{
                          ...summaryLabelCell,
                          color: COLOR.textMuted,
                        }}
                      >
                        消費税
                      </td>
                      <td
                        style={{
                          ...summaryValueCell,
                          color: COLOR.textMuted,
                        }}
                      >
                        {yen(totalTax)}
                      </td>
                    </tr>
                  )}
                  <tr style={{ background: COLOR.primaryLight }}>
                    <td
                      style={{
                        ...summaryLabelCell,
                        fontWeight: 700,
                        color: COLOR.primary,
                        fontSize: "13px",
                        borderTop: `2px solid ${COLOR.primary}`,
                      }}
                    >
                      合計
                    </td>
                    <td
                      style={{
                        ...summaryValueCell,
                        fontWeight: 700,
                        color: COLOR.primary,
                        fontSize: "15px",
                        borderTop: `2px solid ${COLOR.primary}`,
                      }}
                    >
                      {yen(invoice.total)}
                    </td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* ========== 備考 + 振込先 ========== */}
        {(invoice.memo || settings.invoice_bank_info) && (
          <div
            style={{
              display: "flex",
              gap: "16px",
              marginBottom: "16px",
            }}
          >
            {invoice.memo && (
              <div
                style={{
                  flex: 1,
                  padding: "14px 16px",
                  background: COLOR.bgSoft,
                  border: `1px solid ${COLOR.border}`,
                  borderRadius: "4px",
                  fontSize: "11px",
                  lineHeight: 1.7,
                  whiteSpace: "pre-wrap",
                  color: COLOR.text,
                }}
              >
                <div
                  style={{
                    fontSize: "9px",
                    color: COLOR.textMuted,
                    letterSpacing: "0.1em",
                    marginBottom: "6px",
                  }}
                >
                  備考
                </div>
                {invoice.memo}
              </div>
            )}

            {settings.invoice_bank_info && (
              <div
                style={{
                  flex: 1,
                  padding: "14px 16px",
                  background: COLOR.primarySoft,
                  border: `1px solid ${COLOR.primaryLight}`,
                  borderLeft: `4px solid ${COLOR.primary}`,
                  borderRadius: "4px",
                  fontSize: "11px",
                  lineHeight: 1.7,
                  whiteSpace: "pre-wrap",
                  color: COLOR.text,
                }}
              >
                <div
                  style={{
                    fontSize: "9px",
                    color: COLOR.primary,
                    letterSpacing: "0.1em",
                    marginBottom: "6px",
                    fontWeight: 700,
                  }}
                >
                  お振込先
                </div>
                {settings.invoice_bank_info}
              </div>
            )}
          </div>
        )}

        {/* ========== フッター ========== */}
        <div
          style={{
            marginTop: "24px",
            paddingTop: "12px",
            borderTop: `1px solid ${COLOR.border}`,
            display: "flex",
            justifyContent: "space-between",
            fontSize: "9px",
            color: COLOR.textSubtle,
          }}
        >
          <div>
            {isQualified
              ? "本書類は適格請求書（インボイス制度対応）です"
              : "ご不明点はお気軽にお問い合わせください"}
          </div>
          <div>Wakerun で作成</div>
        </div>
      </div>
    );
  },
);

// ============================================================
// サブコンポーネント
// ============================================================

function MetaItem({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div>
      <span
        style={{
          color: COLOR.textMuted,
          fontSize: "10px",
          letterSpacing: "0.05em",
          marginRight: "6px",
        }}
      >
        {label}
      </span>
      <span
        style={{
          color: emphasize ? COLOR.primary : COLOR.text,
          fontWeight: emphasize ? 700 : 500,
        }}
      >
        {value}
      </span>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: "9px",
        color: COLOR.primary,
        fontWeight: 700,
        letterSpacing: "0.15em",
        textTransform: "uppercase",
      }}
    >
      {children}
    </div>
  );
}

// ============================================================
// テーブルスタイル
// ============================================================

const thText: CSSProperties = {
  textAlign: "left",
  padding: "10px 12px",
  fontWeight: 600,
  fontSize: "10px",
  color: COLOR.textMuted,
  letterSpacing: "0.05em",
  borderBottom: `2px solid ${COLOR.border}`,
};

const thNum: CSSProperties = {
  ...thText,
  textAlign: "right",
};

const thCenter: CSSProperties = {
  ...thText,
  textAlign: "center",
};

const tdText: CSSProperties = {
  padding: "10px 12px",
  fontSize: "11px",
  color: COLOR.text,
  borderBottom: `1px solid ${COLOR.border}`,
};

const tdNum: CSSProperties = {
  ...tdText,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
};

const tdCenter: CSSProperties = {
  ...tdText,
  textAlign: "center",
};

// ==== 税率バッジ ====
const taxPillRate: CSSProperties = {
  display: "inline-block",
  padding: "2px 8px",
  background: COLOR.primaryLight,
  color: COLOR.primary,
  fontSize: "10px",
  fontWeight: 600,
  borderRadius: "10px",
};

const taxPillNone: CSSProperties = {
  display: "inline-block",
  padding: "2px 8px",
  background: "#F0F0F0",
  color: COLOR.textMuted,
  fontSize: "9px",
  fontWeight: 600,
  borderRadius: "10px",
};

// ==== サマリセル ====
const summaryLabelCell: CSSProperties = {
  padding: "10px 16px",
  fontSize: "11px",
  color: COLOR.text,
  textAlign: "left",
  borderBottom: `1px solid ${COLOR.border}`,
};

const summaryValueCell: CSSProperties = {
  padding: "10px 16px",
  fontSize: "12px",
  color: COLOR.text,
  textAlign: "right",
  fontVariantNumeric: "tabular-nums",
  fontWeight: 600,
  borderBottom: `1px solid ${COLOR.border}`,
  minWidth: "140px",
};
