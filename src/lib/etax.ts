/**
 * 確定申告書 第一表・第二表のデータを XML / CSV にエクスポートする。
 *
 * ⚠️ 重要:
 * この XML は国税庁 e-Tax ソフトの正式な組込帳票フォーマットそのものではなく、
 * 内部データを構造化して出力する「参考データ」です。
 * 実際の電子申告は、別途 e-Tax ソフト / 確定申告書等作成コーナーから行う必要があります。
 *
 * 用途:
 * - 手入力時の照合・転記元データ
 * - 他ツールへの取り込み素材
 * - 長期保存用の機械可読バックアップ
 *
 * フィールド番号・ラベルは令和 7 年分（2025 年分）の所得税及び復興特別所得税の
 * 確定申告書 第一表・第二表に準拠しています。
 */

import type { Settings } from "@/types";
import type { SubmissionBundle } from "@/lib/tax";

/** XML 特殊文字をエスケープ */
function xmlEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** CSV 特殊文字をエスケープ（カンマ・改行・ダブルクォートを含む場合） */
function csvEscape(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

// ============================================================
// 申告書フィールド定義（第一表・第二表）
// ============================================================

type Section =
  | "header"
  | "income_source"
  | "income_amount"
  | "deduction"
  | "tax_calc"
  | "tax_payment"
  | "second_form";

export interface EtaxField {
  /** 内部キー */
  key: string;
  /** 申告書上の通し番号 (ア, イ, 1, 13, 30 など) */
  code: string;
  /** 日本語ラベル */
  label: string;
  /** 所属セクション */
  section: Section;
}

export const ETAX_FIELDS: EtaxField[] = [
  // ヘッダ
  { key: "filer_name", code: "氏名", label: "氏名", section: "header" },
  { key: "filer_occupation", code: "職業", label: "職業", section: "header" },
  { key: "filer_postal_code", code: "郵便番号", label: "郵便番号", section: "header" },
  { key: "filer_address", code: "住所", label: "住所", section: "header" },
  { key: "filer_my_number", code: "個人番号", label: "マイナンバー (個人番号)", section: "header" },
  { key: "fiscal_year", code: "年度", label: "会計年度 (西暦)", section: "header" },
  { key: "reiwa_year", code: "令和年", label: "会計年度 (令和)", section: "header" },

  // 収入金額等 (第一表 ア〜カ)
  { key: "income_business_eigyo", code: "ア", label: "事業 営業等", section: "income_source" },
  { key: "income_business_nogyo", code: "イ", label: "事業 農業", section: "income_source" },
  { key: "income_fudosan", code: "ウ", label: "不動産", section: "income_source" },
  { key: "income_risoku", code: "エ", label: "利子", section: "income_source" },
  { key: "income_haito", code: "オ", label: "配当", section: "income_source" },
  { key: "income_kyuyo", code: "カ", label: "給与", section: "income_source" },

  // 所得金額等 (第一表 1〜11)
  { key: "shotoku_eigyo", code: "1", label: "事業 営業等", section: "income_amount" },
  { key: "shotoku_nogyo", code: "2", label: "事業 農業", section: "income_amount" },
  { key: "shotoku_fudosan", code: "3", label: "不動産", section: "income_amount" },
  { key: "shotoku_risoku", code: "4", label: "利子", section: "income_amount" },
  { key: "shotoku_haito", code: "5", label: "配当", section: "income_amount" },
  { key: "shotoku_kyuyo", code: "6", label: "給与", section: "income_amount" },
  { key: "shotoku_zatsu", code: "7", label: "雑 (公的年金等以外)", section: "income_amount" },
  { key: "shotoku_total", code: "11", label: "合計 所得金額", section: "income_amount" },

  // 所得から差し引かれる金額 (第一表 13〜29)
  { key: "ded_shakaihoken", code: "13", label: "社会保険料控除", section: "deduction" },
  { key: "ded_shokibo", code: "14", label: "小規模企業共済等掛金控除", section: "deduction" },
  { key: "ded_seimei", code: "15", label: "生命保険料控除", section: "deduction" },
  { key: "ded_jishin", code: "16", label: "地震保険料控除", section: "deduction" },
  { key: "ded_kafu", code: "17", label: "寡婦・ひとり親控除", section: "deduction" },
  { key: "ded_kinro", code: "18", label: "勤労学生・障害者控除", section: "deduction" },
  { key: "ded_haigusha", code: "19", label: "配偶者 (特別) 控除", section: "deduction" },
  { key: "ded_fuyo", code: "20", label: "扶養控除", section: "deduction" },
  { key: "ded_kiso", code: "21", label: "基礎控除", section: "deduction" },
  { key: "ded_zatsson", code: "23", label: "雑損控除", section: "deduction" },
  { key: "ded_iryo", code: "24", label: "医療費控除", section: "deduction" },
  { key: "ded_kifu", code: "25", label: "寄付金控除", section: "deduction" },
  { key: "ded_total", code: "29", label: "所得控除 合計", section: "deduction" },

  // 税金の計算 (第一表 30〜45)
  { key: "kazei_shotoku", code: "30", label: "課税される所得金額", section: "tax_calc" },
  { key: "zeigaku_30", code: "31", label: "上の(30)に対する税額", section: "tax_calc" },
  { key: "haitou_kojo", code: "32", label: "配当控除", section: "tax_calc" },
  { key: "sashihiki_shotokuzei", code: "41", label: "差引所得税額", section: "tax_calc" },
  { key: "saigai_gemmen", code: "42", label: "災害減免額", section: "tax_calc" },
  { key: "kijun_shotokuzei", code: "43", label: "基準所得税額", section: "tax_calc" },
  { key: "fukko_zei", code: "44", label: "復興特別所得税 (43 × 2.1%)", section: "tax_calc" },
  { key: "shotokuzei_total", code: "45", label: "所得税及び復興特別所得税の額", section: "tax_calc" },

  // 納める税金 (第一表 48〜49)
  { key: "gensen_choshu", code: "48", label: "源泉徴収税額", section: "tax_payment" },
  { key: "nofu_zeigaku", code: "49", label: "申告納税額 (納める税金)", section: "tax_payment" },

  // 第二表 (内訳) - 保険料控除の明細
  { key: "detail_kokumin_kenko", code: "第二表-社保1", label: "国民健康保険料", section: "second_form" },
  { key: "detail_kokumin_nenkin", code: "第二表-社保2", label: "国民年金保険料", section: "second_form" },
  { key: "detail_seimei_shinkiyo", code: "第二表-生保新", label: "新生命保険料", section: "second_form" },
  { key: "detail_ideco", code: "第二表-共済", label: "小規模企業共済等掛金 (iDeCo 含む)", section: "second_form" },
];

// ============================================================
// 値の抽出
// ============================================================

export interface EtaxExportValues {
  [key: string]: string | number;
}

/**
 * Wakerunの SubmissionBundle + Settings から、
 * 確定申告書用のフィールド値を算出する。
 */
export function buildEtaxValues(
  settings: Settings,
  bundle: SubmissionBundle,
): EtaxExportValues {
  const { data } = bundle;
  const eigyoShotoku = Math.max(0, data.grossProfit - data.blueDeduction);
  const reconstruction = Math.floor(data.incomeTax * 0.021);
  const totalTax = data.incomeTax + reconstruction;

  const postalCode = (settings.postal_code ?? "").replace(/\D/g, "");
  const formattedPostal =
    postalCode.length === 7
      ? `${postalCode.slice(0, 3)}-${postalCode.slice(3)}`
      : postalCode;

  return {
    filer_name: settings.user_name || "",
    filer_occupation: settings.business_type || "",
    filer_postal_code: formattedPostal,
    filer_address: settings.address || "",
    filer_my_number: settings.my_number || "",
    fiscal_year: data.year,
    reiwa_year: data.year - 2018,

    income_business_eigyo: data.totalIncome,
    income_business_nogyo: 0,
    income_fudosan: 0,
    income_risoku: 0,
    income_haito: 0,
    income_kyuyo: 0,

    shotoku_eigyo: eigyoShotoku,
    shotoku_nogyo: 0,
    shotoku_fudosan: 0,
    shotoku_risoku: 0,
    shotoku_haito: 0,
    shotoku_kyuyo: 0,
    shotoku_zatsu: 0,
    shotoku_total: eigyoShotoku,

    ded_shakaihoken: data.socialInsurance,
    ded_shokibo: data.ideco + data.smallBizMutual,
    ded_seimei: data.lifeInsurance,
    ded_jishin: data.earthquakeInsurance,
    ded_kafu: 0,
    ded_kinro: 0,
    ded_haigusha: data.spouse,
    ded_fuyo: data.dependent,
    ded_kiso: data.basicDeduction,
    ded_zatsson: 0,
    ded_iryo: data.medical,
    ded_kifu: data.donation,
    ded_total: data.totalDeductions,

    kazei_shotoku: data.taxableIncome,
    zeigaku_30: data.incomeTax,
    haitou_kojo: 0,
    sashihiki_shotokuzei: data.incomeTax,
    saigai_gemmen: 0,
    kijun_shotokuzei: data.incomeTax,
    fukko_zei: reconstruction,
    shotokuzei_total: totalTax,

    gensen_choshu: 0,
    nofu_zeigaku: totalTax,

    detail_kokumin_kenko: 0,
    detail_kokumin_nenkin: 0,
    detail_seimei_shinkiyo: 0,
    detail_ideco: data.ideco + data.smallBizMutual,
  };
}

// ============================================================
// XML 出力
// ============================================================

const SECTION_LABELS: Record<Section, string> = {
  header: "申告者情報",
  income_source: "収入金額等",
  income_amount: "所得金額等",
  deduction: "所得から差し引かれる金額",
  tax_calc: "税金の計算",
  tax_payment: "納める税金",
  second_form: "第二表 内訳",
};

const SECTION_ELEMENTS: Record<Section, string> = {
  header: "Filer",
  income_source: "IncomeSource",
  income_amount: "IncomeAmount",
  deduction: "Deduction",
  tax_calc: "TaxCalculation",
  tax_payment: "TaxPayment",
  second_form: "SecondForm",
};

/**
 * 所得税及び復興特別所得税の確定申告書データを XML に変換する。
 */
export function generateEtaxXml(
  settings: Settings,
  bundle: SubmissionBundle,
): string {
  const values = buildEtaxValues(settings, bundle);
  const createdAt = new Date().toISOString();
  const { data } = bundle;
  const reiwaYear = data.year - 2018;

  const filingTypeLabel =
    data.filingType === "blue65"
      ? "青色申告（65万円特別控除）"
      : data.filingType === "blue10"
        ? "青色申告（10万円特別控除）"
        : "白色申告";

  // セクションごとに要素を束ねる
  const sections: Section[] = [
    "header",
    "income_source",
    "income_amount",
    "deduction",
    "tax_calc",
    "tax_payment",
    "second_form",
  ];

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    `<ShotokuzeiShinkokusho xmlns="https://wakerun.dev/etax/v1" version="1.0" fiscalYear="${data.year}" reiwaYear="${reiwaYear}" filingType="${xmlEscape(data.filingType)}">`,
  );
  lines.push(`  <Metadata>`);
  lines.push(`    <GeneratedBy>wakerun</GeneratedBy>`);
  lines.push(`    <GeneratedAt>${xmlEscape(createdAt)}</GeneratedAt>`);
  lines.push(`    <FilingTypeLabel>${xmlEscape(filingTypeLabel)}</FilingTypeLabel>`);
  lines.push(
    `    <Notice>参考データ出力です。正式な電子申告は e-Tax ソフト / 確定申告書等作成コーナーから行ってください。</Notice>`,
  );
  lines.push(`  </Metadata>`);

  for (const section of sections) {
    const fields = ETAX_FIELDS.filter((f) => f.section === section);
    if (fields.length === 0) continue;
    const elem = SECTION_ELEMENTS[section];
    lines.push(`  <${elem} label="${xmlEscape(SECTION_LABELS[section])}">`);
    for (const field of fields) {
      const raw = values[field.key];
      const strVal = raw === undefined || raw === null ? "" : String(raw);
      lines.push(
        `    <Item key="${xmlEscape(field.key)}" code="${xmlEscape(field.code)}" label="${xmlEscape(field.label)}">${xmlEscape(strVal)}</Item>`,
      );
    }
    lines.push(`  </${elem}>`);
  }

  lines.push(`</ShotokuzeiShinkokusho>`);
  return lines.join("\n") + "\n";
}

// ============================================================
// CSV 出力
// ============================================================

/**
 * 確定申告書データを CSV (UTF-8 BOM 付き) に変換する。
 * 列: セクション, 通し番号, 項目名, 金額
 */
export function generateEtaxCsv(
  settings: Settings,
  bundle: SubmissionBundle,
): string {
  const values = buildEtaxValues(settings, bundle);
  const lines: string[] = [];
  lines.push(["セクション", "通し番号", "項目名", "値"].map(csvEscape).join(","));

  for (const field of ETAX_FIELDS) {
    const raw = values[field.key];
    const strVal = raw === undefined || raw === null ? "" : String(raw);
    lines.push(
      [
        SECTION_LABELS[field.section],
        field.code,
        field.label,
        strVal,
      ]
        .map(csvEscape)
        .join(","),
    );
  }

  return "\ufeff" + lines.join("\n") + "\n";
}
