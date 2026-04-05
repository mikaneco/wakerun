import { create } from "zustand";

export type ToastTone = "success" | "error" | "info";

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  description?: string;
}

interface ToastState {
  toasts: Toast[];
  show: (
    message: string,
    options?: { tone?: ToastTone; description?: string; duration?: number },
  ) => void;
  dismiss: (id: number) => void;
}

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (message, options = {}) => {
    const { tone = "info", description, duration = 3500 } = options;
    const id = Date.now() + Math.random();
    set((s) => ({
      toasts: [...s.toasts, { id, message, tone, description }],
    }));
    setTimeout(() => {
      get().dismiss(id);
    }, duration);
  },
  dismiss: (id) => {
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
  },
}));

export function toast(
  message: string,
  options?: { tone?: ToastTone; description?: string; duration?: number },
) {
  useToastStore.getState().show(message, options);
}
