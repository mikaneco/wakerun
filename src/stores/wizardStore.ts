import { create } from "zustand";
import type { AccountType, TaxFilingType } from "@/types";

export interface WizardContactDraft {
  name: string;
  monthly_estimate: string;
}

export interface WizardAccountDraft {
  name: string;
  type: AccountType;
}

interface WizardState {
  step: number;
  // Step 1
  user_name: string;
  business_type: string;
  // Step 2
  tax_filing_type: TaxFilingType;
  // Step 3
  contacts: WizardContactDraft[];
  // Step 4
  accounts: WizardAccountDraft[];
  // Step 5 - selected category ids
  selectedCategoryIds: Set<number>;

  // actions
  setStep: (step: number) => void;
  next: () => void;
  prev: () => void;
  setProfile: (user_name: string, business_type: string) => void;
  setTaxFilingType: (t: TaxFilingType) => void;
  addContact: (c: WizardContactDraft) => void;
  removeContact: (idx: number) => void;
  addAccount: (a: WizardAccountDraft) => void;
  removeAccount: (idx: number) => void;
  toggleCategory: (id: number) => void;
  setSelectedCategoryIds: (ids: number[]) => void;
  reset: () => void;
}

const initial = {
  step: 1,
  user_name: "",
  business_type: "",
  tax_filing_type: "blue65" as TaxFilingType,
  contacts: [] as WizardContactDraft[],
  accounts: [] as WizardAccountDraft[],
  selectedCategoryIds: new Set<number>(),
};

export const useWizardStore = create<WizardState>((set) => ({
  ...initial,
  setStep: (step) => set({ step }),
  next: () => set((s) => ({ step: Math.min(6, s.step + 1) })),
  prev: () => set((s) => ({ step: Math.max(1, s.step - 1) })),
  setProfile: (user_name, business_type) => set({ user_name, business_type }),
  setTaxFilingType: (t) => set({ tax_filing_type: t }),
  addContact: (c) => set((s) => ({ contacts: [...s.contacts, c] })),
  removeContact: (idx) =>
    set((s) => ({ contacts: s.contacts.filter((_, i) => i !== idx) })),
  addAccount: (a) => set((s) => ({ accounts: [...s.accounts, a] })),
  removeAccount: (idx) =>
    set((s) => ({ accounts: s.accounts.filter((_, i) => i !== idx) })),
  toggleCategory: (id) =>
    set((s) => {
      const next = new Set(s.selectedCategoryIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return { selectedCategoryIds: next };
    }),
  setSelectedCategoryIds: (ids) =>
    set({ selectedCategoryIds: new Set(ids) }),
  reset: () => set({ ...initial, selectedCategoryIds: new Set() }),
}));
