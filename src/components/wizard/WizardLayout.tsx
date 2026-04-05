import { type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Wallet } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

interface WizardLayoutProps {
  step: number;
  total: number;
  title: string;
  subtitle?: string;
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  nextDisabled?: boolean;
  hideBack?: boolean;
  hideNext?: boolean;
}

export function WizardLayout({
  step,
  total,
  title,
  subtitle,
  children,
  onBack,
  onNext,
  nextLabel = "次へ",
  nextDisabled,
  hideBack,
  hideNext,
}: WizardLayoutProps) {
  return (
    <div className="min-h-screen bg-bg flex flex-col">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto w-full max-w-3xl px-6 py-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-fg">
            <Wallet size={16} strokeWidth={2.25} />
          </div>
          <div className="font-bold text-text">Wakerun</div>
          <div className="ml-auto text-xs text-text-muted">
            はじめての設定 ({step}/{total})
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl px-6 pt-6">
        <div className="flex items-center gap-2">
          {Array.from({ length: total }).map((_, i) => {
            const active = i + 1 <= step;
            return (
              <div
                key={i}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  active ? "bg-primary" : "bg-border",
                )}
              />
            );
          })}
        </div>
      </div>

      <main className="flex-1 mx-auto w-full max-w-3xl px-6 py-8">
        <h1 className="text-2xl font-bold text-text">{title}</h1>
        {subtitle && (
          <p className="mt-2 text-sm text-text-muted">{subtitle}</p>
        )}
        <div className="mt-6">{children}</div>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className="mx-auto w-full max-w-3xl px-6 py-4 flex items-center justify-between">
          {hideBack ? (
            <span />
          ) : (
            <Button variant="ghost" onClick={onBack} disabled={!onBack}>
              <ChevronLeft size={16} />
              戻る
            </Button>
          )}
          {!hideNext && (
            <Button onClick={onNext} disabled={nextDisabled}>
              {nextLabel}
              <ChevronRight size={16} />
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}
