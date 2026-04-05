import { create } from "zustand";
import type { TransactionType } from "@/types";

interface EntryDraftState {
  step: number;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  amount: string; // 文字入力のまま保持、保存時に数値化
  category_id: number | null;
  account_id: number | null;
  to_account_id: number | null; // transfer 用
  contact_id: number | null;
  memo: string;
  receipt_data: string | null; // data URL

  setStep: (n: number) => void;
  next: () => void;
  prev: () => void;
  setType: (t: TransactionType) => void;
  setField: <K extends keyof Omit<EntryDraftState, "setStep" | "next" | "prev" | "setType" | "setField" | "reset">>(
    key: K,
    value: EntryDraftState[K],
  ) => void;
  reset: (initialType?: TransactionType) => void;
}

function today(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

const initial = (type: TransactionType = "expense") => ({
  step: 1,
  type,
  date: today(),
  amount: "",
  category_id: null as number | null,
  account_id: null as number | null,
  to_account_id: null as number | null,
  contact_id: null as number | null,
  memo: "",
  receipt_data: null as string | null,
});

export const useEntryStore = create<EntryDraftState>((set) => ({
  ...initial(),
  setStep: (n) => set({ step: n }),
  next: () => set((s) => ({ step: Math.min(4, s.step + 1) })),
  prev: () => set((s) => ({ step: Math.max(1, s.step - 1) })),
  setType: (t) => set({ type: t, category_id: null }),
  setField: (key, value) => set({ [key]: value } as Partial<EntryDraftState>),
  reset: (initialType) => set(initial(initialType)),
}));
