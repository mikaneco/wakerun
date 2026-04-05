import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { WizardLayout } from "./WizardLayout";
import { Icon } from "@/lib/icon";
import { cn } from "@/lib/cn";
import { listCategories } from "@/lib/db";
import { useWizardStore } from "@/stores/wizardStore";
import type { Category } from "@/types";

export function Step5Categories() {
  const { selectedCategoryIds, toggleCategory, setSelectedCategoryIds, next, prev } =
    useWizardStore();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listCategories().then((all) => {
      const expenses = all.filter((c) => c.type === "expense");
      setCategories(expenses);
      // 初期選択: 現在の seed で is_visible=1 のものを選択状態に
      if (selectedCategoryIds.size === 0) {
        setSelectedCategoryIds(
          expenses.filter((c) => c.is_visible === 1).map((c) => c.id),
        );
      }
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <WizardLayout
      step={5}
      total={6}
      title="よく使う経費のカテゴリ"
      subtitle="仕事で使うお金の分類を選んでください。あとから変更できます。"
      onBack={prev}
      onNext={next}
    >
      {loading ? (
        <div className="text-text-muted">読み込み中...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {categories.map((c) => {
            const selected = selectedCategoryIds.has(c.id);
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleCategory(c.id)}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-4 text-left transition-colors",
                  selected
                    ? "border-primary bg-primary-soft"
                    : "border-border bg-surface hover:bg-sidebar-hover",
                )}
              >
                <div
                  className={cn(
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
                    selected
                      ? "border-primary bg-primary text-white"
                      : "border-border",
                  )}
                >
                  {selected && <Check size={12} strokeWidth={3} />}
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface border border-border text-primary">
                  <Icon name={c.icon} size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-text">{c.friendly_name}</div>
                  {c.description && (
                    <div className="text-xs text-text-muted mt-0.5">
                      {c.description}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </WizardLayout>
  );
}
