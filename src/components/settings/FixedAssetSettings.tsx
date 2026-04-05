import { useEffect, useState } from "react";
import { Info, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { DatePicker } from "@/components/ui/DatePicker";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import {
  deleteFixedAsset,
  insertFixedAsset,
  listFixedAssets,
  updateFixedAsset,
} from "@/lib/db";
import { calculateDepreciationForYear } from "@/lib/depreciation";
import type { DepreciationMethod, FixedAsset } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

interface FormState {
  id?: number;
  name: string;
  purchase_date: string;
  purchase_amount: string;
  useful_life: string;
  depreciation_method: DepreciationMethod;
  memo: string;
}

const emptyForm: FormState = {
  name: "",
  purchase_date: new Date().toISOString().slice(0, 10),
  purchase_amount: "",
  useful_life: "4",
  depreciation_method: "straight",
  memo: "",
};

export function FixedAssetSettings() {
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [form, setForm] = useState<FormState | null>(null);

  async function refresh() {
    setAssets(await listFixedAssets());
  }

  useEffect(() => {
    refresh();
  }, []);

  function startEdit(a: FixedAsset) {
    setForm({
      id: a.id,
      name: a.name,
      purchase_date: a.purchase_date,
      purchase_amount: String(a.purchase_amount),
      useful_life: String(a.useful_life),
      depreciation_method: a.depreciation_method,
      memo: a.memo ?? "",
    });
  }

  async function handleSave() {
    if (!form || !form.name.trim()) return;
    const input = {
      name: form.name.trim(),
      purchase_date: form.purchase_date,
      purchase_amount: Number(form.purchase_amount) || 0,
      useful_life: Number(form.useful_life) || 1,
      depreciation_method: form.depreciation_method,
      memo: form.memo.trim() || null,
    };
    if (form.id) {
      await updateFixedAsset({ id: form.id, ...input });
    } else {
      await insertFixedAsset(input);
    }
    setForm(null);
    await refresh();
  }

  async function handleDelete(a: FixedAsset) {
    const ok = await confirmDialog({
      title: `「${a.name}」を削除しますか？`,
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteFixedAsset(a.id);
    await refresh();
  }

  const currentYear = new Date().getFullYear();

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary shrink-0">
            <Info size={18} />
          </div>
          <div className="text-sm text-text">
            <div className="font-semibold">高額なものの分割経費化（減価償却）</div>
            <p className="text-text-muted mt-1">
              10 万円以上のもの（PC など）は、買った年に一度で経費にできず、使える期間（耐用年数）に分けて少しずつ経費にします。ここに登録すると、毎年の経費額を自動で計算します。
            </p>
          </div>
        </CardBody>
      </Card>

      {!form && (
        <div className="flex justify-end">
          <Button variant="secondary" onClick={() => setForm({ ...emptyForm })}>
            <Plus size={16} />
            固定資産を追加
          </Button>
        </div>
      )}

      {form && (
        <Card>
          <CardBody className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="fa_name">品目名</Label>
              <Input
                id="fa_name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="例: MacBook Pro 14インチ"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fa_date">購入日</Label>
                <DatePicker
                  id="fa_date"
                  value={form.purchase_date}
                  onChange={(v) => setForm({ ...form, purchase_date: v })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fa_amount">購入金額（円）</Label>
                <Input
                  id="fa_amount"
                  type="number"
                  className="tabular"
                  value={form.purchase_amount}
                  onChange={(e) =>
                    setForm({ ...form, purchase_amount: e.target.value })
                  }
                  placeholder="例: 298000"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fa_life">耐用年数</Label>
                <Input
                  id="fa_life"
                  type="number"
                  min={1}
                  className="tabular"
                  value={form.useful_life}
                  onChange={(e) =>
                    setForm({ ...form, useful_life: e.target.value })
                  }
                />
                <p className="text-xs text-text-muted">
                  例: パソコンは 4 年、カメラは 5 年
                </p>
              </div>
              <div className="space-y-2">
                <Label>償却方法</Label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, depreciation_method: "straight" })
                    }
                    className={cn(
                      "flex-1 h-10 rounded-lg border px-3 text-sm font-medium",
                      form.depreciation_method === "straight"
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-text",
                    )}
                  >
                    定額法
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, depreciation_method: "declining" })
                    }
                    className={cn(
                      "flex-1 h-10 rounded-lg border px-3 text-sm font-medium",
                      form.depreciation_method === "declining"
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-text",
                    )}
                  >
                    定率法
                  </button>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fa_memo">メモ（任意）</Label>
              <Input
                id="fa_memo"
                value={form.memo}
                onChange={(e) => setForm({ ...form, memo: e.target.value })}
                placeholder="例: 仕事専用機"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setForm(null)}>
                キャンセル
              </Button>
              <Button onClick={handleSave} disabled={!form.name.trim()}>
                {form.id ? "変更を保存" : "追加する"}
              </Button>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardBody className="p-0">
          {assets.length === 0 ? (
            <div className="py-10 text-center text-sm text-text-muted">
              まだ固定資産が登録されていません。
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-text-muted border-b border-border">
                  <th className="text-left px-5 py-3 font-medium">品目</th>
                  <th className="text-left px-5 py-3 font-medium">購入日</th>
                  <th className="text-right px-5 py-3 font-medium">購入額</th>
                  <th className="text-right px-5 py-3 font-medium">{currentYear}年の償却費</th>
                  <th className="text-right px-5 py-3 font-medium">残存簿価</th>
                  <th className="px-2 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {assets.map((a) => {
                  const dep = calculateDepreciationForYear(a, currentYear);
                  return (
                    <tr key={a.id} className="hover:bg-sidebar-hover">
                      <td className="px-5 py-3">
                        <div className="font-medium text-text">{a.name}</div>
                        {a.memo && (
                          <div className="text-xs text-text-muted">{a.memo}</div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-text-muted tabular">
                        {a.purchase_date}
                      </td>
                      <td className="px-5 py-3 text-right tabular">
                        {yen(a.purchase_amount)}
                      </td>
                      <td className="px-5 py-3 text-right tabular text-primary font-semibold">
                        {dep ? yen(dep.annual_depreciation) : "—"}
                      </td>
                      <td className="px-5 py-3 text-right tabular text-text-muted">
                        {dep ? yen(dep.remaining_book_value) : "—"}
                      </td>
                      <td className="px-2 py-3 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(a)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-sidebar-hover"
                          aria-label="編集"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(a)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-negative-soft hover:text-negative"
                          aria-label="削除"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
