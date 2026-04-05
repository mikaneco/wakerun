import { create } from "zustand";
import { getSettings } from "@/lib/db";
import type { Settings } from "@/types";

interface SessionState {
  settings: Settings | null;
  loading: boolean;
  error: string | null;
  loadSettings: () => Promise<void>;
  setSettings: (settings: Settings) => void;
  isSetupCompleted: () => boolean;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  settings: null,
  loading: true,
  error: null,
  async loadSettings() {
    set({ loading: true, error: null });
    try {
      const settings = await getSettings();
      set({ settings, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
  setSettings(settings) {
    set({ settings });
  },
  isSetupCompleted() {
    const { settings } = get();
    return !!settings && settings.user_name.trim().length > 0;
  },
}));
