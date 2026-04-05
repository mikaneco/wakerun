import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  CheckCircle2,
  ChevronLeft,
  Download,
  GripVertical,
  Plus,
  Save,
  Send,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  calculateInvoiceTotals,
  generateNextInvoiceNumber,
  getInvoice,
  getSettings,
  insertInvoice,
  insertTransaction,
  listAccounts,
  listCategories,
  listContacts,
  updateInvoice,
  updateInvoiceStatus,
} from "@/lib/db";
import { saveHtmlAsPdf } from "@/lib/pdf";
import { toast } from "@/stores/toastStore";
import type {
  Account,
  Category,
  Contact,
  InvoiceStatus,
  InvoiceWithItems,
  Settings,
} from "@/types";
import { PrintableInvoice } from "./PrintableInvoice";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

interface LineItem {
  description: string;
  quantity: string;
  unit_price: string;
  tax_rate: 10 | 8 | 0;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function defaultDueDate(): string {
  const d = new Date();
  // 月末
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
}

export function InvoiceEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = !!id && id !== "new";
  const invoiceId = isEditing ? Number(id) : null;

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [issueDate, setIssueDate] = useState(todayIso());
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [contactId, setContactId] = useState<number | null>(null);
  const [subject, setSubject] = useState("");
  const [memo, setMemo] = useState("");
  const [status, setStatus] = useState<InvoiceStatus>("draft");
  const [items, setItems] = useState<LineItem[]>([
    { description: "", quantity: "1", unit_price: "", tax_rate: 10 },
  ]);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  const printableRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const [cts, accs, cats, s] = await Promise.all([
        listContacts(),
        listAccounts(),
        listCategories(),
        getSettings(),
      ]);
      setContacts(cts);
      setAccounts(accs);
      setCategories(cats);
      setSettings(s);

