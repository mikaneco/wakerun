import { useEffect, useState } from "react";
import { listAccounts, listCategories, listContacts } from "@/lib/db";
import { cn } from "@/lib/cn";
import { Label } from "@/components/ui/Label";
import { Icon } from "@/lib/icon";
import { useEntryStore } from "@/stores/entryStore";
import type { Account, Category, Contact } from "@/types";

export function Step3Details() {
  const {
    type,
    category_id,
    account_id,
    to_account_id,
    contact_id,
    setField,
  } = useEntryStore();

  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);

  useEffect(() => {
    Promise.all([listCategories(), listAccounts(), listContacts()]).then(
      ([cats, accs, cts]) => {
        setCategories(cats);
        setAccounts(accs);
        setContacts(cts);
        // デフォルト口座
        if (!account_id && accs.length > 0) {
          const def = accs.find((a) => a.is_default === 1) ?? accs[0];
          setField("account_id", def.id);
        }
      },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredCategories = categories.filter((c) =>
    type === "income"
      ? c.type === "income"
      : c.type === "expense" && c.is_visible === 1,
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-text">何のため？</h2>
        <p className="text-sm text-text-muted mt-1">
          {type === "transfer"
            ? "移動元と移動先の場所を選んでください。"
            : "カテゴリとお金の出入りした場所を選んでください。"}
        </p>
      </div>

      {type !== "transfer" && (
        <div className="space-y-3">
          <Label>カテゴリ</Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {filteredCategories.map((c) => {
              const selected = category_id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setField("category_id", c.id)}
                  className={cn(
                    "flex flex-col items-center gap-2 rounded-lg border p-3 text-center transition-colors",
                    selected
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text hover:bg-sidebar-hover",
                  )}
                >
                  <Icon name={c.icon} size={20} />
                  <span className="text-xs font-medium leading-tight">
                    {c.friendly_name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <Label>
          {type === "transfer" ? "移動元" : type === "income" ? "受け取り先" : "支払い元"}
        </Label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {accounts.map((a) => {
            const selected = account_id === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setField("account_id", a.id)}
                className={cn(
                  "rounded-lg border p-3 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary-soft text-primary"
                    : "border-border bg-surface text-text hover:bg-sidebar-hover",
                )}
              >
                <div className="text-sm font-medium truncate">{a.name}</div>
                <div className="text-xs text-text-muted">
                  {accountTypeLabel(a.type)}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {type === "transfer" && (
        <div className="space-y-3">
          <Label>移動先</Label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {accounts
              .filter((a) => a.id !== account_id)
              .map((a) => {
                const selected = to_account_id === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setField("to_account_id", a.id)}
                    className={cn(
                      "rounded-lg border p-3 text-left transition-colors",
                      selected
                        ? "border-primary bg-primary-soft text-primary"
                        : "border-border bg-surface text-text hover:bg-sidebar-hover",
                    )}
                  >
                    <div className="text-sm font-medium truncate">{a.name}</div>
                    <div className="text-xs text-text-muted">
                      {accountTypeLabel(a.type)}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {type !== "transfer" && contacts.length > 0 && (
        <div className="space-y-3">
          <Label>取引先（任意）</Label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setField("contact_id", null)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                contact_id === null
                  ? "border-primary bg-primary-soft text-primary"
                  : "border-border bg-surface text-text-muted hover:bg-sidebar-hover",
              )}
            >
              指定しない
            </button>
            {contacts.map((ct) => {
              const selected = contact_id === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setField("contact_id", ct.id)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    selected
                      ? "border-primary bg-primary-soft text-primary"
                      : "border-border bg-surface text-text hover:bg-sidebar-hover",
                  )}
                >
                  {ct.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function accountTypeLabel(t: Account["type"]): string {
  switch (t) {
    case "cash":
      return "現金";
    case "bank":
      return "銀行口座";
    case "credit_card":
      return "クレジットカード";
    case "epay":
      return "電子マネー";
  }
}
