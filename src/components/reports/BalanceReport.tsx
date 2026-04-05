import { useEffect, useState } from "react";
import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  type LucideIcon,
} from "lucide-react";
import { Card, CardBody } from "@/components/ui/Card";
import { getAccountBalances } from "@/lib/db";
import type { AccountBalance, AccountType } from "@/types";

const yen = (n: number) => `¥${n.toLocaleString("ja-JP")}`;

const ACCOUNT_ICONS: Record<AccountType, LucideIcon> = {
  cash: Banknote,
  bank: Landmark,
  credit_card: CreditCard,
  epay: Smartphone,
};

const ACCOUNT_LABELS: Record<AccountType, string> = {
  cash: "現金",
  bank: "銀行口座",
  credit_card: "クレジットカード",
  epay: "電子マネー",
};

export function BalanceReport() {
  const [balances, setBalances] = useState<AccountBalance[] | null>(null);

  useEffect(() => {
    getAccountBalances().then(setBalances);
  }, []);

  const total = balances?.reduce((s, b) => s + b.balance, 0) ?? 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <div className="text-sm text-text-muted">すべての口座の合計残高</div>
          <div className="mt-2 text-3xl font-bold tabular text-text">
            {yen(total)}
          </div>
          <div className="mt-2 text-xs text-text-muted">
            初期残高 + これまでの受け取り − 使ったお金
          </div>
        </CardBody>
      </Card>

      {balances === null ? (
        <div className="py-10 text-center text-sm text-text-muted">
          読み込み中...
        </div>
      ) : balances.length === 0 ? (
        <div className="py-10 text-center text-sm text-text-muted">
          口座が登録されていません。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {balances.map((b) => {
            const Icon = ACCOUNT_ICONS[b.type];
            return (
              <Card key={b.id}>
                <CardBody>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-text truncate">
                        {b.name}
                      </div>
                      <div className="text-xs text-text-muted">
                        {ACCOUNT_LABELS[b.type]}
                      </div>
                    </div>
                  </div>
                  <div className="text-2xl font-bold tabular text-text">
                    {yen(b.balance)}
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-text-muted">初期</dt>
                      <dd className="tabular text-text">
                        {yen(b.initial_balance)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">受け取り</dt>
                      <dd className="tabular text-positive">
                        +{yen(b.income_total)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-text-muted">支払い</dt>
                      <dd className="tabular text-negative">
                        -{yen(b.expense_total)}
                      </dd>
                    </div>
                  </dl>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
