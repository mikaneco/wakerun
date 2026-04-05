import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle } from "lucide-react";
import { cn } from "@/lib/cn";
import { useEntryStore } from "@/stores/entryStore";
import type { TransactionType } from "@/types";

const OPTIONS: {
  key: TransactionType;
  label: string;
  description: string;
  icon: typeof ArrowDownCircle;
  tone: "positive" | "negative" | "primary";
}[] = [
  {
    key: "income",
    label: "お金を受け取った",
    description: "お客さんから報酬が入ったとき",
    icon: ArrowDownCircle,
    tone: "positive",
  },
  {
    key: "expense",
    label: "お金を使った",
    description: "仕事のために何かを買ったとき",
    icon: ArrowUpCircle,
    tone: "negative",
  },
  {
    key: "transfer",
    label: "お金を移動した",
    description: "銀行から現金を引き出したときなど",
    icon: ArrowLeftRight,
    tone: "primary",
  },
];

export function Step1Type() {
  const { type, setType, next } = useEntryStore();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-text">何がありましたか？</h2>
        <p className="text-sm text-text-muted mt-1">
          記録したい内容を選んでください。
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const selected = type === opt.key;
          const toneBg = {
            positive: "bg-positive-soft text-positive",
            negative: "bg-negative-soft text-negative",
            primary: "bg-primary-soft text-primary",
          }[opt.tone];
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setType(opt.key);
                next();
              }}
              className={cn(
                "flex flex-col items-start gap-3 rounded-lg border p-5 text-left transition-all",
                selected
                  ? "border-primary shadow-cardHover"
                  : "border-border hover:border-primary/40 hover:bg-sidebar-hover",
              )}
            >
              <div className={`flex h-12 w-12 items-center justify-center rounded-lg ${toneBg}`}>
                <Icon size={24} />
              </div>
              <div className="font-semibold text-text">{opt.label}</div>
              <div className="text-xs text-text-muted">{opt.description}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
