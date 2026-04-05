import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useToastStore, type ToastTone } from "@/stores/toastStore";

const TONE_CLASSES: Record<
  ToastTone,
  { bg: string; border: string; icon: string; iconColor: string }
> = {
  success: {
    bg: "bg-positive-soft",
    border: "border-positive/40",
    icon: "text-positive",
    iconColor: "text-positive",
  },
  error: {
    bg: "bg-negative-soft",
    border: "border-negative/40",
    icon: "text-negative",
    iconColor: "text-negative",
  },
  info: {
    bg: "bg-primary-soft",
    border: "border-primary/40",
    icon: "text-primary",
    iconColor: "text-primary",
  },
};

function ToneIcon({ tone }: { tone: ToastTone }) {
  if (tone === "success") return <CheckCircle2 size={18} />;
  if (tone === "error") return <AlertTriangle size={18} />;
  return <Info size={18} />;
}

export function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        const c = TONE_CLASSES[t.tone];
        return (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex items-start gap-3 rounded-lg border shadow-cardHover px-4 py-3 min-w-[280px] max-w-md",
              c.bg,
              c.border,
              "animate-in slide-in-from-bottom-2 fade-in",
            )}
            role="status"
          >
            <div className={cn("shrink-0 mt-0.5", c.iconColor)}>
              <ToneIcon tone={t.tone} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-text">{t.message}</div>
              {t.description && (
                <div className="text-xs text-text-muted mt-0.5">
                  {t.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-text-muted hover:bg-white/60"
              aria-label="閉じる"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
