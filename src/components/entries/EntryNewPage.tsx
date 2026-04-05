import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { useEntryStore } from "@/stores/entryStore";
import type { TransactionType } from "@/types";
import { Step1Type } from "./steps/Step1Type";
import { Step2DateAmount } from "./steps/Step2DateAmount";
import { Step3Details } from "./steps/Step3Details";
import { Step4Confirm } from "./steps/Step4Confirm";

const STEP_LABELS = ["種類", "日付と金額", "詳細", "確認"];

export function EntryNewPage() {
  const navigate = useNavigate();
  const { search } = useLocation();
  const { step, next, prev, reset, setType, setStep } = useEntryStore();

  const params = new URLSearchParams(search);
  const editId = params.get("edit");
  const isEditing = !!editId;

  // クエリの ?type=income|expense|transfer で初期種別を指定
  // ?preloaded=1: entryStore にすでにデータが入っているので reset せずに Step 4 へ
  // ?edit=<id>: 既存取引の編集モード、EntryListPage から entryStore にロード済み
  useEffect(() => {
    const params = new URLSearchParams(search);
    const preloaded = params.get("preloaded") === "1";
    const edit = params.get("edit");
    if (preloaded || edit) {
      setStep(4);
      return;
    }

    const qType = params.get("type") as TransactionType | null;
    reset(
      qType === "income" || qType === "expense" || qType === "transfer"
        ? qType
        : "expense",
    );
    if (qType === "income" || qType === "expense" || qType === "transfer") {
      setType(qType);
      setStep(2);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // 各ステップの「次へ」可否
  const canProceed = useCanProceed();

  function handleNext() {
    if (step < 4) next();
  }

  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">
          {isEditing ? "お金の記録を編集する" : "新しくお金の記録をする"}
        </h1>
        <p className="text-sm text-text-muted mt-1">
          {isEditing
            ? "内容を修正して「更新する」を押してください。"
            : "4 つのステップで記録できます。途中で戻ってもデータは保持されます。"}
        </p>
      </div>

      <StepIndicator step={step} />

      <div className="mt-6 rounded-lg border border-border bg-surface p-6 shadow-card">
        {step === 1 && <Step1Type />}
        {step === 2 && <Step2DateAmount />}
        {step === 3 && <Step3Details />}
        {step === 4 && (
          <Step4Confirm
            editId={editId ? Number(editId) : null}
            onCompleted={() => navigate("/entries")}
          />
        )}
      </div>

      {step < 4 && (
        <div className="mt-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => (step > 1 ? prev() : navigate(-1))}
          >
            <ChevronLeft size={16} />
            {step > 1 ? "戻る" : "キャンセル"}
          </Button>
          <Button onClick={handleNext} disabled={!canProceed}>
            次へ
            <ChevronRight size={16} />
          </Button>
        </div>
      )}
      {step === 4 && (
        <div className="mt-6 flex items-center">
          <Button variant="ghost" onClick={prev}>
            <ChevronLeft size={16} />
            修正する
          </Button>
        </div>
      )}
    </div>
  );
}

function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2">
      {STEP_LABELS.map((label, i) => {
        const n = i + 1;
        const active = n === step;
        const done = n < step;
        return (
          <li key={label} className="flex items-center gap-2 flex-1">
            <div
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold shrink-0",
                done && "bg-primary text-white",
                active && "bg-primary-soft text-primary border-2 border-primary",
                !done && !active && "bg-sidebar-hover text-text-muted",
              )}
            >
              {n}
            </div>
            <div
              className={cn(
                "text-xs font-medium",
                active ? "text-text" : "text-text-muted",
              )}
            >
              {label}
            </div>
            {i < STEP_LABELS.length - 1 && (
              <div
                className={cn(
                  "flex-1 h-0.5",
                  done ? "bg-primary" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function useCanProceed(): boolean {
  const { step, type, amount, category_id, account_id, to_account_id } =
    useEntryStore();
  if (step === 1) return !!type;
  if (step === 2) {
    const n = Number(amount);
    return Number.isFinite(n) && n > 0;
  }
  if (step === 3) {
    if (type === "transfer") {
      return (
        !!account_id && !!to_account_id && account_id !== to_account_id
      );
    }
    return !!category_id && !!account_id;
  }
  return true;
}
