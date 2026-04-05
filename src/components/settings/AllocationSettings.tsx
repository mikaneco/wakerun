import { useEffect, useState } from "react";
import { Info, Percent, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Icon } from "@/lib/icon";
import {
  deleteAllocationRule,
  listAllocationRules,
  listCategories,
  upsertAllocationRule,
} from "@/lib/db";
import type { AllocationRuleWithCategory, Category } from "@/types";

interface FormState {
  category_id: number | null;
  business_percent: number;
  reason: string;
}

const emptyForm: FormState = {
  category_id: null,
  business_percent: 50,
  reason: "",
};

export function AllocationSettings() {
  const [rules, setRules] = useState<AllocationRuleWithCategory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState<FormState | null>(null);

  async function refresh() {
    const [r, c] = await Promise.all([listAllocationRules(), listCategories()]);
    setRules(r);
    setCategories(c);
  }

  useEffect(() => {
    refresh();
  }, []);

  const expenseCategories = categories.filter((c) => c.type === "expense");
  const usedIds = new Set(rules.map((r) => r.category_id));
  const availableCategories = expenseCategories.filter((c) => !usedIds.has(c.id));

  async function handleSave() {
    if (!form || !form.category_id) return;
    await upsertAllocationRule({
      category_id: form.category_id,
      business_percent: Math.max(0, Math.min(100, form.business_percent)),
      reason: form.reason.trim() || null,
    });
    setForm(null);
    await refresh();
  }

  async function handleDelete(categoryId: number) {
    const ok = await confirmDialog({
      title: "この家事按分ルールを削除しますか？",
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteAllocationRule(categoryId);
    await refresh();
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Info size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">プライベートと仕事の分け方とは？</div>
            <p className="text-text-muted mt-1">
              自宅兼事務所の家賃や光熱費のように、仕事とプライベートの両方で使っている費用を、仕事分だけ経費として扱うルールです（家事按分 /
              かじあんぶん）。ここで決めた割合で、確定申告の集計に自動反映されます。
            </p>
          </div>
        </CardBody>
      </Card>

      {!form && (
        <div className="flex justify-end">
          <Button
            variant="secondary"
            onClick={() => setForm({ ...emptyForm })}
            disabled={availableCategories.length === 0}
          >
            <Plus size={16} />
            ルールを追加
          </Button>
        </div>
      )}

      {form && (
        <Card>
          <CardBody className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label>対象カテゴリ</Label>
              <select
                className="w-full h-10 rounded-lg border border-border bg-surface px-3 text-sm"
                value={form.category_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, category_id: Number(e.target.value) || null })
                }
              >
                <option value="">選んでください</option>
                {availableCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.friendly_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="alloc_percent">仕事で使う割合（%）</Label>
              <div className="flex items-center gap-4">
                <input
                  id="alloc_percent_slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={form.business_percent}
                  onChange={(e) =>
                    setForm({ ...form, business_percent: Number(e.target.value) })
                  }
                  className="flex-1"
                />
                <div className="flex items-center gap-1">
                  <Input
                    id="alloc_percent"
                    type="number"
                    min={0}
                    max={100}
                    value={form.business_percent}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        business_percent: Number(e.target.value),
                      })
                    }
                    className="w-20 tabular text-right"
                  />
                  <span className="text-text-muted">%</span>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="alloc_reason">根拠メモ（任意）</Label>
              <Input
                id="alloc_reason"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                placeholder="例: 自宅の 30% を作業スペースとして使用"
              />
              <p className="text-xs text-text-muted">
                税務調査のときに説明できるよう、理由をメモしておくと安心です。
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                キャンセル
              </Button>
              <Button onClick={handleSave} disabled={!form.category_id}>
                保存する
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="p-0">
          {rules.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">
              まだ家事按分ルールが登録されていません。
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {rules.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center gap-3 px-5 py-3.5"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                    <Icon name={r.category_icon} size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium text-text truncate">
                      {r.category_friendly_name}
                    </div>
                    {r.reason && (
                      <div className="text-xs text-text-muted truncate">
                        {r.reason}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-primary text-sm font-bold tabular">
                    <Percent size={12} />
                    {r.business_percent}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(r.category_id)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                    aria-label="削除"
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
