import { useEffect } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { ConfirmDialogRoot } from "@/components/ui/ConfirmDialog";
import { AppLayout } from "@/components/layout/AppLayout";
import { HomePage } from "@/components/dashboard/HomePage";
import { SetupWizard } from "@/components/wizard/SetupWizard";
import { EntryListPage } from "@/components/entries/EntryListPage";
import { EntryNewPage } from "@/components/entries/EntryNewPage";
import { ReportsPage } from "@/components/reports/ReportsPage";
import { SettingsPage } from "@/components/settings/SettingsPage";
import { TaxReturnPage } from "@/components/tax-return/TaxReturnPage";
import { TaxReturnWizard } from "@/components/tax-return/TaxReturnWizard";
import { InvoiceListPage } from "@/components/invoices/InvoiceListPage";
import { InvoiceEditPage } from "@/components/invoices/InvoiceEditPage";
import { SetupGuard } from "@/components/layout/SetupGuard";
import { useSessionStore } from "@/stores/sessionStore";
import { postDueRecurringRules } from "@/lib/recurring";
import { runAutoBackup } from "@/lib/autoBackup";
import { toast } from "@/stores/toastStore";

function LoadingScreen() {
  return (
    <div className="flex h-full items-center justify-center text-text-muted">
      読み込み中...
    </div>
  );
}

export default function App() {
  const loading = useSessionStore((s) => s.loading);
  const loadSettings = useSessionStore((s) => s.loadSettings);
  const settings = useSessionStore((s) => s.settings);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  // セットアップ完了後に定期取引の自動反映と自動バックアップを実行
  useEffect(() => {
    if (!settings || !settings.user_name) return;
    let cancelled = false;

    (async () => {
      try {
        const results = await postDueRecurringRules();
        if (cancelled) return;
        const total = results.reduce((s, r) => s + r.postedDates.length, 0);
        if (total > 0) {
          toast(`定期取引を ${total} 件自動反映しました`, {
            tone: "info",
            description: results.map((r) => r.ruleName).join(", "),
          });
        }
      } catch {
        // ignore
      }

      try {
        await runAutoBackup();
      } catch {
        // ignore
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.user_name]);

  if (loading) return <LoadingScreen />;

  return (
    <TooltipProvider>
      <ToastContainer />
      <ConfirmDialogRoot />
      <HashRouter>
        <Routes>
          <Route path="/setup" element={<SetupWizard />} />
          <Route
            path="/"
            element={
              <SetupGuard>
                <AppLayout />
              </SetupGuard>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="entries" element={<EntryListPage />} />
            <Route path="entries/new" element={<EntryNewPage />} />
            <Route path="reports/*" element={<ReportsPage />} />
            <Route path="tax-return" element={<TaxReturnPage />} />
            <Route path="tax-return/wizard" element={<TaxReturnWizard />} />
            <Route path="invoices" element={<InvoiceListPage />} />
            <Route path="invoices/new" element={<InvoiceEditPage />} />
            <Route path="invoices/:id" element={<InvoiceEditPage />} />
            <Route path="settings/*" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </TooltipProvider>
  );
}
