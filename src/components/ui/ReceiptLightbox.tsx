import * as Dialog from "@radix-ui/react-dialog";
import { ExternalLink, X } from "lucide-react";
import { getReceiptKind } from "@/lib/receipts";

interface Props {
  src: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
}

export function ReceiptLightbox({
  src,
  open,
  onOpenChange,
  title = "領収書",
}: Props) {
  const kind = getReceiptKind(src);

  function handleOpenExternal() {
    if (!src) return;
    // Tauri/ブラウザ共通: 新規タブで開く（PDF はビューアで表示、画像は単独表示）
    const w = window.open();
    if (w) w.location.href = src;
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content className="fixed inset-0 z-50 flex items-center justify-center p-6 focus:outline-none">
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <Dialog.Description className="sr-only">
            添付された領収書の拡大表示
          </Dialog.Description>
          <div className="relative max-h-full w-full max-w-4xl flex flex-col">
            {src && kind === "image" && (
              <img
                src={src}
                alt={title}
                className="mx-auto max-h-[85vh] max-w-full rounded-lg shadow-2xl"
              />
            )}
            {src && kind === "pdf" && (
              <div className="h-[85vh] w-full overflow-hidden rounded-lg bg-white shadow-2xl">
                <iframe
                  src={src}
                  title={title}
                  className="h-full w-full border-0"
                />
              </div>
            )}
            {src && kind === "unknown" && (
              <div className="rounded-lg bg-surface p-6 text-center text-text">
                このファイル形式はプレビューできません。
              </div>
            )}

            <div className="absolute -top-3 right-4 flex items-center gap-2">
              {kind === "pdf" && (
                <button
                  type="button"
                  onClick={handleOpenExternal}
                  className="flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-text shadow-lg hover:bg-sidebar-hover"
                  aria-label="新しいウィンドウで開く"
                  title="新しいウィンドウで開く"
                >
                  <ExternalLink size={16} />
                  別ウィンドウで開く
                </button>
              )}
              <Dialog.Close asChild>
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-text shadow-lg hover:bg-sidebar-hover"
                  aria-label="閉じる"
                >
                  <X size={18} />
                </button>
              </Dialog.Close>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
