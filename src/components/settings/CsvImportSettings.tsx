import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import {
  buildPreview,
  importPreviewRows,
  parseCsv,
  type ColumnMapping,
  type ImportConfig,
  type PreviewRow,
} from "@/lib/csvImport";
import { listAccounts, listCategories } from "@/lib/db";
import { toast } from "@/stores/toastStore";
import type { Account, Category } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

type Phase = "upload" | "mapping" | "preview";

export function CsvImportSettings() {
  const [phase, setPhase] = useState<Phase>("upload");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<string[][]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState<number | null>(null);
  const [defaultCategoryId, setDefaultCategoryId] = useState<number | null>(
    null,
  );
  const [positiveMeansIncome, setPositiveMeansIncome] = useState(true);
  const [mapping, setMapping] = useState<ColumnMapping>({ dateColumn: 0 });
  const [amountMode, setAmountMode] = useState<"single" | "split">("single");
  const [preview, setPreview] = useState<PreviewRow[]>([]);
  const [selected, setSelected] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([listAccounts(), listCategories()]).then(([a, c]) => {
      setAccounts(a);
      setCategories(c);
      if (a.length > 0) {
        const def = a.find((x) => x.is_default === 1) ?? a[0];
        setAccountId(def.id);
      }
    });
  }, []);

  async function handleFile(file: File) {
    try {
      // Shift_JIS 対策: UTF-8 で読めなかったら Shift_JIS で再試行
      let text: string;
      try {
        text = await file.text();
        // UTF-8 として化けていないかざっくり検査
        if (text.includes("\ufffd")) {
          throw new Error("mojibake");
        }
      } catch {
        const buffer = await file.arrayBuffer();
        const decoder = new TextDecoder("shift_jis");
        text = decoder.decode(buffer);
      }

      const { headers: h, rows: r } = parseCsv(text);
      if (r.length === 0) {
        toast("CSV にデータ行がありません", { tone: "error" });
        return;
      }
      setHeaders(h);
      setRows(r);

      // 初期マッピング推定: カラム名から推測
      const guess: ColumnMapping = { dateColumn: 0 };
      h.forEach((col, i) => {
        const lc = col.toLowerCase();
        if (/日|date|取引日|年月日/i.test(lc)) guess.dateColumn = i;
        if (/金額|amount|利用金額|引落|支払/i.test(lc))
          guess.amountColumn = i;
        if (/入金|預かり|収入|income/i.test(lc)) {
          guess.incomeColumn = i;
        }
        if (/出金|引出|支払|expense/i.test(lc)) {
          guess.expenseColumn = i;
        }
        if (/摘要|内容|memo|description/i.test(lc)) guess.memoColumn = i;
        if (/店舗|店名|利用先|merchant/i.test(lc)) guess.merchantColumn = i;
      });

      if (guess.incomeColumn !== undefined || guess.expenseColumn !== undefined) {
        setAmountMode("split");
        guess.amountColumn = undefined;
      } else {
        setAmountMode("single");
      }

      setMapping(guess);
      setPhase("mapping");
    } catch (e) {
      toast("CSV の読み込みに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
  }

  async function handleBuildPreview() {
    if (!accountId) {
      toast("取り込み先の口座を選んでください", { tone: "error" });
      return;
    }
    const effectiveMapping: ColumnMapping = { ...mapping };
    if (amountMode === "single") {
      effectiveMapping.incomeColumn = undefined;
      effectiveMapping.expenseColumn = undefined;
    } else {
      effectiveMapping.amountColumn = undefined;
    }

    const config: ImportConfig = {
      mapping: effectiveMapping,
      accountId,
      defaultCategoryId,
      positiveMeansIncome,
    };
    setBusy(true);
    try {
      const p = await buildPreview(rows, config);
      setPreview(p);
      // デフォルトで重複・エラーのない行を選択
      setSelected(p.map((r) => !r.isDuplicate && !r.error));
      setPhase("preview");
    } catch (e) {
      toast("プレビュー作成に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  async function handleImport() {
    if (!accountId) return;
    const config: ImportConfig = {
      mapping,
      accountId,
      defaultCategoryId,
      positiveMeansIncome,
    };
    setBusy(true);
    try {
      const { inserted, skipped } = await importPreviewRows(
        preview,
        selected,
        config,
      );
      toast(`${inserted} 件を取り込みました`, {
        tone: "success",
        description: skipped > 0 ? `${skipped} 件をスキップ` : undefined,
      });
      // 初期状態に戻す
      setPhase("upload");
      setHeaders([]);
      setRows([]);
      setPreview([]);
      setSelected([]);
    } catch (e) {
      toast("取り込みに失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setBusy(false);
  }

  const stats = useMemo(() => {
    const total = preview.length;
    const errors = preview.filter((p) => p.error).length;
    const duplicates = preview.filter((p) => p.isDuplicate && !p.error).length;
    const ok = total - errors - duplicates;
    const selectedCount = selected.filter((s) => s).length;
    return { total, errors, duplicates, ok, selectedCount };
  }, [preview, selected]);

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Info size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">CSV で取引を一括取り込み</div>
            <p className="text-text-muted mt-1">
              銀行・クレジットカードの CSV 明細をまとめて記帳できます。日付・金額のカラムを指定するだけで、重複は自動検出してスキップできます。
            </p>
          </div>
        </CardBody>
      </Card>

      {/* フェーズ 1: アップロード */}
      {phase === "upload" && (
        <Card>
          <CardBody>
            <label className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed border-border bg-bg px-4 py-12 text-sm text-text-muted cursor-pointer hover:border-primary hover:text-primary transition-colors">
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
              <Upload size={32} />
              <div className="text-center">
                <div className="font-semibold text-base text-text">
                  CSV ファイルを選ぶ
                </div>
                <div className="text-xs text-text-muted mt-1">
                  銀行明細 / クレジットカード明細をアップロード
                </div>
              </div>
            </label>
          </CardBody>
        </Card>
      )}

      {/* フェーズ 2: カラムマッピング */}
      {phase === "mapping" && (
        <Card>
          <CardBody className="space-y-5 max-w-3xl">
            <div className="flex items-center gap-2">
              <FileSpreadsheet size={18} className="text-primary" />
              <div className="font-semibold text-text">
                カラムを設定してください ({rows.length} 行)
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>取り込み先の口座</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={accountId ?? ""}
                  onChange={(e) =>
                    setAccountId(e.target.value ? Number(e.target.value) : null)
                  }
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>初期カテゴリ（任意、後で変更可）</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={defaultCategoryId ?? ""}
                  onChange={(e) =>
                    setDefaultCategoryId(
                      e.target.value ? Number(e.target.value) : null,
                    )
                  }
                >
                  <option value="">設定しない</option>
                  {categories
                    .filter((c) => c.type === "expense" || c.type === "income")
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.friendly_name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>日付の列</Label>
              <select
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                value={mapping.dateColumn}
                onChange={(e) =>
                  setMapping({ ...mapping, dateColumn: Number(e.target.value) })
                }
              >
                {headers.map((h, i) => (
                  <option key={i} value={i}>
                    {h} ({i + 1} 列目)
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label>金額の列</Label>
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setAmountMode("single")}
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 text-xs",
                    amountMode === "single"
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text-muted",
                  )}
                >
                  1 列にまとまっている
                </button>
                <button
                  type="button"
                  onClick={() => setAmountMode("split")}
                  className={cn(
                    "flex-1 rounded-lg border px-3 py-2 text-xs",
                    amountMode === "split"
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text-muted",
                  )}
                >
                  入金・出金が別の列
                </button>
              </div>

              {amountMode === "single" ? (
                <>
                  <select
                    className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                    value={mapping.amountColumn ?? ""}
                    onChange={(e) =>
                      setMapping({
                        ...mapping,
                        amountColumn: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                  >
                    <option value="">選んでください</option>
                    {headers.map((h, i) => (
                      <option key={i} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-start gap-2 rounded-lg bg-bg p-3 text-xs text-text-muted">
                    <input
                      type="checkbox"
                      checked={positiveMeansIncome}
                      onChange={(e) => setPositiveMeansIncome(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-primary"
                    />
                    <div className="flex-1">
                      正の金額を「受け取ったお金」として扱う (銀行預金口座の明細の場合はチェック / クレカ明細の場合は外す)
                    </div>
                  </div>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-xs text-text-muted mb-1">入金列</div>
                    <select
                      className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                      value={mapping.incomeColumn ?? ""}
                      onChange={(e) =>
                        setMapping({
                          ...mapping,
                          incomeColumn: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    >
                      <option value="">選んでください</option>
                      {headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="text-xs text-text-muted mb-1">出金列</div>
                    <select
                      className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                      value={mapping.expenseColumn ?? ""}
                      onChange={(e) =>
                        setMapping({
                          ...mapping,
                          expenseColumn: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    >
                      <option value="">選んでください</option>
                      {headers.map((h, i) => (
                        <option key={i} value={i}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>店名の列（任意）</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={mapping.merchantColumn ?? ""}
                  onChange={(e) =>
                    setMapping({
                      ...mapping,
                      merchantColumn: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                >
                  <option value="">使わない</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>摘要の列（任意）</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={mapping.memoColumn ?? ""}
                  onChange={(e) =>
                    setMapping({
                      ...mapping,
                      memoColumn: e.target.value
                        ? Number(e.target.value)
                        : undefined,
                    })
                  }
                >
                  <option value="">使わない</option>
                  {headers.map((h, i) => (
                    <option key={i} value={i}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setPhase("upload")}>
                ファイルを選び直す
              </Button>
              <Button onClick={handleBuildPreview} disabled={busy}>
                {busy ? "読み取り中..." : "プレビューを作る"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      {/* フェーズ 3: プレビュー */}
      {phase === "preview" && (
        <>
          <Card>
            <CardBody>
              <div className="flex items-center gap-4 text-sm">
                <div>
                  <div className="text-xs text-text-muted">合計</div>
                  <div className="font-bold text-text text-lg tabular">
                    {stats.total} 件
                  </div>
                </div>
                <div>
                  <div className="text-xs text-text-muted">取込可能</div>
                  <div className="font-bold text-positive text-lg tabular">
                    {stats.ok} 件
                  </div>
                </div>
                <div>
                  <div className="text-xs text-text-muted">重複</div>
                  <div className="font-bold text-primary text-lg tabular">
                    {stats.duplicates} 件
                  </div>
                </div>
                <div>
                  <div className="text-xs text-text-muted">エラー</div>
                  <div className="font-bold text-negative text-lg tabular">
                    {stats.errors} 件
                  </div>
                </div>
                <div className="ml-auto">
                  <div className="text-xs text-text-muted">選択中</div>
                  <div className="font-bold text-text text-lg tabular">
                    {stats.selectedCount} 件
                  </div>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-0 max-h-[480px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-bg border-b border-border">
                  <tr className="text-xs text-text-muted">
                    <th className="px-3 py-2 text-left w-10">
                      <input
                        type="checkbox"
                        checked={selected.every((s) => s)}
                        onChange={(e) =>
                          setSelected(preview.map(() => e.target.checked))
                        }
                        className="h-4 w-4 accent-primary"
                      />
                    </th>
                    <th className="px-3 py-2 text-left">日付</th>
                    <th className="px-3 py-2 text-left">種類</th>
                    <th className="px-3 py-2 text-right">金額</th>
                    <th className="px-3 py-2 text-left">メモ</th>
                    <th className="px-3 py-2 text-left">状態</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.map((row, i) => (
                    <tr
                      key={i}
                      className={cn(
                        row.error && "bg-negative-soft/30",
                        row.isDuplicate && !row.error && "bg-primary-soft/30",
                      )}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={selected[i] ?? false}
                          disabled={!!row.error}
                          onChange={(e) => {
                            const next = [...selected];
                            next[i] = e.target.checked;
                            setSelected(next);
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2 tabular">{row.date ?? "—"}</td>
                      <td className="px-3 py-2">
                        {row.type === "income"
                          ? "受取"
                          : row.type === "expense"
                            ? "支払"
                            : "移動"}
                      </td>
                      <td className="px-3 py-2 text-right tabular">
                        {row.amount !== null ? yen(row.amount) : "—"}
                      </td>
                      <td className="px-3 py-2 truncate max-w-[240px]">
                        {row.memo}
                      </td>
                      <td className="px-3 py-2">
                        {row.error ? (
                          <span className="inline-flex items-center gap-1 text-xs text-negative">
                            <AlertTriangle size={11} />
                            {row.error}
                          </span>
                        ) : row.isDuplicate ? (
                          <span className="inline-flex items-center gap-1 text-xs text-primary">
                            <Info size={11} />
                            重複
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-positive">
                            <CheckCircle2 size={11} />
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardBody>
          </Card>

          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setPhase("mapping")}>
              設定に戻る
            </Button>
            <Button
              onClick={handleImport}
              disabled={busy || stats.selectedCount === 0}
            >
              <Upload size={16} />
              {busy
                ? "取り込み中..."
                : `${stats.selectedCount} 件を取り込む`}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
