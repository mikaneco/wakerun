import { useEffect, useState } from "react";
import {
  Banknote,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardBody } from "@/components/ui/Card";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { cn } from "@/lib/cn";
import { toast } from "@/stores/toastStore";
import {
  deleteAccount,
  insertAccount,
  isAccountInUse,
  listAccounts,
  updateAccount,
} from "@/lib/db";
import type { Account, AccountType } from "@/types";

const TYPE_OPTIONS: {
  key: AccountType;
  label: string;
  icon: LucideIcon;
}[] = [
  { key: "bank", label: "銀行口座", icon: Landmark },
  { key: "credit_card", label: "クレジットカード", icon: CreditCard },
  { key: "epay", label: "電子マネー", icon: Smartphone },
  { key: "cash", label: "現金", icon: Banknote },
];

interface FormState {
  id?: number;
  name: string;
  type: AccountType;
  initial_balance: string;
}

const emptyForm: FormState = {
  name: "",
  type: "bank",
  initial_balance: "0",
};

export function AccountSettings() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [form, setForm] = useState<FormState | null>(null);

  async function refresh() {
    setAccounts(await listAccounts());
  }

  useEffect(() => {
    refresh();
  }, []);

  function startAdd() {
    setForm({ ...emptyForm });
  }

  function startEdit(a: Account) {
    setForm({
      id: a.id,
      name: a.name,
      type: a.type,
      initial_balance: String(a.initial_balance),
    });
  }

  async function handleSave() {
    if (!form || !form.name.trim()) return;
    const initial = Number(form.initial_balance) || 0;
    if (form.id) {
      await updateAccount({
        id: form.id,
        name: form.name.trim(),
        type: form.type,
        initial_balance: initial,
      });
    } else {
      await insertAccount({
        name: form.name.trim(),
        type: form.type,
        initial_balance: initial,
      });
    }
    setForm(null);
    await refresh();
  }

  async function handleDelete(a: Account) {
    const inUse = await isAccountInUse(a.id);
    if (inUse) {
      toast("この口座は使用中です", {
        tone: "info",
        description: "過去の記録で使われているため削除できません。",
      });
      return;
    }
    const ok = await confirmDialog({
      title: `「${a.name}」を削除しますか？`,
      confirmLabel: "削除する",
      tone: "danger",
    });
    if (!ok) return;
    await deleteAccount(a.id);
    await refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="text-sm text-text-muted">
          お金を受け取ったり払ったりする場所を管理します。
        </div>
        {!form && (
          <Button variant="secondary" onClick={startAdd}>
            <Plus size={16} />
            口座を追加
          </Button>
        )}
      </div>

      {form && (
        <Card>
          <CardBody className="space-y-4 max-w-xl">
            <div className="space-y-2">
              <Label htmlFor="acc_name">名前</Label>
              <Input
                id="acc_name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="例: 三菱UFJ銀行 普通"
              />
            </div>
            <div className="space-y-2">
              <Label>種類</Label>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const selected = form.type === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setForm({ ...form, type: opt.key })}
                      className={cn(
                        "flex flex-col items-center gap-2 rounded-lg border px-3 py-3 transition-colors",
                        selected
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-surface text-text hover:bg-sidebar-hover",
                      )}
                    >
                      <Icon size={18} />
                      <span className="text-xs font-medium">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="acc_balance">初期残高（円）</Label>
              <div className="relative max-w-[200px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                  ¥
                </span>
                <Input
                  id="acc_balance"
                  type="number"
                  className="pl-7 tabular"
                  value={form.initial_balance}
                  onChange={(e) =>
                    setForm({ ...form, initial_balance: e.target.value })
                  }
                />
              </div>
              <p className="text-xs text-text-muted">
                Wakerunを使い始めた時点の残高を入れておくと、正確な残高が計算できます。
              </p>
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
          <ul className="divide-y divide-border">
            {accounts.map((a) => {
              const opt = TYPE_OPTIONS.find((o) => o.key === a.type)!;
              const Icon = opt.icon;
              return (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-text truncate">
                        {a.name}
                      </span>
                      {a.is_default === 1 && (
                        <Star size={12} className="text-primary" />
                      )}
                    </div>
                    <div className="text-xs text-text-muted">
                      {opt.label}・初期残高 ¥
                      {a.initial_balance.toLocaleString("ja-JP")}
                    </div>
                  </div>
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
                </li>
              );
            })}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
