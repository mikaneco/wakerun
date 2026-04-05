import { Check, Star } from "lucide-react";
import { WizardLayout } from "./WizardLayout";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { useWizardStore } from "@/stores/wizardStore";
import type { TaxFilingType } from "@/types";

interface Option {
  key: TaxFilingType;
  title: string;
  subtitle: string;
  description: string;
  recommended?: boolean;
}

const OPTIONS: Option[] = [
  {
    key: "blue65",
    title: "青色申告（しっかり記帳コース）",
    subtitle: "65万円の税金の割引つき",
    description:
      "帳簿はWakerunが自動でつけるので、あなたがやることは変わりません。一番おトクです。",
    recommended: true,
  },
  {
    key: "blue10",
    title: "青色申告（かんたん記帳コース）",
    subtitle: "10万円の税金の割引つき",
    description:
      "シンプルな帳簿でOK。それでも 10 万円分の税金の割引が受けられます。",
  },
  {
    key: "white",
    title: "白色申告（いちばんシンプル）",
    subtitle: "税金の割引はありません",
    description:
      "一番かんたんな申告方法ですが、青色申告のような割引は受けられません。",
  },
];

export function Step2FilingType() {
  const { tax_filing_type, setTaxFilingType, next, prev } = useWizardStore();

  return (
    <WizardLayout
      step={2}
      total={6}
      title="申告タイプを選びましょう"
      subtitle="わからなければ「おすすめ」を選んでください。あとから変更できます。"
      onBack={prev}
      onNext={next}
    >
      <div className="space-y-3">
        {OPTIONS.map((opt) => {
          const selected = tax_filing_type === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => setTaxFilingType(opt.key)}
              className={cn(
                "w-full text-left rounded-lg border p-5 transition-all",
                selected
                  ? "border-primary bg-primary-soft shadow-cardHover"
                  : "border-border bg-surface hover:border-primary/40 hover:bg-sidebar-hover",
              )}
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-border",
                  )}
                >
                  {selected && <Check size={12} strokeWidth={3} />}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-text">{opt.title}</span>
                    {opt.recommended && (
                      <Badge tone="primary">
                        <Star size={12} />
                        おすすめ
                      </Badge>
                    )}
                  </div>
                  <div className="text-sm text-primary mt-1 font-medium">
                    {opt.subtitle}
                  </div>
                  <div className="text-sm text-text-muted mt-2">
                    {opt.description}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </WizardLayout>
  );
}