      if (isEditing && invoiceId !== null) {
        const inv = await getInvoice(invoiceId);
        if (inv) {
          setInvoiceNumber(inv.invoice_number);
          setIssueDate(inv.issue_date);
          setDueDate(inv.due_date ?? "");
          setContactId(inv.contact_id);
          setSubject(inv.subject ?? "");
          setMemo(inv.memo ?? "");
          setStatus(inv.status);
          setItems(
            inv.items.length > 0
              ? inv.items.map((i) => ({
                  description: i.description,
                  quantity: String(i.quantity),
                  unit_price: String(i.unit_price),
                  tax_rate: (i.tax_rate === 8 || i.tax_rate === 0 ? i.tax_rate : 10) as
                    | 10
                    | 8
                    | 0,
                }))
              : [{ description: "", quantity: "1", unit_price: "", tax_rate: 10 }],
          );
        }
      } else {
        // 新規作成時は連番を取得
        setInvoiceNumber(await generateNextInvoiceNumber());
      }
      setLoading(false);
    })();
  }, [isEditing, invoiceId]);

  const numericItems = useMemo(
    () =>
      items.map((it) => ({
        description: it.description,
        quantity: Number(it.quantity) || 0,
        unit_price: Number(it.unit_price) || 0,
        tax_rate: it.tax_rate,
      })),
    [items],
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(numericItems),
    [numericItems],
  );

  // 税率別内訳
  const taxBreakdown = useMemo(() => {
    const byRate = new Map<number, { subtotal: number; tax: number }>();
    for (const it of numericItems) {
      const amount = Math.round(it.quantity * it.unit_price);
      const tax = Math.floor((amount * it.tax_rate) / 100);
      const cur = byRate.get(it.tax_rate) ?? { subtotal: 0, tax: 0 };
      byRate.set(it.tax_rate, {
        subtotal: cur.subtotal + amount,
        tax: cur.tax + tax,
      });
    }
    return Array.from(byRate.entries())
      .map(([rate, v]) => ({ rate, ...v }))
      .sort((a, b) => b.rate - a.rate);
  }, [numericItems]);

  function addItem() {
    setItems([
      ...items,
      { description: "", quantity: "1", unit_price: "", tax_rate: 10 },
    ]);
  }

  function removeItem(index: number) {
    if (items.length === 1) return;
    setItems(items.filter((_, i) => i !== index));
  }

  function updateItem<K extends keyof LineItem>(
    index: number,
    key: K,
    value: LineItem[K],
  ) {
    const next = [...items];
    next[index] = { ...next[index], [key]: value };
    setItems(next);
  }

  async function handleSave(
    newStatus: InvoiceStatus = status,
  ): Promise<number | null> {
    if (numericItems.length === 0 || numericItems.every((i) => i.unit_price === 0)) {
      toast("明細を 1 行以上入力してください", { tone: "error" });
      return null;
    }
    setSaving(true);
    try {
      const input = {
        invoice_number: invoiceNumber || undefined,
        issue_date: issueDate,
        due_date: dueDate || null,
        contact_id: contactId,
        subject: subject.trim() || null,
        memo: memo.trim() || null,
        items: numericItems.filter((i) => i.unit_price > 0),
      };

      let id: number;
      if (isEditing && invoiceId !== null) {
        await updateInvoice(invoiceId, input);
        id = invoiceId;
      } else {
        id = await insertInvoice(input);
      }

      if (newStatus !== status) {
        await updateInvoiceStatus(id, newStatus);
        setStatus(newStatus);
      }

      toast("請求書を保存しました", { tone: "success" });
      setSaving(false);
      return id;
    } catch (e) {
      toast("保存に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
      setSaving(false);
      return null;
    }
  }

  async function handleMarkPaid() {
    if (!invoiceId) {
      toast("先に保存してください", { tone: "info" });
      return;
    }
    if (!contactId) {
      toast("取引先を指定してから入金登録してください", { tone: "info" });
      return;
    }
    if (accounts.length === 0) {
      toast("入金先の口座が必要です", { tone: "info" });
      return;
    }

    // 売上カテゴリを検索
    const salesCat =
      categories.find((c) => c.code === "sales") ??
      categories.find((c) => c.type === "income");
    if (!salesCat) {
      toast("収入カテゴリが見つかりません", { tone: "error" });
      return;
    }

    const defaultAcc = accounts.find((a) => a.is_default === 1) ?? accounts[0];

    setSaving(true);
    try {
      // 取引として登録
      const txId = await insertTransaction({
        date: todayIso(),
        type: "income",
        amount: totals.total,
        category_id: salesCat.id,
        account_id: defaultAcc.id,
        contact_id: contactId,
        memo: `請求書 ${invoiceNumber}${subject ? " / " + subject : ""}`,
      });

      await updateInvoiceStatus(invoiceId, "paid", {
        paid_date: todayIso(),
        linked_transaction_id: txId,
      });

      setStatus("paid");
      toast("入金を記録しました", {
        tone: "success",
        description: `${yen(totals.total)} を ${defaultAcc.name} に入金として記帳しました`,
      });
    } catch (e) {
      toast("入金記録に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setSaving(false);
  }

  async function handleExportPdf() {
    const savedId = await handleSave();
    if (savedId === null) return;
    // PrintableInvoice が最新データで描画されるよう少し待つ
    await new Promise((r) => requestAnimationFrame(() => r(null)));
    await new Promise((r) => requestAnimationFrame(() => r(null)));

    if (!printableRef.current) return;
    setExporting(true);
    try {
      await saveHtmlAsPdf(printableRef.current, {
        filename: `invoice-${invoiceNumber}.pdf`,
      });
      toast("PDF をダウンロードしました", {
        tone: "success",
        description: `invoice-${invoiceNumber}.pdf`,
      });
    } catch (e) {
      toast("PDF 作成に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setExporting(false);
  }

  if (loading || !settings) {
    return (
      <div className="py-10 text-center text-sm text-text-muted">
        読み込み中...
      </div>
    );
  }

  const contact = contacts.find((c) => c.id === contactId) ?? null;

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex items-start justify-between">
        <div>
          <Button variant="ghost" size="sm" onClick={() => navigate("/invoices")}>
            <ChevronLeft size={14} />
            一覧に戻る
          </Button>
          <h1 className="text-2xl font-bold text-text mt-2">
            {isEditing ? "請求書を編集" : "新しい請求書"}
          </h1>
          <p className="text-sm text-text-muted mt-1">
            請求書番号:{" "}
            <span className="font-mono font-semibold">{invoiceNumber}</span>
            {status === "paid" && (
              <span className="ml-2 inline-flex items-center gap-1 rounded bg-positive-soft text-positive text-[10px] px-1.5 py-0.5 font-bold">
                <CheckCircle2 size={10} />
                入金済み
              </span>
            )}
          </p>
        </div>
      </div>

      <Card>
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>請求書番号</Label>
              <Input
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>取引先</Label>
              <select
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                value={contactId ?? ""}
                onChange={(e) =>
                  setContactId(e.target.value ? Number(e.target.value) : null)
                }
              >
                <option value="">選んでください</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>発行日</Label>
              <DatePicker value={issueDate} onChange={setIssueDate} />
            </div>
            <div className="space-y-2">
              <Label>支払期限</Label>
              <DatePicker value={dueDate} onChange={setDueDate} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>件名（任意）</Label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="例: 2026 年 3 月分 デザイン制作料"
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="font-semibold text-text">明細</div>
            <Button variant="secondary" size="sm" onClick={addItem}>
              <Plus size={14} />
              行を追加
            </Button>
          </div>

          <div className="space-y-2">
            {items.map((item, i) => {
              const amount = Math.round(
                (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
              );
              return (
                <div
                  key={i}
                  className="grid grid-cols-12 gap-2 items-start border border-border rounded-lg p-3 bg-bg"
                >
                  <div className="col-span-12 md:col-span-5 space-y-1">
                    <Label className="text-xs">品目・内容</Label>
                    <Input
                      value={item.description}
                      onChange={(e) => updateItem(i, "description", e.target.value)}
                      placeholder="例: Web デザイン制作 (トップページ)"
                    />
                  </div>
                  <div className="col-span-4 md:col-span-2 space-y-1">
                    <Label className="text-xs">数量</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="tabular"
                      value={item.quantity}
                      onChange={(e) => updateItem(i, "quantity", e.target.value)}
                    />
                  </div>
                  <div className="col-span-4 md:col-span-2 space-y-1">
                    <Label className="text-xs">単価</Label>
                    <Input
                      type="number"
                      min="0"
                      className="tabular"
                      value={item.unit_price}
                      onChange={(e) => updateItem(i, "unit_price", e.target.value)}
                    />
                  </div>
                  <div className="col-span-4 md:col-span-1 space-y-1">
                    <Label className="text-xs">税率</Label>
                    <select
                      className="w-full h-10 rounded-lg border border-border bg-surface px-2 text-sm"
                      value={item.tax_rate}
                      onChange={(e) =>
                        updateItem(
                          i,
                          "tax_rate",
                          Number(e.target.value) as 10 | 8 | 0,
                        )
                      }
                    >
                      <option value="10">10%</option>
                      <option value="8">8%</option>
                      <option value="0">非課税</option>
                    </select>
                  </div>
                  <div className="col-span-8 md:col-span-2 text-right">
                    <div className="text-xs text-text-muted mt-5">金額</div>
                    <div className="font-bold text-text tabular">
                      {yen(amount)}
                    </div>
                  </div>
                  <div className="col-span-12 md:col-span-12 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(i)}
                      className="flex h-6 w-6 items-center justify-center rounded text-text-muted hover:bg-negative-soft hover:text-negative"
                      aria-label="削除"
                      disabled={items.length === 1}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="rounded-lg bg-bg border border-border p-4 space-y-1.5">
            {taxBreakdown.map((b) => (
              <div
                key={b.rate}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-text-muted">
                  {b.rate === 0 ? "非課税" : `${b.rate}% 対象`} 小計
                </span>
                <span className="tabular text-text">{yen(b.subtotal)}</span>
              </div>
            ))}
            {taxBreakdown.filter((b) => b.rate > 0).length > 0 && (
              <>
                <div className="flex items-center justify-between text-sm border-t border-border pt-1.5">
                  <span className="text-text-muted">消費税合計</span>
                  <span className="tabular text-text">
                    {yen(totals.tax_amount)}
                  </span>
                </div>
              </>
            )}
            <div className="flex items-center justify-between border-t border-border pt-2 mt-2">
              <span className="font-bold text-text">合計</span>
              <span className="text-xl font-bold text-primary tabular">
                {yen(totals.total)}
              </span>
            </div>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody className="space-y-2">
          <Label>備考・支払い条件など（任意）</Label>
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="例: 振込手数料は貴社ご負担でお願いいたします。"
            className="w-full min-h-[80px] rounded-lg border border-border bg-surface p-3 text-sm resize-y"
          />
        </CardBody>
      </Card>

      <div className="flex items-center justify-end gap-2 flex-wrap">
        <Button
          variant="secondary"
          onClick={handleExportPdf}
          disabled={exporting || saving}
        >
          <Download size={16} />
          {exporting ? "PDF 作成中..." : "PDF で保存"}
        </Button>
        {status === "draft" && (
          <Button
            variant="secondary"
            onClick={() => handleSave("sent")}
            disabled={saving}
          >
            <Send size={16} />
            送付済みにする
          </Button>
        )}
        {status !== "paid" && status !== "cancelled" && (
          <Button onClick={handleMarkPaid} disabled={saving}>
            <CheckCircle2 size={16} />
            入金済みにする
          </Button>
        )}
        <Button onClick={() => handleSave()} disabled={saving}>
          <Save size={16} />
          {saving ? "保存中..." : "保存"}
        </Button>
      </div>

      {/* PDF 生成用オフスクリーン */}
      <PrintableInvoice
        ref={printableRef}
        settings={settings}
        invoice={{
          id: invoiceId ?? 0,
          invoice_number: invoiceNumber,
          issue_date: issueDate,
          due_date: dueDate || null,
          contact_id: contactId,
          status,
          subject: subject || null,
          subtotal: totals.subtotal,
          tax_amount: totals.tax_amount,
          total: totals.total,
          memo: memo || null,
          linked_transaction_id: null,
          paid_date: null,
          created_at: "",
          updated_at: "",
          contact_name: contact?.name ?? null,
          items: numericItems.map((it, idx) => ({
            id: idx,
            invoice_id: invoiceId ?? 0,
            description: it.description,
            quantity: it.quantity,
            unit_price: it.unit_price,
            tax_rate: it.tax_rate,
            amount: Math.round(it.quantity * it.unit_price),
            sort_order: idx,
          })),
        } satisfies InvoiceWithItems}
      />

      {/* drag handle は MVP では未使用 */}
      <div className="hidden">
        <GripVertical />
      </div>
    </div>
  );
}
