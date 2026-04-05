import { useState } from "react";
import {
  Banknote,
  CreditCard,
  Landmark,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react";
import { WizardLayout } from "./WizardLayout";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useWizardStore } from "@/stores/wizardStore";
import type { AccountType } from "@/types";

const TYPE_OPTIONS: {
  key: AccountType;
  label: string;
  icon: typeof Banknote;
}[] = [
  { key: "bank", label: "銀行口座", icon: Landmark },
  { key: "credit_card", label: "クレジットカード", icon: CreditCard },
  { key: "epay", label: "電子マネー", icon: Smartphone },
  { key: "cash", label: "現金", icon: Banknote },
];

export function Step4Accounts() {
  const { accounts, addAccount, removeAccount, next, prev } = useWizardStore();
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("bank");

  function handleAdd() {
    if (!name.trim()) return;
    addAccount({ name: name.trim(), type });
    setName("");
  }

  return (
    <WizardLayout
      step={4}
      total={6}
      title="お金を管理している場所"
      subtitle="お金を受け取ったり、払ったりする場所を登録しましょう。現金は最初から登録済みです。"
      onBack={prev}
      onNext={next}
    >
      <div className="space-y-6">
        <div className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="account_name">名前</Label>
            <Input
              id="account_name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 三菱UFJ銀行 普通、楽天カード、PayPay"
            />
          </div>
          <div className="space-y-2">
            <Label>種類</Label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const selected = type === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setType(opt.key)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border px-3 py-4 transition-colors",
                      selected
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-text hover:bg-sidebar-hover",
                    )}
                  >
                    <Icon size={20} />
                    <span className="text-sm font-medium">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex justify-end">
            <Button variant="secondary" onClick={handleAdd} disabled={!name.trim()}>
              <Plus size={16} />
              追加する
            </Button>
          </div>
        </div>

        <div>
          <div className="text-sm font-medium text-text mb-2">登録済み</div>
          <ul className="space-y-2">
            <li className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-positive-soft text-positive">
                <Wallet size={16} />
              </div>
              <div className="flex-1">
                <div className="font-medium text-text">現金</div>
                <div className="text-xs text-text-muted">最初から登録済み</div>
              </div>
            </li>
            {accounts.map((a, i) => {
              const opt = TYPE_OPTIONS.find((o) => o.key === a.type)!;
              const Icon = opt.icon;
              return (
                <li
                  key={i}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon size={16} />
                  </div>
                  <div className="flex-1">
                    <div className="font-medium text-text">{a.name}</div>
                    <div className="text-xs text-text-muted">{opt.label}</div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeAccount(i)}
                    aria-label="削除"
                  >
                    <Trash2 size={16} />
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </WizardLayout>
  );
}
