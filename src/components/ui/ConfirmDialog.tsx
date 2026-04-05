import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { create } from "zustand";

/**
 * Tauri WebView では window.confirm() が動かないことがあるため、
 * Radix Dialog ベースの自前確認ダイアログを提供する。
 *
 * 使い方:
 *   const ok = await confirmDialog({ title: "削除しますか？", tone: "danger" });
 *   if (ok) { ... }
 */

export type ConfirmTone = "info" | "danger";

export interface ConfirmOptions {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
}

interface ConfirmState {
  open: boolean;
  options: ConfirmOptions | null;
  resolve: ((ok: boolean) => void) | null;
  request: (options: ConfirmOptions) => Promise<boolean>;
  respond: (ok: boolean) => void;
}

const useConfirmStore = create<ConfirmState>((set, get) => ({
  open: false,
  options: null,
  resolve: null,
  request: (options) => {
    return new Promise<boolean>((resolve) => {
      set({ open: true, options, resolve });
    });
  },
  respond: (ok) => {
    const r = get().resolve;
    if (r) r(ok);
    set({ open: false, options: null, resolve: null });
  },
}));

/**
 * どこからでも呼び出せる確認ダイアログ関数。
 */
export function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return useConfirmStore.getState().request(options);
}

export function ConfirmDialogRoot() {
  const open = useConfirmStore((s) => s.open);
  const options = useConfirmStore((s) => s.options);
  const respond = useConfirmStore((s) => s.respond);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const tone = options?.tone ?? "info";

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        if (!v) respond(false);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/50 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[91] w-full max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl bg-surface border border-border shadow-2xl p-6 focus:outline-none animate-in fade-in zoom-in-95"
        >
          <div className="flex items-start gap-3 mb-4">
            {tone === "danger" && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-negative-soft text-negative">
                <AlertTriangle size={20} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <Dialog.Title className="text-lg font-bold text-text">
                {options?.title ?? ""}
              </Dialog.Title>
              {options?.description && (
                <Dialog.Description asChild>
                  <div className="mt-2 text-sm text-text-muted">
                    {options.description}
                  </div>
                </Dialog.Description>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 mt-6">
            <Button variant="ghost" onClick={() => respond(false)}>
              {options?.cancelLabel ?? "キャンセル"}
            </Button>
            <Button
              variant={tone === "danger" ? "danger" : "primary"}
              onClick={() => respond(true)}
              autoFocus
            >
              {options?.confirmLabel ?? "OK"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
