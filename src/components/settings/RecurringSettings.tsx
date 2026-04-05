import { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  Info,
  Pencil,
  Play,
  Plus,
  Power,
  Repeat,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import {
  deleteRecurringRule,
  insertRecurringRule,
  listAccounts,
  listCategories,
  listContacts,
  listRecurringRules,
  updateRecurringRule,
} from "@/lib/db";
import { postDueRecurringRules } from "@/lib/recurring";
import { toast } from "@/stores/toastStore";
import type {
  Account,
  Category,
  Contact,
  RecurringRule,
  TransactionType,
} from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

const TYPE_OPTIONS: {
  key: TransactionType;
  label: string;
  icon: typeof ArrowDownCircle;
  tone: string;
}[] = [
  { key: "income", label: "受け取る", icon: ArrowDownCircle, tone: "text-positive" },
  { key: "expense", label: "使う", icon: ArrowUpCircle, tone: "text-negative" },
  { key: "transfer", label: "移動", icon: ArrowLeftRight, tone: "text-primary" },
];

interface FormState {
  id?: number;
  name: string;
  type: TransactionType;
  amount: string;
  category_id: number | null;
  account_id: number | null;
  to_account_id: number | null;
  contact_id: number | null;
  memo: string;
  day_of_month: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const emptyForm = (): FormState => ({
  name: "",
  type: "expense",
  amount: "",
  category_id: null,
  account_id: null,
  to_account_id: null,
  contact_id: null,
  memo: "",
  day_of_month: 1,
  start_date: todayIso(),
  end_date: "",
  is_active: true,
});

export function RecurringSettings() {
  const [rules, setRules] = useState<RecurringRule[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const [running, setRunning] = useState(false);

  async function refresh() {
    const [r, cats, accs, cts] = await Promise.all([
      listRecurringRules(),
      listCategories(),
      listAccounts(),
      listContacts(),
    ]);
    setRules(r);
    setCategories(cats);
    setAccounts(accs);
    setContacts(cts);
  }

  useEffect(() => {
    refresh();
  }, []);

  function startAdd() {
    const initial = emptyForm();
    const defaultAcc = accounts.find((a) => a.is_default === 1) ?? accounts[0];
    if (defaultAcc) initial.account_id = defaultAcc.id;
    setForm(initial);
  }

  function startEdit(r: RecurringRule) {
    setForm({
      id: r.id,
      name: r.name,
      type: r.type,
      amount: String(r.amount),
      category_id: r.category_id,
      account_id: r.account_id,
      to_account_id: r.to_account_id,
      contact_id: r.contact_id,
      memo: r.memo ?? "",
      day_of_month: r.day_of_month,
      start_date: r.start_date,
      end_date: r.end_date ?? "",
      is_active: r.is_active === 1,
    });
  }

  async function handleSave() {
    if (!form || !form.name.trim() || !form.account_id) return;
    const n = Number(form.amount);
    if (!Number.isFinite(n) || n <= 0) return;

    const input = {
      name: form.name.trim(),
      type: form.type,
      amount: n,
      category_id: form.type === "transfer" ? null : form.category_id,
      account_id: form.account_id,
      to_account_id: form.type === "transfer" ? form.to_account_id : null,
      contact_id: form.contact_id,
      memo: form.memo.trim() || null,
      day_of_month: form.day_of_month,
      start_date: form.start_date,
      end_date: form.end_date || null,
      is_active: form.is_active,
    };

    if (form.id) {
      await updateRecurringRule(form.id, input);
      toast("定期取引を更新しました", { tone: "success" });
    } else {
      await insertRecurringRule(input);
      toast("定期取引を登録しました", { tone: "success" });
    }
    setForm(null);
    await refresh();
  }

  async function handleDelete(r: RecurringRule) {
    const ok = await confirmDialog({
      title: `「${r.name}」を削除しますか？`,
      description: "すでに記帳済みの取引は削除されません。",
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteRecurringRule(r.id);
    toast("削除しました", { tone: "success" });
    await refresh();
  }

  async function handleToggleActive(r: RecurringRule) {
    await updateRecurringRule(r.id, {
      name: r.name,
      type: r.type,
      amount: r.amount,
      category_id: r.category_id,
      account_id: r.account_id ?? 0,
      to_account_id: r.to_account_id,
      contact_id: r.contact_id,
      memo: r.memo,
      day_of_month: r.day_of_month,
      start_date: r.start_date,
      end_date: r.end_date,
      is_active: r.is_active !== 1,
    });
    await refresh();
  }

  async function handleRunNow() {
    setRunning(true);
    try {
      const results = await postDueRecurringRules();
      const total = results.reduce((s, r) => s + r.postedDates.length, 0);
      if (total === 0) {
        toast("反映すべき定期取引はありません", { tone: "info" });
      } else {
        toast(`${total} 件の取引を反映しました`, {
          tone: "success",
          description: results
            .map((r) => `${r.ruleName}: ${r.postedDates.length} 件`)
            .join(", "),
        });
      }
      await refresh();
    } catch (e) {
      toast("反映に失敗しました", {
        tone: "error",
        description: e instanceof Error ? e.message : String(e),
      });
    }
    setRunning(false);
  }

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const incomeCategories = categories.filter((c) => c.type === "income");

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Info size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">定期取引とは</div>
            <p className="text-text-muted mt-1">
              家賃やサブスク、毎月決まった報酬など「毎月同じ日に発生する取引」を登録しておくと、その日が来たときに自動で記帳されます。起動時に未反映分が溜まっていれば、まとめて追加されます。
            </p>
          </div>
        </CardBody>
      </Card>

      {!form && (
        <div className="flex items-center justify-between">
          <Button variant="secondary" onClick={handleRunNow} disabled={running}>
            <Play size={14} />
            {running ? "反映中..." : "今すぐ反映する"}
          </Button>
          <Button onClick={startAdd}>
            <Plus size={16} />
            定期取引を追加
          </Button>
        </div>
      )}

      {form && (
        <Card>
          <CardBody className="space-y-4 max-w-2xl">
            <div className="space-y-2">
              <Label>種類</Label>
              <div className="flex gap-2">
                {TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = form.type === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setForm({ ...form, type: opt.key })}
                      className={cn(
                        "flex-1 flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5",
                        selected
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-surface text-text hover:bg-sidebar-hover",
                      )}
                    >
                      <Icon size={16} className={selected ? opt.tone : ""} />
                      <span className="text-sm font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rec_name">ルール名</Label>
              <Input
                id="rec_name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="例: 事務所の家賃、サーバー代"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="rec_amount">金額（円）</Label>
                <Input
                  id="rec_amount"
                  type="number"
                  inputMode="numeric"
                  className="tabular"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="例: 80000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rec_day">毎月何日に</Label>
                <select
                  id="rec_day"
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={form.day_of_month}
                  onChange={(e) =>
                    setForm({ ...form, day_of_month: Number(e.target.value) })
                  }
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d} 日
                    </option>
                  ))}
                </select>
                <p className="text-xs text-text-muted">
                  月末が 30 日や 28 日の月は、月末日に自動調整されます。
                </p>
              </div>
            </div>

            {form.type !== "transfer" && (
              <div className="space-y-2">
                <Label>カテゴリ</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={form.category_id ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      category_id: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                >
                  <option value="">選んでください</option>
                  {(form.type === "income" ? incomeCategories : expenseCategories).map(
                    (c) => (
                      <option key={c.id} value={c.id}>
                        {c.friendly_name}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )}

            <div className="space-y-2">
              <Label>
                {form.type === "transfer" ? "移動元口座" : "口座"}
              </Label>
              <select
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                value={form.account_id ?? ""}
                onChange={(e) =>
                  setForm({
                    ...form,
                    account_id: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <option value="">選んでください</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            {form.type === "transfer" && (
              <div className="space-y-2">
                <Label>移動先口座</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={form.to_account_id ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      to_account_id: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                >
                  <option value="">選んでください</option>
                  {accounts
                    .filter((a) => a.id !== form.account_id)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {form.type !== "transfer" && contacts.length > 0 && (
              <div className="space-y-2">
                <Label>取引先（任意）</Label>
                <select
                  className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                  value={form.contact_id ?? ""}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      contact_id: e.target.value
                        ? Number(e.target.value)
                        : null,
                    })
                  }
                >
                  <option value="">指定しない</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="rec_memo">メモ（任意）</Label>
              <Input
                id="rec_memo"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                placeholder="例: 〇〇ビル 301 号室"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>開始日</Label>
                <DatePicker
                  value={form.start_date}
                  onChange={(v) => setForm({ ...form, start_date: v })}
                />
                <p className="text-xs text-text-muted">
                  この日以降の該当日から自動で追加されます。
                </p>
              </div>
              <div className="space-y-2">
                <Label>終了日（任意）</Label>
                <DatePicker
                  value={form.end_date}
                  onChange={(v) => setForm({ ...form, end_date: v })}
                />
                <p className="text-xs text-text-muted">
                  設定すると、この日以降は自動追加されません。
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                キャンセル
              </Button>
              <Button
                onClick={handleSave}
                disabled={
                  !form.name.trim() || !form.account_id || !form.amount
                }
              >
                {form.id ? "変更を保存" : "登録する"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="p-0">
          {rules.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">
              まだ定期取引は登録されていません。
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rules.map((r) => {
                const opt = TYPE_OPTIONS.find((o) => o.key === r.type)!;
                const Icon = opt.icon;
                const isActive = r.is_active === 1;
                return (
                  <li
                    key={r.id}
                    className={cn(
                      "flex items-center gap-3 px-5 py-4",
                      !isActive && "opacity-60",
                    )}
                  >
                    <div
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-lg shrink-0",
                        r.type === "income"
                          ? "bg-positive-soft text-positive"
                          : r.type === "expense"
                            ? "bg-negative-soft text-negative"
                            : "bg-primary-soft text-primary",
                      )}
                    >
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-text truncate">
                          {r.name}
                        </span>
                        <span className="text-xs text-text-muted flex items-center gap-1">
                          <Repeat size={10} />
                          毎月 {r.day_of_month} 日
                        </span>
                      </div>
                      <div className="text-xs text-text-muted mt-0.5">
                        {yen(r.amount)}
                        {r.last_posted_date && (
                          <span className="ml-2">
                            最終反映: {r.last_posted_date}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(r)}
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-lg",
                        isActive
                          ? "text-positive hover:bg-positive-soft"
                          : "text-text-muted hover:bg-sidebar-hover",
                      )}
                      aria-label={isActive ? "一時停止" : "再開"}
                      title={isActive ? "一時停止" : "再開"}
                    >
                      <Power size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(r)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
                      aria-label="編集"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(r)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                      aria-label="削除"
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
